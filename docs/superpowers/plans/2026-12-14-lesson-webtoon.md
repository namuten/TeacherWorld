# Lesson Webtoon Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Students open a per-lesson webtoon page at home (phone/PC) via a shareable link; first webtoon is `making/gear-spinner-01`.

**Architecture:** Optional `webtoon` field on `Lesson` (zod contract) points at web images under `public/assets/content/...`. A lazy route `labs/:labId/lessons/:lessonSlug/webtoon` renders a student-only `WebtoonPage`; the teacher overview gets a card with "웹툰 보기" and "학생용 링크 복사". Images are produced by a reproducible script from the source PDF.

**Tech Stack:** React 19, TypeScript 6 strict, zod, react-router (hash), Tailwind 4, Vitest + RTL, Playwright; image pipeline: `pdftoppm`, `cwebp`, Python 3 + Pillow (scratch venv, not a project dependency).

**Spec:** `docs/superpowers/specs/2026-12-14-lesson-webtoon-design.md`

## Global Constraints
- Agents never `git commit`/`git push`; each task ends by staging files (`git add`) and proposing a commit message `<type>(<scope>): <subject>`.
- Edit only files listed in your task. Code/identifiers/docs English; student-facing text Korean.
- Cross-layer imports only via each layer's `index.ts` (`@/contracts`, `@/content-loader`, `@/ui`).
- UI strings go in `src/ui/strings/ko.ts` and are read with `t(key)`.
- Webtoon payload per lesson ≤ 2 MB total, ≤ 400 KB per page; images `loading="lazy"` except page 1.
- Webtoon page has no teacher controls and no links into the player.
- Credit text shown under the strip: `그림: AI 도구로 제작`.
- Done = `pnpm typecheck && pnpm lint && pnpm test && pnpm validate:content && pnpm build` pass (Task 5 runs full `pnpm verify`).

## Review Focus
- Step id `webtoon` in some lesson would be shadowed by the new route → loader must reject a step id `webtoon` (test in Task 2).
- A webtoon `src` path that has no file in `public/` → must fail tests, not show a broken image silently (test in Task 2).
- Very narrow phone (360 px) → page images fit width, no horizontal scroll of the page (E2E in Task 5).
- Clipboard API unavailable (http, old browser) → copy shows an error toast, never throws (test in Task 4).
- Lesson with no webtoon opened at `/webtoon` → friendly empty state, not a crash or the player (test in Task 3).

---

### Task 1 (image teammate): Webtoon images from the PDF

**Files:**
- Create: `scripts/webtoon/build-webtoon.sh` (PDF → PNG → edit → webp; args: `<pdf> <outDir>`)
- Create: `scripts/webtoon/edit_pages.py` (watermark removal on every page; page-5 arrow fix)
- Create: `public/assets/content/making/gear-spinner-01/webtoon/p1.webp` … `p5.webp`
- Modify: `.gitignore` (add `/*.pdf`)

**Interfaces:**
- Produces: five files at `assets/content/making/gear-spinner-01/webtoon/p{1..5}.webp` (paths relative to `public/`), width 1600 px. (Dialogue transcription for alt text is done by the app teammate in Task 2.)

