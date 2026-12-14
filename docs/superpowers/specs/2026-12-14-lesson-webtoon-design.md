# Lesson webtoon page — design

Date: 2026-12-14 · Branch: `feature/stage-6-lesson-webtoon` · Status: awaiting owner approval

## Intent
After class, students open a webtoon at home (phone or PC) that retells the lesson as a story, to consolidate
what they learned. It is a review aid outside class, not part of the teacher-led flow. The teacher shares
the link (e.g. class chat). First webtoon: `making/gear-spinner-01` 「빙글빙글 톱니바퀴」
(source: `세_번째_톱니바퀴는_왜_같은_쪽으로_돌까_.pdf`, 5 landscape pages 2688×1512, 25 MB).

## Goals
- Any lesson can carry a webtoon by adding data to its lesson JSON — no code per lesson.
- A student-facing page per lesson that reads well on a phone, with a shareable URL.
- Teachers can open it and copy the student link from the lesson overview.
- Fix the source art: correct the wrong panel, shrink size, remove the "Gemini Notebook" mark.

## Non-goals
- No student accounts, progress tracking, or quizzes on the webtoon page.
- Not shown inside the lesson player or presentation mode.
- No re-cutting into vertical panel-by-panel layout (approach C, rejected).
- No QR code generation in this change (link copy only).

## Anti-goals
- The webtoon must not teach something false: every panel must agree with the lesson's science.
- The page must not pull students into teacher screens (no teacher controls, no step navigation).
- Must not make the static build heavy: total webtoon payload per lesson ≲ 2 MB, images lazy-loaded.

## Approaches (owner picked A)
- **A. Dedicated webtoon page per lesson (chosen).** Pages as web images, vertical scroll, tap to zoom;
  shareable hash URL; data-driven via lesson JSON. Balanced mobile UX and reuse.
- B. Host a compressed PDF and link it. Fastest, but phones open a PDF viewer, pinch per page, detached from the app.
- C. Re-cut panels into a vertical strip. Best phone reading, but manual panel cutting per webtoon.

## Design

### Content contract (Leader change — Change Request recorded in `docs/change-requests.md`)
Add optional field to `Lesson` (`src/contracts/content/lesson.ts`) and `docs/content-schema.md`:

```ts
webtoon?: {
  title: GTextInput;            // e.g. "세 번째 톱니바퀴의 비밀"
  pages: MediaRef[];            // min 1, every item kind "image"; alt = full Korean dialogue of the page
  credit?: string;              // shown under the strip, e.g. "그림: AI 도구로 제작"
}
```
Validation: `pages.min(1)`, each `kind === 'image'` (existing MediaRef rule already requires `alt`).

### Assets
- `public/assets/content/making/gear-spinner-01/webtoon/p1.webp … p5.webp`.
- Conversion: `pdftoppm` → PNG at full res → edit → `cwebp`, width 1600 px, quality ~80 (target ≤ 400 KB/page).
- Edits on the PNG before encoding:
  - Remove the "Gemini Notebook" mark (bottom-right, every page) by filling with surrounding background.
  - Page 5, bottom-right panel: arrows over 2번 and 4번 must point counter-clockwise (opposite of 1번/3번),
    matching the bubble "2번과 4번은 반대 방향이네." Fix by image editing (mirroring/redrawing the arrow strokes).
    We cannot generate new illustration; if the edit looks off, owner regenerates that one panel and we re-encode.
- Source PDF is not committed (25 MB); add it to `.gitignore`.
- Editing scripts live in `scripts/webtoon/` (reproducible: PDF in → webp out), image tooling via
  locally available `pdftoppm`/`cwebp` plus a small Python script (Pillow installed in a venv, not a project dep).

### Route and page
- Route: `labs/:labId/lessons/:lessonSlug/webtoon` → `WebtoonPage` in new `src/features/webtoon/`.
  Must be declared so it wins over `:stepId` (no step may have id `webtoon`; add a loader check).
- Layout: minimal header (lesson title + webtoon title, no teacher nav), pages stacked full width
  (max ~1100 px on desktop), `loading="lazy"` after page 1, credit line at bottom.
- Tap/click a page → full-screen dialog showing the image at natural width with scroll/pinch to read small text;
  close by button/Esc.
- Lesson without webtoon → friendly "웹툰이 없어요" state (StateMessage).
- All UI strings in `src/ui/strings/ko.ts`.

### Teacher entry point
- `LessonOverviewPage`: when `lesson.webtoon` exists, show a card "복습 웹툰" with
  "웹툰 보기" (link) and "학생용 링크 복사" (copies absolute URL `origin + pathname + #/labs/.../webtoon`, toast on success).

### Data
- Add `webtoon` to `content/labs/making/gear-spinner-01.json` with 5 pages, alt = transcribed dialogue per page.

## Tests / Definition of Done
- Contract: schema accepts valid webtoon, rejects empty pages / non-image page.
- Content: gear-spinner-01 validates; every webtoon `src` file exists under `public/`.
- Page: renders pages + alt, empty state, dialog opens/closes (Vitest + RTL).
- Overview: card shown only when webtoon exists; copy builds the right URL.
- E2E: open webtoon URL at a phone viewport (390×844), first page visible, no horizontal page scroll.
- Owner visually checks the fixed page-5 panel and watermark removal.
- `pnpm verify` passes.

## Team split (tmux teammates)
1. **image** — `scripts/webtoon/`, `public/assets/content/making/gear-spinner-01/webtoon/`, `.gitignore`.
2. **app** — contract + docs (Leader-approved CR), route, `src/features/webtoon/`, overview card, strings, lesson JSON.
3. **qa** — tests listed above, then `pnpm verify`; reports failures back, does not edit app code.

## Left to the builder
Exact visual styling (follow `docs/ui-design-guide.md`), dialog zoom mechanics, webp quality tuning within budget.
