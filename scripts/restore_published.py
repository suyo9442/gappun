"""직전 게시본 복원.

GitHub Actions의 실행 환경은 매번 저장소에 있던 자료로 시작한다. 공개 주소에 이미 게시된 자료가 더 새로우면
그 자료를 받아 dist/에 놓고, 갱신이 실패해도 직전 정상 자료가 유지되게 한다. 26시간이 지난 자료는 화면에서 확인 날짜를 표시하고 계속 탐색할 수 있다.
"""
import json
import sys
from datetime import datetime
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
NAMES = ('data.json', 'policies.json', 'guidance.json')


def fetch_json(url):
    with urlopen(Request(url, headers={'User-Agent': 'gappun-restore'}), timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def stamp(name, value):
    """자료가 만들어진 시각. 읽을 수 없으면 None."""
    try:
        if name == 'data.json':
            text = value['publishedAt']
        elif name == 'guidance.json':
            text = value['tennis']['checkedAt']
        else:
            text = value['attemptedAt']
        return datetime.fromisoformat(text)
    except (KeyError, TypeError, ValueError):
        return None


def valid(name, value):
    if not isinstance(value, dict):
        return False
    if name == 'data.json':
        return isinstance(value.get('courses'), list) and len(value['courses']) > 0 and stamp(name, value) is not None
    if name == 'guidance.json':
        return isinstance(value.get('sources'), dict) and isinstance(value.get('tennis'), dict)
    return True


def restore(base, root=ROOT):
    """공개 주소의 자료가 저장소 자료보다 새로우면 받아 온다. 결과를 파일별로 돌려준다."""
    result = {}
    for name in NAMES:
        path = root / 'dist' / name
        try:
            remote = fetch_json(base.rstrip('/') + '/' + name)
        except Exception as exc:
            result[name] = 'unavailable: ' + type(exc).__name__
            continue
        if not valid(name, remote):
            result[name] = 'invalid'
            continue
        try:
            local = json.loads(path.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            local = None
        remote_time, local_time = stamp(name, remote), stamp(name, local) if local else None
        if local is None or local_time is None or (remote_time and remote_time > local_time):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(remote, ensure_ascii=False), encoding='utf-8')
            result[name] = 'restored'
        else:
            result[name] = 'kept-repository-copy'
    return result


if __name__ == '__main__':
    outcome = restore(sys.argv[1])
    for key, value in outcome.items():
        print(key + ': ' + value)
