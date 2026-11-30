"""Revalidate reviewed facts; parse only the public tennis wait-list automatically."""
import hashlib
import json
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from lxml import html

ROOT = Path(__file__).resolve().parents[1]
TENNIS_URL = 'https://www.ksponco.or.kr/spm/reservationStatus/tennis/waitList.do'

def fetch(url):
    with urlopen(Request(url, headers={'User-Agent': 'Gappun-public-guidance/1.0'}), timeout=15) as r:
        return r.read()

def evidence_text(body, source):
    text = body.decode('utf-8')
    if source['kind'] == 'curriculum':
        m = re.search(r'const '+re.escape(source['variable'])+r'\s*=\s*`([^`]+)`', text)
        if not m: raise ValueError('Missing curriculum')
        tree = html.fromstring(m[1])
        nodes = [tree]
    else:
        tree = html.fromstring(text)
        nodes = tree.xpath(source['xpath'])
    if not nodes: raise ValueError('Missing reviewed content')
    result = ' '.join(' '.join(n.xpath('.//text()[not(parent::script) and not(parent::style)]')) for n in nodes)
    result += ' '.join(' '.join(n.xpath('.//img/@src | .//img/@alt')) for n in nodes)
    return ' '.join(result.split())

def fingerprint(body, source):
    return hashlib.sha256(evidence_text(body, source).encode()).hexdigest()

def tennis_waits(body):
    tree = html.fromstring(body.decode('utf-8'))
    tables = tree.xpath('//table')
    if not tables: raise ValueError('Missing tennis table')
    rows = tables[0].xpath('.//tbody/tr')
    if len(rows) != 5: raise ValueError('Unexpected tennis rows')
    out = []
    for row, label in zip(rows, ['주중 실외','주중 실내','주말 실외','주말 실내','수요일 실내']):
        cells = [' '.join(' '.join(c.itertext()).split()) for c in row.xpath('./td|./th')]
        if len(cells)!=17 or ' '.join(cells[:2])!=label: raise ValueError('Unexpected tennis row order')
        values = cells[-15:]
        if len(values)!=15 or any(not re.fullmatch(r'\d+|마감|X', x) for x in values):
            raise ValueError('Unexpected tennis cells')
        out.append({'label':label,'hours':[i+6 for i,x in enumerate(values) if x.isdigit()]})
    return out

def refresh_guidance(force=False, root=ROOT, fetcher=fetch, now=None):
    now = now or datetime.now(timezone.utc)
    path = root/'dist/guidance.json'
    manifest = json.loads((root/'data/official-guidance.json').read_text())
    try: old=json.loads(path.read_text())
    except (OSError, ValueError): old={}
    def due(state, hours):
        try: return force or now-datetime.fromisoformat(state['checkedAt'])>=timedelta(hours=hours)
        except (KeyError, ValueError, TypeError): return True
    out={'sources':{},'tennis':old.get('tennis',{})}
    cache={}
    def get(url):
        if url not in cache: cache[url]=fetcher(url)
        return cache[url]
    for key,source in manifest['sources'].items():
        state=old.get('sources',{}).get(key,{})
        if not due(state,24 if state.get('status')=='verified' else 1) and state.get('reviewHash')==source['sha256']:
            out['sources'][key]=state;continue
        try: status='verified' if fingerprint(get(source['url']),source)==source['sha256'] else 'changed'
        except Exception: status='unavailable'
        out['sources'][key]={'status':status,'checkedAt':now.isoformat(),'reviewHash':source['sha256']}
    if due(out['tennis'],.25):
        try: out['tennis']={'status':'verified','checkedAt':now.isoformat(),'rows':tennis_waits(get(TENNIS_URL))}
        except Exception: out['tennis']={'status':'unavailable','checkedAt':now.isoformat(),'rows':[]}
    if out != old:
        path.parent.mkdir(parents=True,exist_ok=True)
        temp=path.with_suffix('.tmp');temp.write_text(json.dumps(out,ensure_ascii=False));temp.replace(path)
    return out

if __name__=='__main__':
    result=refresh_guidance(force=True)
    print(json.dumps({'sources':{k:v['status'] for k,v in result['sources'].items()},'tennis':result['tennis']['status']},ensure_ascii=False))