- [ ] **Step 1:** Render pages: `pdftoppm -png -r 72 <pdf> <tmp>/p` (PDF page size is 2688×1512 pt → 2688×1512 px). Confirm 5 PNGs at 2688×1512.
- [ ] **Step 2:** Create scratch venv with Pillow under the session scratchpad (`python3 -m venv …; pip install pillow`). Never add Pillow to `package.json`.
- [ ] **Step 3: Watermark.** In `edit_pages.py`, for each page cover the "Gemini Notebook" mark (bottom-right, roughly x ≥ 2380, y ≥ 1480 at 2688×1512) by filling with pixels sampled from the strip directly above/left of it (inpaint-by-copy, not a flat color box). Visually check all 5 corners at 100% crop.
- [ ] **Step 4: Page-5 arrow fix.** Bottom-right panel of page 5: the arrows above "2번" and "4번" currently point clockwise (→). Make them point counter-clockwise (←), like page 4's 2번/4번 arrows, keeping their blue color, and keep the "2번"/"4번" labels unmirrored. Approach: crop only the arrow stroke region, mirror horizontally, paste back with a mask so the label text and background are untouched. Also check the small red arrow marks on gears 2 and 4 in that panel; if they read as clockwise, leave the gear faces but remove those marks (fill from neighbouring gear face). Save before/after crops to the scratchpad for owner review.
- [ ] **Step 5:** Encode: `cwebp -q 80 -resize 1600 0 <png> -o p<N>.webp`. Lower `-q` toward 70 only if any page > 400 KB.
- [ ] **Step 6: Verify.** `ls -l public/assets/content/making/gear-spinner-01/webtoon/` shows 5 files, each ≤ 400 KB, sum ≤ 2 MB; `sips -g pixelWidth` shows 1600 for each.
- [ ] **Step 7:** `git add scripts/webtoon public/assets/content/making/gear-spinner-01/webtoon .gitignore`; report sizes + crop paths; propose `chore(webtoon): add gear-spinner webtoon images`.

### Task 2 (app teammate): Contract, loader rules, lesson data

**Files:**
- Modify: `src/contracts/content/lesson.ts` (add `LessonWebtoon`, `Lesson.webtoon`)
- Modify: `src/contracts/contracts.test.ts`
- Modify: `src/content-loader/load.ts` (rule: no step id `webtoon`)
- Create: `src/content-loader/webtoon-assets.test.ts`
- Modify: `content/labs/making/gear-spinner-01.json` (add `webtoon`)
- Modify: `docs/content-schema.md` (lesson section + example), `docs/change-requests.md` (CR entry)

**Interfaces:**
- Consumes: Task 1 file paths (the test in this task fails until Task 1 lands; that is expected if run in parallel).
- Produces: `export const LessonWebtoon = z.object({ title: GTextInput, pages: z.array(MediaRef).min(1), credit: z.string().optional() })` with refine "every page kind === 'image'"; `Lesson.webtoon: LessonWebtoon.optional()`; `export type LessonWebtoon = z.infer<typeof LessonWebtoon>`; all exported from `@/contracts`.

- [ ] **Step 1: Failing tests** in `contracts.test.ts`:
  - `accepts a lesson with a webtoon` — `{...minimalLesson, webtoon: { title: '세 번째 톱니바퀴의 비밀', pages: [{ id: 'p1', kind: 'image', src: 'assets/x/p1.webp', alt: { ko: '대사' } }] }}` parses.
  - `rejects a webtoon with no pages` — `pages: []` fails.
  - `rejects a non-image webtoon page` — a page with `kind: 'video'` (with alt) fails.
- [ ] **Step 2:** `pnpm vitest run src/contracts` → the three new tests FAIL.
- [ ] **Step 3:** Implement `LessonWebtoon` + `Lesson.webtoon` in `lesson.ts`.
- [ ] **Step 4:** `pnpm vitest run src/contracts` → PASS.
- [ ] **Step 5: Failing loader test** (in the existing content-loader test file pattern, `content-loader.test.ts`): `rejects step id "webtoon"` — a lesson whose step id is `webtoon` yields an error issue containing `reserved step id webtoon`.
- [ ] **Step 6:** In `load.ts` next to Rule 2, add `err('reserved step id webtoon', \`steps.${i}\`)` for any step with id `webtoon`. Run → PASS.
- [ ] **Step 7: Asset test** `webtoon-assets.test.ts`: for every bundled lesson with `webtoon`, each `pages[].src` exists under `public/` (`fs.existsSync(path.join('public', src))`), and `gear-spinner-01` has exactly 5 pages.
- [ ] **Step 8: Data.** Add to `gear-spinner-01.json`: `"webtoon": { "title": "세 번째 톱니바퀴의 비밀", "credit": "그림: AI 도구로 제작", "pages": [ p1..p5 ] }`, each page `{ "id": "webtoon-p<N>", "kind": "image", "src": "assets/content/making/gear-spinner-01/webtoon/p<N>.webp", "alt": { "ko": "<that page's dialogue and caption text, in reading order, separated by spaces>" } }`. Read the PDF (`세_번째_톱니바퀴는_왜_같은_쪽으로_돌까_.pdf`, repo root) to transcribe; omit the watermark; for page 5 write the corrected meaning (2번·4번 반시계).
- [ ] **Step 9: Docs.** `content-schema.md`: add `webtoon?` to the Lesson type block with a one-line comment and the reserved step id rule. `change-requests.md`: append `CR-<next> | from: A02 | contract: Lesson (src/contracts/content/lesson.ts) | change: add optional webtoon { title, pages: MediaRef[] (image only, min 1), credit? }; reserve step id "webtoon" | reason: student-facing review webtoon page per lesson | consumers: content-loader, features/webtoon, lesson-overview | breaking? n | decision: accepted by owner (2026-12-14)`.
- [ ] **Step 10:** `pnpm typecheck && pnpm vitest run src/contracts src/content-loader && pnpm validate:content` → PASS (asset test passes once Task 1 files exist).
- [ ] **Step 11:** Stage files; propose `feat(content): add lesson webtoon contract and gear-spinner data`.

