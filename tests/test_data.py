import copy
import fcntl
import json
import sys
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import refresh_data as d

AT = datetime(2026, 11, 26, 12, tzinfo=d.KST)
ROW = {'center': 'swimming', 'centerName': '올림픽수영장', 'month': '2026-12', 'sport': '수영',
       'name': '신기초 성인', 'start': '10:00', 'end': '10:50', 'days': '월,수,금',
       'priceText': '70,000', 'capacityText': '15', 'sourceUrl': d.BASE}
API = {'강좌명': ROW['name'], '시작종료시간': '10:00~10:50', '요일': '월,수,금', '강습반': '성인',
       '시작종료일자': '2026-01-01~9999-12-31', '일련번호': 1, '강좌번호': 42}


def catalog(rows=None, api=None):
    live = {'rows': rows if rows is not None else [copy.deepcopy(ROW)], 'indexes': [],
            'sources': [{'url': d.BASE, 'observedAt': AT.isoformat()}]}
    return d.build_catalog({'swimming': api if api is not None else [API]}, [], live, AT)


def markup(empty=False):
    return ('<html><head><meta charset="utf-8"></head><body><label>수강월</label><span>2026년 12월</span><select id="itemCode"><option value="">선택</option><option value="004">수영</option></select>'
            '<table><thead><tr>' + ''.join('<th>' + x + '</th>' for x in d.HEADERS) + '<th class="none">등록가능 인원(명)</th></tr></thead><tbody>' +
            ('' if empty else '<tr><td>수영</td><td>신기초</td><td>10:00</td><td>10:50</td><td>월수금</td><td>70,000</td><td>15</td><td class="none">SECRET_HIDDEN_VALUE</td></tr>') + '</tbody></table>').encode()


class Scheduling(unittest.TestCase):
    def test_first_run_and_missed_daily_slot(self):
        self.assertTrue(d.due({}, AT))
        state = {'lastSuccessAt': AT.isoformat()}
        self.assertFalse(d.due(state, AT + timedelta(hours=15, minutes=59)))
        self.assertTrue(d.due(state, AT + timedelta(hours=16)))
        self.assertTrue(d.due(state, AT + timedelta(days=5)))

    def test_retry_and_maintenance(self):
        self.assertFalse(d.due({}, AT.replace(hour=23, minute=55)))
        self.assertFalse(d.due({}, AT.replace(hour=0, minute=9)))
        self.assertTrue(d.due({}, AT.replace(hour=0, minute=10)))
        self.assertFalse(d.due({'nextAttemptAt': (AT + timedelta(minutes=15)).isoformat()}, AT))
        self.assertEqual(d.retry_delay('120', AT), 120)
        self.assertEqual(d.retry_delay('Thu, 26 Nov 2026 03:02:00 GMT', AT), 120)

    def test_interrupted_and_failed_manual_run_retry_even_after_daily_success(self):
        for status in ['failed', 'running']:
            self.assertTrue(d.due({'status': status, 'lastSuccessAt': AT.isoformat()}, AT))


class Parsing(unittest.TestCase):
    def test_visible_columns_only_and_explicit_empty(self):
        _, month, rows = d.parse_listing(markup(), 'swimming', d.BASE)
        self.assertEqual(month, '2026-12')
        self.assertNotIn('SECRET_HIDDEN_VALUE', json.dumps(rows))
        self.assertEqual(d.parse_listing(markup(True), 'swimming', d.BASE)[2], [])

    def test_layout_change_fails_closed(self):
        for body in [b'<html>login</html>', markup().replace('강습비(원)'.encode(), b'price'), markup().replace(b'<td>15</td>', b'')]:
            with self.assertRaises(d.RefreshError):
                d.parse_listing(body, 'swimming', d.BASE)

    def test_latest_dated_version_and_host_restriction(self):
        spec = {'host': 'api.odcloud.kr', 'basePath': '/api', 'paths': {'/123/v1/uddi:old': {'get': {'summary': '강좌_20260101'}}, '/123/v1/uddi:new': {'get': {'summary': '강좌_20261123'}}}}
        self.assertEqual(d.select_endpoint(spec, '123')[1], '20261123')
        spec['host'] = 'other.example'
        with self.assertRaises(d.RefreshError):
            d.select_endpoint(spec, '123')

    def test_api_total_changes_stop_pagination(self):
        spec = {'host': 'api.odcloud.kr', 'basePath': '/api', 'paths': {'/15101610/v1/uddi:x': {'get': {'summary': '강좌_20261123'}}}}
        class Fake:
            def __init__(self): self.n = 0
            def get(self, url, filename, auth=None):
                self.n += 1
                obj = spec if self.n == 1 else {'totalCount': 2 if self.n == 2 else 3, 'data': [API]}
                return json.dumps(obj).encode(), {'observedAt': AT.isoformat()}
        with self.assertRaisesRegex(d.RefreshError, 'total changed'):
            d.collect_apis(Fake(), 'TEST_ONLY')


