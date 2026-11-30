"""Shared course interpretation helpers and the legacy refresh entry point."""
import csv,json,re,hashlib,calendar
from pathlib import Path
from collections import Counter,defaultdict
from datetime import datetime,timezone,timedelta
ROOT=Path(__file__).resolve().parents[1]
IDS={'swimming':'15101610','ilsan':'15114776','bundang':'15118652','olympic':'15110953'}
DAYS='월화수목금토일'
def norm(s): return re.sub(r'\s+','',s).replace('~','-')
def minutes(s):
    m=re.fullmatch(r'(\d{1,2}):(\d{2})',s)
    if not m or int(m[1])>23 or int(m[2])>59:return None
    return int(m[1])*60+int(m[2])
def parse_days(text,name):
    optional=''.join(re.findall(r'\(([^)]*)\)',text))
    text=re.sub(r'\([^)]*\)','',text)
    days=[i for i,d in enumerate(DAYS) if d in text]
    opts=[i for i,d in enumerate(DAYS) if d in optional]
    for match in re.finditer(r'([월화수목금토일])[^)]*자유수영',name):
        idx=DAYS.index(match[1]);days=[d for d in days if d!=idx];opts.append(idx)
    return days,sorted(set(opts))
def classify(name,sport):
    if any(x in name for x in ['단체','학교단체']):return 'group','학교·단체용 강좌입니다.'
    if '이상가능' in name or '이상 가능' in name:return 'experienced','강좌명에 선수기술 조건이 명시돼 있습니다.'
    if any(x in name for x in ['기초.중급','기초/중급']):return 'unknown','여러 수준이 혼합된 반으로 입문 가능 여부 확인이 필요합니다.'
    if '자유' in name and not any(x in name for x in ['신기초','초급','중급','기초']):
        return 'self','자유이용·개인운동으로, 입문 강습 여부는 별도 확인이 필요합니다.'
    if any(x in name for x in ['신기초','입문','처음','왕초보']):
        return 'intro','강좌명에 입문 표현이 있습니다.'
    if '수영' in sport:
        if any(x in name for x in ['초급','기초1','기초2','중급','상급','고급','연수','교정','마스터']):
            return 'experienced','공식 진도표상 신기초 다음 과정입니다. 초급도 완전 입문반과 다릅니다.'
        return 'unknown','공식 명칭만으로 입문 수준을 확정할 수 없습니다.'
    if '초급' in name or '기초' in name:return 'beginner','강좌명에 초급·기초가 명시돼 있습니다. 종목별 선수기술은 문의가 필요합니다.'
    if any(x in name for x in ['중급','상급','고급','연수','마스터']):return 'experienced','강좌명에 중급 이상 수준이 명시돼 있습니다.'
    return 'unknown','입문 가능 여부가 명시되지 않았습니다.'
def targets(name,raw):
    groups=[];warnings=[]
    if any(x in name for x in ['어린이','초등','유아','유치']):
        groups=['child'];warnings.append('어린이 강좌의 정확한 연령·학년은 센터 확인이 필요합니다.')
    elif any(x in name for x in ['청소년','중고생']):groups=['teen']
    else:
        if '성인' in raw or '성인' in name:groups.append('adult')
        if '청소년' in raw:groups.append('teen')
        if '어린이' in raw:groups.append('child')
    if any(x in name for x in ['유아','유치']):groups=['preschool']
    gender='female' if any(x in name+raw for x in ['여성','여자']) else 'any'
    if not groups:warnings.append('수강 대상 확인이 필요합니다.')
    if re.search(r'\d+\s*세|\d+\s*학년|\d+\s*[-~]\s*\d+\s*학년',name):
        warnings.append('강좌명에 별도 연령·학년 조건이 있습니다. 상세 조건을 확인해 주세요.')
    return groups,gender,warnings

def birth_range(name):
    m=re.search(r'(\d{2,4})년?생?\s*[~∼～-]\s*(\d{2,4})년?생',name)
    if not m:return None
    years=[int(m[1]),int(m[2])]
    return sorted([y+2000 if y<100 else y for y in years])

def main():
    # Retain the old entry point, but never republish unchecked CSV snapshots.
    from refresh_data import run_refresh
    result=run_refresh(force=True)
    raise SystemExit(1 if result.get('status')=='failed' else 0)

if __name__=='__main__':main()