### Task 3 (app teammate): Webtoon page and route

**Files:**
- Create: `src/features/webtoon/WebtoonPage.tsx`, `src/features/webtoon/WebtoonPage.test.tsx`
- Modify: `src/features/index.ts` (lazy export `WebtoonPage`)
- Modify: `src/app/routes.tsx` (route + header comment line)
- Modify: `src/features/shared/lesson-urls.ts` (add `webtoonPath`)
- Modify: `src/ui/strings/ko.ts` (keys below)

**Interfaces:**
- Consumes: `Lesson.webtoon` (Task 2), `getLesson`, `useContent`, `lessonIdFrom`, `Media`, `StateMessage`, `Dialog` from `@/ui`.
- Produces: `export function webtoonPath(labId: string, slug: string): string` → `/labs/${labId}/lessons/${slug}/webtoon`; route registered **before** the `:stepId` route; string keys `webtoon.empty` ("이 수업에는 웹툰이 없어요"), `webtoon.open` ("웹툰 보기"), `webtoon.copyLink` ("학생용 링크 복사"), `webtoon.copied` ("링크를 복사했어요"), `webtoon.copyFailed` ("링크를 복사하지 못했어요. 주소창의 주소를 직접 알려 주세요."), `webtoon.zoomHint` ("그림을 누르면 크게 볼 수 있어요"), `webtoon.close` ("닫기"), `webtoon.cardTitle` ("복습 웹툰"), `webtoon.pageLabel` ("{n}쪽").

- [ ] **Step 1: Failing tests** `WebtoonPage.test.tsx` (memory router at `/labs/making/lessons/gear-spinner-01/webtoon`, pattern as in `LessonOverviewPage.test.tsx`):
  - `shows the webtoon title and all 5 pages with their alt text` — heading text `세 번째 톱니바퀴의 비밀`; 5 `img` whose `alt` is non-empty; first has no `loading="lazy"`, the rest do.
  - `shows the credit line` — text `그림: AI 도구로 제작`.
  - `opens a page in a dialog and closes it` — click page 2 → `role="dialog"` contains an img with page 2's alt; click `닫기` → dialog gone.
  - `shows the empty state for a lesson without a webtoon` — `/labs/making/lessons/seesaw-01/webtoon` shows `이 수업에는 웹툰이 없어요`.
  - `has no link into the player` — no anchor whose href contains a step id of the lesson.
  - routes test (`src/app/app.test.tsx` style): `#/labs/making/lessons/gear-spinner-01/webtoon` renders WebtoonPage, not the player.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `WebtoonPage` (default export): minimal header with lesson title (small) + webtoon title (h1), zoom hint, pages stacked `w-full max-w-[1100px] mx-auto` with `Media` wrapped in a `button` (`aria-label` = `t('webtoon.pageLabel', {n})`), credit at bottom; dialog shows the image at natural width inside an `overflow-auto` full-screen container. Not-found lesson → existing overview not-found pattern; lesson without webtoon → `StateMessage`.
