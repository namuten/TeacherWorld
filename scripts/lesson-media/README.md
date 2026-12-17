# 수업 그림 (lesson media) 다시 만들기

수업 화면에 쓰는 설명 그림의 원본은 SVG이고, 앱에서 쓰는 파일은 WebP입니다.
SVG를 고친 뒤에는 아래 명령으로 WebP를 다시 만듭니다.

## 폴더

| 경로 | 내용 |
|---|---|
| `scripts/lesson-media/render-svg.ts` | SVG → PNG(Playwright chromium) → WebP(`cwebp -q 80`) 변환 스크립트 |
| `scripts/lesson-media/<lesson-id>/*.svg` | 그림 원본 (viewBox 1600×900). 파일 이름 = 미디어 id |
| `public/assets/content/making/<lesson-id>/*.webp` | 결과물. 수업 JSON이 이 파일을 가리킵니다 |

## 다시 만들기

```bash
pnpm exec tsx scripts/lesson-media/render-svg.ts \
  scripts/lesson-media/toy-motorcycle-01 \
  public/assets/content/making/toy-motorcycle-01
```

- 폴더 안의 모든 `.svg`를 너비 1600px로 그려 같은 이름의 `.webp`로 저장합니다.
- 파일마다 `ok`/`FAIL`, 너비, 크기가 출력됩니다. 300 KB를 넘거나 너비가 1600px보다 작으면 실패(종료 코드 1)합니다.

## 필요한 것

- Playwright chromium: `pnpm exec playwright install chromium` (e2e 테스트용으로 이미 설치되어 있으면 생략)
- `cwebp` (libwebp): macOS는 `brew install webp`
- 글꼴: SVG는 `Pretendard` → `Apple SD Gothic Neo` → `Noto Sans KR` → `Malgun Gothic` 순서로 씁니다.
  만드는 컴퓨터에 이 중 하나가 있어야 한글이 제대로 나옵니다. 같은 글꼴로 만들어야 결과가 같습니다.

## 그림 규칙 (toy-motorcycle-01)

- 프로젝터용: 큰 단순 도형, 테두리 4–6px, 강한 대비, 그림마다 한글 라벨 3개 이하.
- 색: MDF `#d8b98a`, 빨간 전선 `#d9453b`, 검은 전선 `#2b2f36`, 움직임 화살표 파랑 `#2f6fd6`,
  "선생님 확인" 표시는 노란 점선 원.
- 확인되지 않은 사실(건전지 규격·전압, 모터 극성 +/−, 전선 잇는 방법)은 그리지 않습니다.
- 스위치 핀은 **2개**로 그립니다 (소유자 확인 2026-12-17). 어느 핀이 어느 단자인지는 그리지 않습니다.
- 원본 영상 화면은 쓰지 않습니다. 실물 사진이 생기면 같은 파일 이름의 WebP로 바꿔 넣으면 됩니다.
