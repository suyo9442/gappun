"""Local, all-or-nothing public catalog refresh. Credentials never enter artifacts."""
import argparse
import fcntl
import hashlib
import json
import os
import random
import re
import socket
import time
import uuid
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib import error, parse, request

from lxml import html
from build_data import IDS, norm, minutes, parse_days, classify, targets, birth_range

ROOT = Path(__file__).resolve().parents[1]
KST = timezone(timedelta(hours=9))
BASE = 'https://www.ksponco.or.kr/spm/reservationStatus/waitList.do'
CENTERS = {'swimming': ('6', '올림픽수영장'), 'ilsan': ('5', '일산스포츠센터'),
           'bundang': ('3', '분당스포츠센터'), 'olympic': ('1', '올림픽스포츠센터')}
HEADERS = ['종목', '강좌명', '시작시간', '종료시간', '요일', '강습비(원)', '정원(명)']


class RefreshError(Exception):
    """Only controlled, credential-free messages are persisted."""


def now():
    return datetime.now(KST)


def atomic_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + '.' + uuid.uuid4().hex + '.tmp')
    try:
        with temp.open('w', encoding='utf-8') as f:
            json.dump(value, f, ensure_ascii=False, separators=(',', ':'))
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp, path)
        fd = os.open(path.parent, os.O_RDONLY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)
    finally:
        temp.unlink(missing_ok=True)


def read_json(path, default=None):
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return default


def maintenance(at):
    at = at.astimezone(KST)
    return at.hour == 23 and at.minute >= 50 or at.hour == 0 and at.minute < 10


def daily_slot(at):
    slot = at.astimezone(KST).replace(hour=4, minute=0, second=0, microsecond=0)
    return slot if at >= slot else slot - timedelta(days=1)


def due(state, at):
    if maintenance(at):
        return False
    # Permanent authentication/schema failures wait until the next daily slot.
    retry = state.get('nextAttemptAt')
    if retry and at < datetime.fromisoformat(retry):
        return False
    if state.get('status') in {'failed', 'running'}:
        # An interrupted process releases flock; its unfinished run must resume.
        return True
    checked = state.get('lastSuccessAt')
    return not checked or datetime.fromisoformat(checked) < daily_slot(at)


def retry_delay(value, at=None):
    if value:
        try:
            return max(0, float(value))
        except ValueError:
            try:
                return max(0, (parsedate_to_datetime(value) - (at or now())).total_seconds())
            except (ValueError, TypeError):
                pass
    return None


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Prevent sending Authorization to any redirect destination.
        return None


class Fetcher:
    def __init__(self, folder):
        self.folder = folder
        self.last_request = 0
        self.requests = 0
        self.opener = request.build_opener(NoRedirect)

    def get(self, url, filename, auth=None):
        host = parse.urlsplit(url).hostname
        if host not in {'api.odcloud.kr', 'infuser.odcloud.kr', 'www.ksponco.or.kr'}:
            raise RefreshError('Unapproved source host')
        if auth and host != 'api.odcloud.kr':
            raise RefreshError('Invalid authentication destination')
        for attempt in range(3):
            if maintenance(now()):
                raise RefreshError('Official maintenance window; retry after 00:10 KST')
            if self.requests >= 250:
                raise RefreshError('Per-run request limit exceeded')
            time.sleep(max(0, 1 - (time.monotonic() - self.last_request)))
            self.last_request = time.monotonic()
            self.requests += 1
            headers = {'User-Agent': 'FirstExerciseLocal/1.0', 'Accept': '*/*'}
            if auth:
                headers['Authorization'] = 'Infuser ' + auth
            delay = None
            try:
                with self.opener.open(request.Request(url, headers=headers), timeout=30) as response:
                    body = response.read(20_000_001)
                    if len(body) > 20_000_000:
                        raise RefreshError('Source response size exceeded')
                path = self.folder / filename
                path.write_bytes(body)
                return body, {'url': url, 'file': filename, 'observedAt': now().isoformat(),
                              'sha256': hashlib.sha256(body).hexdigest()}
            except error.HTTPError as exc:
                status = exc.code
                delay = retry_delay(exc.headers.get('Retry-After'))
                exc.close()
                if status not in {429, 500, 502, 503, 504}:
                    raise RefreshError(f'HTTP {status}: {host}') from None
            except (error.URLError, TimeoutError, socket.timeout, ConnectionError):
                status = 'network'
            if attempt == 2:
                raise RefreshError(f'Transient source failure: {status} {host}') from None
            if delay is not None and delay > 60:
                # Do not violate a long server cooldown with an early retry.
                raise RefreshError(f'Cooldown requested: {int(delay)} seconds')
            time.sleep(delay if delay is not None else 2 ** (attempt + 1) + random.random())