- [ ] **Step 4:** Register route `{ path: 'labs/:labId/lessons/:lessonSlug/webtoon', element: <WebtoonPage /> }` above `:stepId`; add `webtoonPath`.
- [ ] **Step 5:** Run tests → PASS; `pnpm typecheck && pnpm lint`.
- [ ] **Step 6:** Stage; propose `feat(webtoon): add student webtoon page`.

### Task 4 (app teammate): Overview card with link copy

**Files:**
- Modify: `src/features/lesson-overview/LessonOverviewPage.tsx`
- Create: `src/features/lesson-overview/webtoon-link.ts` (+ `webtoon-link.test.ts`)
- Modify: `src/features/lesson-overview/LessonOverviewPage.test.tsx`

**Interfaces:**
- Consumes: `webtoonPath`, string keys from Task 3, `toast` from `@/ui`.
- Produces: `export function studentWebtoonUrl(loc: Pick<Location, 'origin' | 'pathname'>, labId: string, slug: string): string` → `${origin}${pathname}#${webtoonPath(labId, slug)}`; `export async function copyStudentLink(url: string): Promise<boolean>` (false when `navigator.clipboard` missing or `writeText` rejects; never throws).

- [ ] **Step 1: Failing tests:**
  - `studentWebtoonUrl` with `{ origin: 'https://namuten.github.io', pathname: '/TeacherWorld/' }`, `making`, `gear-spinner-01` → `https://namuten.github.io/TeacherWorld/#/labs/making/lessons/gear-spinner-01/webtoon`.
  - `copyStudentLink` returns `false` when `navigator.clipboard` is undefined, and when `writeText` rejects; `true` when it resolves.
  - Overview: `gear-spinner-01` shows card `복습 웹툰` with link `웹툰 보기` (href ends `/webtoon`) and button `학생용 링크 복사`; `seesaw-01` shows no such card.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement helpers; add the card to the overview (only when `lesson.webtoon`), button calls `copyStudentLink(studentWebtoonUrl(window.location, labId, lessonSlug))` and toasts `webtoon.copied` or `webtoon.copyFailed`.
- [ ] **Step 4:** Run → PASS; `pnpm typecheck && pnpm lint`.
- [ ] **Step 5:** Stage; propose `feat(overview): add webtoon card with student link copy`.

### Task 5 (qa teammate): E2E and full verification

**Files:**
- Create: `tests/e2e/webtoon.spec.ts`

**Interfaces:**
- Consumes: route from Task 3, card from Task 4, images from Task 1.

- [ ] **Step 1: E2E tests** (use existing spec setup/baseURL pattern from `tests/e2e/stage6-qa.spec.ts`):
  - `webtoon page on a phone` — viewport 390×844 and 360×740, goto `#/labs/making/lessons/gear-spinner-01/webtoon`: page-1 image visible and `naturalWidth > 0`; `document.documentElement.scrollWidth <= window.innerWidth`.
  - `all webtoon images load` — scroll to bottom; every webtoon img has `naturalWidth > 0`.
  - `overview card opens the webtoon` — from the overview, click `웹툰 보기` → URL ends `/webtoon`.
  - `zoom dialog` — tap page 3 → dialog visible; press Escape → closed.
- [ ] **Step 2:** Run `pnpm test:e2e -- webtoon` → PASS (report failures to the owning teammate; do not edit app code).
- [ ] **Step 3:** Run `pnpm verify` → all PASS; paste the tail of the output.
- [ ] **Step 4:** Stage; propose `test(e2e): cover webtoon page on phone viewports`.

## Ordering
Task 1 ∥ Task 2 (asset test waits for Task 1) → Task 3 → Task 4 → Task 5. Team: image = Task 1; app = Tasks 2–4; qa = Task 5 (starts writing specs once Task 3's route exists).
