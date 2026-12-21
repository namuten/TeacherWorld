# NotebookLM 5-Page Review Webtoon Generation Guide

## Studio Settings (Exact)
- Source Website URL: `https://github.com/namuten/TeacherWorld/blob/main/docs/lesson-designs/<slug>.md`
  *(Ensure Phase 1 is committed & pushed to `origin main` first!)*
- Studio → `슬라이드 자료` (Customize pencil icon):
  - **Format**: `자세한 자료` (Detailed Deck)
  - **Language**: `한국어`
  - **Length**: `기본값` (Default)
- Batch tip: when creating multiple webtoons, create 2–3 notebooks and trigger Slide Deck generation back-to-back so NotebookLM generates them in parallel on the server, then download each PDF (`PDF 다운로드`).

## Korean Prompt Template (Substitute `[...]` Fields)
```text
소스로 넣은 수업 설계서 「[수업 제목]」을 바탕으로, 수업이 끝난 뒤 초등학교 [학년]학년 학생이 집에서 휴대폰으로 한 번 더 읽는 복습 웹툰을 만들어 줘.

[형식]
- 가로 16:9 페이지 5쪽, 한 쪽에 컷 3~5개.
- 등장인물 2명: 호기심 많은 [학년]학년 아이 "로아"와 꼼꼼한 요리 과학 짝꿍 "셰피". 첫 쪽에 이름과 한 줄 소개를 넣어.
- 밝고 따뜻한 학습 만화 그림체. 모든 쪽에서 인물 생김새와 앞치마·옷을 똑같이 유지해.

[내용 흐름]
1쪽: 생활 속 궁금증으로 시작하고, 핵심 질문 "[핵심 질문]"을 던진다.
2쪽: 재료와 계량([2인분 재료·양념]), 손질 과정 및 안전 주의([안전 수칙 1]) + 오개념 해결 1([로아의 착각 1 → 과학적 바로잡기]).
3쪽: 핵심 조리 과정과 과학 원리 변화([핵심 조리 단계 및 시간·온도]).
4쪽: 오개념 해결 2([로아의 착각 2 → 과학적 바로잡기]) + 화기/위생 안전 주의([안전 수칙 2]) + 마무리 완성.
5쪽: 처음 궁금증에 답하고, "오늘의 핵심" 한 컷으로 정리([핵심 낱말 1, 핵심 낱말 2] 설명 상자 포함).

[정확성 — 꼭 지켜]
- 그림과 말이 항상 맞아야 해. 불 끄기, 시계 시간, 재료 순서, 비교 대비가 말풍선과 정확히 일치하게 그려.
- 설계서에 없는 사실이나 어려운 화학 용어는 넣지 마.

[글자]
- 말풍선은 짧게, 한 줄 14자 안쪽, 3줄 이내.
- [학년]학년이 아는 쉬운 낱말로 쓰고, 새 낱말은 설명 상자로 한 줄 풀이해.
- 모든 글자는 맞춤법이 정확한 한국어로 또렷하게. 영어 효과음 금지.
```

## Convert PDF → WebP (Watermark Removed)
```bash
cp "<downloaded_pdf>" webtoon-sources/<slug>.pdf
PYTHON=/usr/local/bin/python3.13 REVIEW_DIR=/tmp/<slug>-review \
  scripts/webtoon/build-webtoon.sh webtoon-sources/<slug>.pdf cooking/<slug>
```

## Visual QA Checklist (Inspect `p1.webp..p5.webp` via `read_file`)
- All 5 pages exist, crisp Korean text, zero garbled characters or typos.
- Measurements, times, and safety warnings match `docs/lesson-designs/<slug>.md`.
- Visual details match speech bubbles (e.g., flame off when stated, no stove for no-heat dishes, accurate clocks).
- Bottom-right NotebookLM watermark cleanly removed.
- Transcribe full reading-order Korean dialogue into `webtoon.pages[].alt.ko` in `content/labs/cooking/<slug>.json`.
