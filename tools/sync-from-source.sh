#!/usr/bin/env bash
# 작업 폴더(~/Developments/gappun)의 변경을 공개용 저장소로 가져온다.
# 공개용에서 따로 고친 파일(OWNED)은 덮어쓰지 않고 달라진 곳을 알려 준다. 기획서·보고서·제출 서류는 가져오지 않는다.
set -euo pipefail
SRC="${1:-$HOME/Developments/gappun}"
DST="$(cd "$(dirname "$0")/.." && pwd)"
[ -d "$SRC/src" ] || { echo "작업 폴더를 찾을 수 없습니다: $SRC"; exit 1; }

COPY=(
  src tests index.html package.json package-lock.json tsconfig.json playwright.config.ts
  requirements.txt THIRD_PARTY_NOTICES.txt .node-version
  scripts/refresh_data.py scripts/refresh_policies.py scripts/refresh_guidance.py scripts/build_data.py
  scripts/serve.py scripts/dev.mjs scripts/python.mjs
  data/official-guidance.json data/registration-policies.json data/guidance-evidence data/policy-evidence
)
# 공개용에서 고친 파일: 상대 경로·안내 주소·키 파일 경로
OWNED=(src/guidance.ts src/catalog.ts src/EnrollmentGuide.tsx src/CourseViews.tsx scripts/refresh_data.py vite.config.ts)

owned() { for o in "${OWNED[@]}"; do [ "$1" = "$o" ] && return 0; done; return 1; }

for item in "${COPY[@]}"; do
  if [ -d "$SRC/$item" ]; then
    mkdir -p "$DST/$item"
    while IFS= read -r f; do
      rel="${item}/${f}"
      if owned "$rel"; then continue; fi
      mkdir -p "$(dirname "$DST/$rel")"; cp "$SRC/$rel" "$DST/$rel"
    done < <(cd "$SRC/$item" && find . -type f ! -name '.DS_Store' ! -path '*/__pycache__/*' | sed 's#^\./##')
  elif [ -f "$SRC/$item" ]; then
    if owned "$item"; then
      echo "수동 확인 필요(공개용에서 고친 파일): $item"
      diff -q "$SRC/$item" "$DST/$item" >/dev/null || echo "  작업 폴더와 내용이 다릅니다. 변경이 있었다면 공개용 파일에 직접 옮겨 주세요."
    else
      cp "$SRC/$item" "$DST/$item"
    fi
  fi
done
echo "가져오기 끝. 아래 변경을 확인한 뒤 커밋해 주세요."
git -C "$DST" status --short