def service_key():
    value = os.environ.get('DATA_GO_KR_COURSE_KEY', '')
    if not value:
        path = Path(os.environ.get('CONTEST_KEYS_FILE', 'keys.env'))
        try:
            for line in path.read_text().splitlines():
                if line.startswith('DATA_GO_KR_COURSE_KEY='):
                    value = line.split('=', 1)[1].strip().strip('\"\'')
                    break
        except OSError:
            pass
    if not value:
        raise RefreshError('DATA_GO_KR_COURSE_KEY is missing')
    return parse.unquote(value)


def select_endpoint(spec, dataset):
    if spec.get('host') != 'api.odcloud.kr' or spec.get('basePath') != '/api':
        raise RefreshError('Unexpected API specification host/basePath')
    candidates = []
    for path, methods in spec.get('paths', {}).items():
        summary = methods.get('get', {}).get('summary', '')
        date = re.search(r'_(\d{8})$', summary)
        if path.startswith('/' + dataset + '/v1/uddi:') and date:
            datetime.strptime(date[1], '%Y%m%d')
            candidates.append((date[1], path))
    if not candidates:
        raise RefreshError('No dated API version in specification')
    version, path = max(candidates)
    if len([c for c in candidates if c[0] == version]) != 1:
        raise RefreshError('Ambiguous latest API version')
    return 'https://api.odcloud.kr/api' + path, version


def collect_apis(fetcher, key):
    all_rows, sources = {}, []
    for slug, dataset in IDS.items():
        body, spec_source = fetcher.get('https://infuser.odcloud.kr/oas/docs?namespace=' + dataset + '/v1', slug + '-spec.json')
        endpoint, version = select_endpoint(json.loads(body), dataset)
        rows, pages, total = [], [], None
        while total is None or len(rows) < total:
            page = len(pages) + 1
            if page > 100:
                raise RefreshError('API page limit exceeded')
            body, source = fetcher.get(endpoint + '?' + parse.urlencode({'page': page, 'perPage': 1000, 'returnType': 'JSON'}), f'{slug}-api-{page}.json', key)
            obj = json.loads(body)
            current_total = obj.get('totalCount')
            if type(current_total) is not int or current_total <= 0 or current_total > 100_000:
                raise RefreshError('Invalid API total count')
            if total is not None and total != current_total:
                raise RefreshError('API total changed during pagination')
            total = current_total
            batch = obj.get('data')
            if not isinstance(batch, list) or not batch or len(batch) > 1000:
                raise RefreshError('Invalid API page')
            required = {'강좌명', '일련번호', '수강시간', '수강요일', '수강대상', '수강시작일', '수강종료일'} if slug == 'olympic' else {'강좌명', '일련번호', '시작종료시간', '요일', '강습반'}
            required |= {'시작일', '종료일'} if slug == 'bundang' else ({'시작종료일자'} if slug != 'olympic' else set())
            if any(not isinstance(r, dict) or not required <= r.keys() for r in batch):
                raise RefreshError('API schema changed: ' + slug)
            rows.extend({k: '' if v is None else str(v).strip() for k, v in r.items()} for r in batch)
            pages.append(source)
        if len(rows) != total or len({r['일련번호'] for r in rows}) != total:
            raise RefreshError('API incomplete or duplicate page')
        all_rows[slug] = rows
        sources.append({'id': dataset, 'name': slug, 'kind': 'api', 'rows': total, 'version': version,
                        'url': f'https://www.data.go.kr/data/{dataset}/fileData.do',
                        'endpoint': endpoint, 'observedAt': pages[0]['observedAt'], 'spec': spec_source, 'pages': pages})
        print(f'{slug}: API {total} records, version {version}', flush=True)
    return all_rows, sources


