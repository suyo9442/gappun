"""게시 전 확인: 강좌 자료가 읽히고 비어 있지 않은지, 얼마나 오래된 자료인지 알린다."""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

folder = Path(sys.argv[1])
data = json.loads((folder / 'data.json').read_text(encoding='utf-8'))
assert isinstance(data.get('courses'), list) and data['courses'], '강좌 자료가 비어 있습니다'
age = datetime.now(timezone.utc) - datetime.fromisoformat(data['publishedAt'])
hours = age.total_seconds() / 3600
print(f"강좌 {len(data['courses'])}건, 게시 후 {hours:.1f}시간")
if hours >= 26:
    print('::warning::게시된 강좌 자료가 26시간을 넘었습니다. 화면은 확인 날짜를 표시하고 저장된 강좌 목록을 제공합니다')