class Matching(unittest.TestCase):
    def test_official_price_wins_and_provenance(self):
        c = catalog()['courses'][0]
        self.assertEqual(c['price'], 70000)
        self.assertTrue(c['apiMatched'])
        self.assertEqual(c['apiCourseId'], '42')
        self.assertEqual(c['observedAt'], AT.isoformat())

    def test_historical_or_future_api_does_not_supply_eligibility(self):
        row = {**ROW, 'name': '신기초'}
        for period in ['2020-01-01~2025-12-31', '2027-01-01~9999-12-31']:
            c = catalog([row], [{**API, '강좌명': '신기초', '시작종료일자': period}])['courses'][0]
            self.assertFalse(c['apiMatched'])
            self.assertEqual(c['groups'], [])

    def test_new_official_course_retained_without_invented_api(self):
        c = catalog([{**ROW, 'name': '신기초 19년생~14년생'}], [])['courses'][0]
        self.assertFalse(c['apiMatched'])
        self.assertEqual(c['birthRange'], [2014, 2019])
        self.assertEqual(c['groups'], ['child'])
        self.assertIsNone(c['apiCourseId'])

    def test_olympic_schema_and_target(self):
        row = {**ROW, 'center': 'olympic'}
        api = {'강좌명': row['name'], '수강시간': '10:00~10:50', '수강요일': '월,수,금', '수강대상': '성인',
               '수강시작일': '2026-01-01', '수강종료일': '9999-12-31', '강좌일련번호': 99}
        out = d.build_catalog({'olympic': [api]}, [], {'rows': [row], 'indexes': [], 'sources': [{'url': d.BASE, 'observedAt': AT.isoformat()}]}, AT)
        self.assertEqual(out['courses'][0]['apiCourseId'], '99')

    def test_conflicting_targets_do_not_certify_unknown_group(self):
        row = {**ROW, 'name': '신기초'}
        api = [{**API, '강좌명': row['name'], '강습반': target} for target in ['성인', '어린이']]
        c = catalog([row], api)['courses'][0]
        self.assertEqual(c['groups'], [])
        self.assertIn('서로 달라', ' '.join(c['warnings']))

    def test_closed_invalid_time_duplicates_and_conflicts(self):
        rows = [ROW, ROW, {**ROW, 'name': '폐강 신기초'}, {**ROW, 'start': '25:00'}]
        out = catalog(rows)
        self.assertEqual(len(out['courses']), 1)
        self.assertEqual(out['coverage']['excluded'], {'duplicate': 1, 'closed': 1, 'invalid_time': 1})
        out = catalog([ROW, {**ROW, 'priceText': '80,000'}])
        self.assertEqual(out['courses'], [])
        self.assertEqual(out['coverage']['excluded']['conflicting_identity'], 2)

    def test_stale_listing_month_not_recommended(self):
        self.assertEqual(catalog([{**ROW, 'month': '2026-10'}])['courses'], [])


class Publication(unittest.TestCase):
    def test_failed_refresh_preserves_published_bytes_and_timestamp(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            d.atomic_json(root / 'dist/data.json', {'published': 'previous'})
            before = (root / 'dist/data.json').read_bytes()
            with patch.object(d, 'now', return_value=AT), patch.object(d, 'service_key', return_value='TEST_ONLY'), patch.object(d, 'collect_apis', side_effect=d.RefreshError('HTTP 503: test')):
                result = d.run_refresh(root, force=True)
            self.assertEqual(result['status'], 'failed')
            self.assertNotIn('lastSuccessAt', result)
            self.assertEqual((root / 'dist/data.json').read_bytes(), before)
            self.assertNotIn('TEST_ONLY', (root / 'data/runtime/status.json').read_text())

    def test_single_writer_lock(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); (root / 'data/runtime').mkdir(parents=True)
            with (root / 'data/runtime/refresh.lock').open('a') as lock:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                self.assertEqual(d.run_refresh(root, force=True)['status'], 'already-running')


if __name__ == '__main__':
    unittest.main()