def parse_listing(body, slug, url):
    tree = html.fromstring(body)
    options = tree.xpath('//select[@id="itemCode"]/option[@value!=""]')
    categories = [o.get('value') for o in options]
    if not categories or len(categories) != len(set(categories)) or any(not re.fullmatch(r'\d+', c) for c in categories):
        if '확인가능합니다' in tree.text_content() and '매달' in tree.text_content():
            raise RefreshError('Official monthly listing is outside its public viewing period; retained last verified catalog')
        raise RefreshError('Missing or invalid category selector')
    labels = tree.xpath('//label[normalize-space(.)="수강월"]/following-sibling::span[1]')
    text = labels[0].text_content() if len(labels) == 1 else ''
    month = re.fullmatch(r'\s*(20\d{2})년\s*(\d{1,2})월\s*', text)
    if not month or not 1 <= int(month[2]) <= 12:
        raise RefreshError('Missing listing month')
    period = f'{month[1]}-{int(month[2]):02}'
    tables = tree.xpath('//table[.//th[normalize-space(.)="강좌명"]]')
    if len(tables) != 1:
        raise RefreshError('Public listing table changed')
    table = tables[0]
    headers = table.xpath('.//thead/tr/th')
    positions = {re.sub(r'\s+', '', h.text_content()): i for i, h in enumerate(headers) if 'none' not in h.get('class', '').split()}
    if set(positions) != set(HEADERS):
        raise RefreshError('Public visible column schema changed')
    rows = []
    for row in table.xpath('.//tbody/tr'):
        cells = row.xpath('./th|./td')
        if len(cells) != len(headers):
            raise RefreshError('Unexpected row layout (not a verified empty table)')
        values = [' '.join(cells[positions[h]].text_content().split()) for h in HEADERS]
        if not values[0] or not values[1]:
            raise RefreshError('Missing public course identity')
        rows.append(dict(zip(['sport', 'name', 'start', 'end', 'days', 'priceText', 'capacityText'], values),
                         center=slug, centerName=CENTERS[slug][1], month=period, sourceUrl=url))
    return categories, period, rows


def collect_official(fetcher):
    rows, sources, indexes = [], [], []
    for slug, (sid, name) in CENTERS.items():
        url = BASE + '?scId=' + sid
        body, index_source = fetcher.get(url, slug + '-index.html')
        categories, month, _ = parse_listing(body, slug, url)
        indexes.append({**index_source, 'center': slug, 'categories': categories, 'month': month})
        for code in categories:
            url = BASE + '?scId=' + sid + '&itemCode=' + code
            body, source = fetcher.get(url, f'{slug}-{code}.html')
            found_categories, found_month, batch = parse_listing(body, slug, url)
            if found_categories != categories or found_month != month:
                raise RefreshError('Official catalog changed during collection: ' + slug)
            rows.extend(batch)
            sources.append({**source, 'center': slug, 'rows': len(batch), 'month': month})
        print(f'{name}: {len(categories)} pages, {sum(r["center"] == slug for r in rows)} rows', flush=True)
    return {'rows': rows, 'sources': sources, 'indexes': indexes}


def api_period(row):
    raw = row.get('시작종료일자')
    parts = re.split(r'[~∼～]', raw) if raw else [row.get('시작일', row.get('수강시작일', '')), row.get('종료일', row.get('수강종료일', ''))]
    return [x.strip()[:10] for x in parts]


