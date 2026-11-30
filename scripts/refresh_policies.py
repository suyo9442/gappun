"""Recheck reviewed public guidance; changed text requires review, never auto-interpret."""
import hashlib
import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from lxml import html

ROOT=Path(__file__).resolve().parents[1]

def policy_text(body):
    tree=html.fromstring(body)
    lines=[x.strip() for x in tree.xpath('//text()[not(parent::script) and not(parent::style)]') if x.strip()]
    text=' '.join(lines)
    markers=['회원등록 이렇게','할인제도를']
    starts=[text.find(s) for s in markers if s in text]
    if not starts: raise ValueError('Missing guidance content')
    start=min(starts);end=text.find('TOP',start)
    if end<start: raise ValueError('Missing guidance boundary')
    return ' '.join(text[start:end].split())

def fingerprint(body):
    return hashlib.sha256(policy_text(body).encode()).hexdigest()

def refresh_policies(force=False,root=ROOT):
    path=root/'dist/policies.json'
    at=datetime.now(timezone.utc)
    try:
        old=json.loads(path.read_text())
        last=datetime.fromisoformat(old['attemptedAt'])
        if not force and (at-last)<timedelta(hours=24 if old.get('ok') else 1):return
    except (OSError,ValueError,KeyError):pass
    reviewed=json.loads((root/'data/registration-policies.json').read_text())
    out={'attemptedAt':at.isoformat(),'ok':True,'centers':{}}
    for center,policy in reviewed.items():
        states={}
        for kind in ['registration','discount']:
            source=policy[kind]
            try:
                with urlopen(Request(source['url'],headers={'User-Agent':'Gappun-public-guidance/1.0'}),timeout=15) as response:body=response.read()
                states[kind]='verified' if fingerprint(body)==source['sha256'] else 'changed'
            except Exception:
                states[kind]='unavailable'
        out['centers'][center]={'checkedAt':at.isoformat(),**states}
        out['ok']=out['ok'] and all(x=='verified' for x in states.values())
    path.parent.mkdir(parents=True,exist_ok=True)
    temp=path.with_suffix('.tmp');temp.write_text(json.dumps(out,ensure_ascii=False));temp.replace(path)
    return out

if __name__=='__main__':
    print(json.dumps(refresh_policies(force=True),ensure_ascii=False))