def build_catalog(api, api_sources, live, at=None):
    at = at or now()
    indexes = {}
    for slug, rows in api.items():
        index = defaultdict(list)
        for r in rows:
            r = {k: '' if v is None else str(v).strip() for k, v in r.items()}
            index[(norm(r['강좌명']), norm(r.get('시작종료시간', r.get('수강시간', ''))), norm(r.get('요일', r.get('수강요일', ''))))].append(r)
        indexes[slug] = index
    observations = {s['url']: s['observedAt'] for s in live['sources']}
    courses, excluded, unmatched = {}, [], []
    identity = lambda r: f"{r['center']}|{r['month']}|{norm(r['name'])}|{r['start']}|{r['days']}"
    variants = defaultdict(set)
    for r in live['rows']:
        variants[identity(r)].add((r['end'], r['priceText']))
    for r in live['rows']:
        reason = None
        start, end = minutes(r['start']), minutes(r['end'])
        days, optional = parse_days(r['days'], r['name'])
        if '폐강' in r['name']:
            reason = 'closed'
        elif len(variants[identity(r)]) > 1:
            reason = 'conflicting_identity'
        elif start is None or end is None or start >= end:
            reason = 'invalid_time'
        elif not days:
            reason = 'missing_lesson_days'
        elif not re.fullmatch(r'\d{1,3}(?:,\d{3})*|\d+', r['priceText']):
            reason = 'invalid_price'
        # Only this month or next month's published catalog may enter recommendations.
        month_index = lambda d: d.year * 12 + d.month
        listing_date = datetime.strptime(r['month'], '%Y-%m')
        if month_index(listing_date) not in {month_index(at), month_index(at) + 1}:
            reason = 'stale_month'
        if reason:
            excluded.append({'reason': reason, 'row': r})
            continue
        candidates = indexes[r['center']].get((norm(r['name']), norm(r['start'] + '-' + r['end']), norm(r['days'])), [])
        effective = [c for c in candidates if len(api_period(c)) == 2 and api_period(c)[0] <= r['month'] + '-01' <= api_period(c)[1]]
        effective.sort(key=lambda c: api_period(c)[0], reverse=True)
        c = effective[0] if effective else {}
        target_values = {x.get('강습반', x.get('수강대상', '')).strip() for x in effective if api_period(x)[0] == api_period(c)[0]}
        target = next(iter(target_values)) if len(target_values) == 1 else ''
        level, level_reason = classify(r['name'], r['sport'])
        groups, gender, warnings = targets(r['name'], target)
        births = birth_range(r['name'])
        if births:
            year = listing_date.year
            groups = [g for g, lo, hi in [('preschool', year-6, year), ('child', year-12, year-7), ('teen', year-18, year-13), ('adult', 1900, year-19)] if births[0] <= hi and births[1] >= lo]
            warnings.append(f'명시된 출생연도 범위: {births[0]}~{births[1]}년생')
        if len(target_values) > 1:
            warnings.append('공공데이터의 수강 대상이 서로 달라 확인이 필요합니다.')
        if not c:
            unmatched.append(r)
            warnings.append('현재 수강월에 적용되는 공공데이터 항목이 없어 공식 목록에 명시된 조건만 사용합니다.')
        key = identity(r)
        course = {**r, 'id': hashlib.sha256(key.encode()).hexdigest()[:16], 'startMin': start, 'endMin': end,
                  'lessonDays': days, 'optionalDays': optional, 'price': int(r['priceText'].replace(',', '')),
                  'level': level, 'levelReason': level_reason, 'groups': groups, 'birthRange': births,
                  'gender': gender, 'targetRaw': target, 'warnings': warnings, 'datasetId': IDS[r['center']],
                  'apiRowId': c.get('일련번호'), 'apiCourseId': c.get('강좌번호', c.get('강좌일련번호')),
                  'apiEffectivePeriod': api_period(c) if c else None, 'apiMatched': bool(c),
                  'observedAt': observations[r['sourceUrl']], 'enrollmentUrl': 'https://www.ksponco.or.kr/spm/',
                  'curriculumUrl': r['sourceUrl']}
        if key in courses:
            old = courses[key]
            if any(old[k] != course[k] for k in ['end', 'price', 'groups', 'gender', 'birthRange']):
                raise RefreshError('Conflicting official course identity')
            excluded.append({'reason': 'duplicate', 'row': r})
            continue
        courses[key] = course
    values = list(courses.values())
    return {'schemaVersion': 2, 'generatedAt': at.isoformat(), 'sources': api_sources, 'liveSources': live['sources'],
            'indexSources': live['indexes'], 'courses': values, 'freshnessHours': 26,
            'coverage': {'apiRows': sum(len(x) for x in api.values()), 'liveRows': len(live['rows']),
                         'matchedRows': sum(c['apiMatched'] for c in values), 'unmatchedLiveRows': len(unmatched),
                         'excluded': dict(Counter(x['reason'] for x in excluded)),
                         'centers': dict(Counter(c['centerName'] for c in values))},
            'notes': ['공식 목록의 수강월 기준입니다. 실제 운영·잔여석·접수 가능 여부는 센터 확인이 필요합니다.',
                      'API 확인시각과 원본 데이터 버전은 다릅니다. 가격·시간·요일은 공식 목록을 우선합니다.'],
            'audit': {'excluded': excluded, 'unmatched': unmatched}}


def validate_catalog(catalog, previous=None):
    if set(c['center'] for c in catalog['courses']) != set(CENTERS):
        raise RefreshError('Missing center in candidate snapshot')
    if len(catalog['courses']) < 100 or len(catalog['courses']) < catalog['coverage']['liveRows'] * .8:
        raise RefreshError('Unexpected coverage loss')
    if any(c['reason'] == 'stale_month' for c in catalog['audit']['excluded']):
        raise RefreshError('Official site still displays an expired/unexpected month')
    if previous:
        for slug in CENTERS:
            old = sum(c['center'] == slug for c in previous['courses'])
            new = sum(c['center'] == slug for c in catalog['courses'])
            if old and new < old * .75:
                raise RefreshError('More than 25% center coverage loss: ' + slug)


def run_refresh(root=ROOT, force=False):
    runtime = root / 'data/runtime'
    runtime.mkdir(parents=True, exist_ok=True)
    with (runtime / 'refresh.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return {'status': 'already-running'}
        state_path = runtime / 'status.json'
        state = read_json(state_path, {})
        if maintenance(now()) or (not force and not due(state, now())):
            return state
        started = now()
        snapshot_id = started.strftime('%Y%m%dT%H%M%S') + '-' + uuid.uuid4().hex[:8]
        folder = root / 'data/raw/snapshots' / snapshot_id
        folder.mkdir(parents=True)
        state.update(status='running', attemptStartedAt=started.isoformat(), snapshotId=snapshot_id)
        atomic_json(state_path, state)
        fetcher = Fetcher(folder)
        try:
            api, sources = collect_apis(fetcher, service_key())
            live = collect_official(fetcher)
            for source in [*live['sources'], *live['indexes'], *[s['spec'] for s in sources], *[p for s in sources for p in s['pages']]]:
                source['file'] = str((folder / source['file']).relative_to(root))
            catalog = build_catalog(api, sources, live)
            catalog['snapshotId'] = snapshot_id
            previous = read_json(root / 'dist/data.json')
            validate_catalog(catalog, previous)
            atomic_json(folder / 'live.json', live)
            audit = catalog.pop('audit')
            atomic_json(folder / 'audit.json', audit)
            catalog['validatedAt'] = now().isoformat()
            catalog['publishedAt'] = now().isoformat()
            atomic_json(folder / 'catalog.json', catalog)
            if previous:
                atomic_json(folder / 'previous-catalog.json', previous)
            # This is the only public commit point. Everything above may fail safely.
            atomic_json(root / 'dist/data.json', catalog)
            atomic_json(root / 'data/catalog-fallback.json', catalog)
            state = {'status': 'ok', 'lastSuccessAt': started.isoformat(), 'completedAt': now().isoformat(),
                     'snapshotId': snapshot_id, 'requests': fetcher.requests, 'coverage': catalog['coverage'], 'failures': 0}
            atomic_json(state_path, state)
            print('Published validated snapshot: ' + snapshot_id, flush=True)
            return state
        except Exception as exc:
            # Never stringify arbitrary HTTP exceptions: some include URLs/headers.
            message = str(exc) if isinstance(exc, RefreshError) else type(exc).__name__
            failures = state.get('failures', 0) + 1
            retry_at = now() + timedelta(minutes=min(360, 15 * 2 ** min(failures - 1, 5)))
            if any(s in message for s in ['HTTP 401', 'HTTP 403', 'missing', 'schema', 'layout', 'coverage', 'Missing center']):
                retry_at = daily_slot(now()) + timedelta(days=1)
            cooldown = re.search(r'Cooldown requested: (\d+)', message)
            if cooldown:
                retry_at = max(retry_at, now() + timedelta(seconds=int(cooldown[1])))
            state.update(status='failed', error=message, failures=failures, nextAttemptAt=retry_at.isoformat(), requests=fetcher.requests)
            atomic_json(state_path, state)
            atomic_json(folder / 'failure.json', state)
            print('Refresh failed; previous snapshot retained: ' + message, flush=True)
            return state


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()
    result = run_refresh(force=args.force)
    raise SystemExit(1 if result.get('status') == 'failed' else 0)
