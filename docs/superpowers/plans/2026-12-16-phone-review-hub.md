# Phone Review Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Below 768px, replace the 「큰 화면에서 사용해 주세요」 notice with a student review hub that lists published lessons with webtoons and opens their existing webtoon pages.

**Architecture:** A pure function builds hub sections from the content index and the current path (focus lab/lesson first). A `PhoneReviewHub` component (features/webtoon, A02) renders them. `AppShell` mounts either the hub or `<Outlet />` using a `matchMedia` hook, so phones never mount teacher screens or 3D. `WebtoonPage` gains a link back to `#/`.

**Tech Stack:** React 19, react-router (hash, `createMemoryRouter` in tests), Tailwind 4, Vitest + Testing Library (jsdom), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-phone-review-hub-design.md`

## Global Constraints
- Phone breakpoint: `(max-width: 767.98px)` (Tailwind `max-md`); ≥ 768px behaviour unchanged.
- Hub never links to overview, player or settings; only `/labs/<lab>/lessons/<slug>/webtoon`.
- Drafts follow `INCLUDE_DRAFTS` (`src/features/shared/content.ts`).
- Student-facing copy in Korean, in `src/ui/strings/ko.ts` under `hub.*`; remove `small.title` / `small.body`.
- Touch targets ≥ 48px.
- Cross-layer imports only via `index.ts` barrels; `src/app` imports from `@/features` only.
- Agents do not `git commit`; each "Commit" step = propose the message to the owner.
- Done = `pnpm verify` green (typecheck, lint, test, build).

## Review Focus
1. **No `matchMedia` (jsdom, very old browsers)** → treat as not-phone (render outlet), never crash. Test in Task 2.
2. **Phone opens a player deep link** (`/labs/making/lessons/seesaw-01/3`) → hub with seesaw focused, no player/WebGL mounted. Test in Task 2.
3. **Path names a lesson without a webtoon or an unknown lab/lesson** (`/labs/making/lessons/cam-toy-01`, `/labs/nope`) → normal hub, no focus card, no error. Test in Task 1.
4. **Lab with zero webtoon lessons** → section omitted (no empty heading). Test in Task 1.
5. **Window resized across 767/768** → switches between hub and outlet on the `change` event. Test in Task 2.

---

### Task 1: Hub data (pure)

**Files:**
- Create: `src/features/webtoon/review-hub.ts`
- Test: `src/features/webtoon/review-hub.test.ts`

**Interfaces:**
- Consumes: `ContentIndex`, `LessonSummary`, `listLessons`, `getLesson` from `@/content-loader`; `LAB_CARDS` from `../shared/labs`.
- Produces:
  ```ts
  export interface HubLesson { id: string; labId: string; slug: string; title: string; gradeBands: readonly GradeBand[]; href: string } // href = `/labs/${labId}/lessons/${slug}/webtoon`
  export interface HubSection { labId: string; titleKey: StringKey; lessons: HubLesson[] }
  export interface ReviewHub { focus: HubLesson | null; sections: HubSection[] }
  export function parseHubFocus(pathname: string): { labId?: string; slug?: string }
  export function buildReviewHub(index: ContentIndex, opts: { includeDrafts: boolean; pathname: string }): ReviewHub
  ```
  Title = `resolveText(title, gradeBands[0] ?? 'g3-4')`.

- [ ] **Step 1: Write failing tests** in `review-hub.test.ts` using `loadBundledContent().index`:
  - `parseHubFocus('/labs/plant/lessons/bean-life-01/2')` → `{ labId: 'plant', slug: 'bean-life-01' }`; `'/labs/plant'` → `{ labId: 'plant' }`; `'/'` and `'/settings'` → `{}`.
  - `buildReviewHub(index, { includeDrafts: false, pathname: '/' })`: every lesson has a webtoon and `status === 'published'`; all 7 ids `making/gear-spinner-01, making/seesaw-01, making/stable-tower-01, making/lever-lift-01, animal/fish-bird-01, plant/bean-life-01, insect/insect-body-01` present; section order follows `LAB_CARDS` (`making, plant, animal, insect`); `focus === null`; no section has `lessons.length === 0`; every `href` ends with `/webtoon`.
  - `pathname: '/labs/insect'` → `sections[0].labId === 'insect'`, `focus === null`.
  - `pathname: '/labs/plant/lessons/bean-life-01'` → `focus.id === 'plant/bean-life-01'`, `sections[0].labId === 'plant'`.
  - `pathname: '/labs/making/lessons/cam-toy-01'` (draft, no webtoon) and `'/labs/nope/lessons/x'` → `focus === null`, no throw; for `nope` sections in default order.
- [ ] **Step 2:** Run `pnpm vitest run src/features/webtoon/review-hub.test.ts` — expect FAIL (module missing).
- [ ] **Step 3:** Implement `review-hub.ts`. Labs with `status !== 'published'` are skipped unless `includeDrafts`. Focus lab section moves to the front (stable order otherwise). Focus lesson is also kept in its section.
- [ ] **Step 4:** Re-run — expect PASS.
- [ ] **Step 5:** Propose commit: `feat(webtoon): build phone review hub sections from content`

### Task 2: Hub UI, AppShell switch, webtoon back link

**Files:**
- Create: `src/features/shared/use-is-phone.ts`, `src/features/webtoon/PhoneReviewHub.tsx`
- Modify: `src/features/index.ts` (export `PhoneReviewHub`, `useIsPhone`), `src/app/AppShell.tsx`, `src/features/webtoon/WebtoonPage.tsx`, `src/ui/strings/ko.ts` (add `hub.*`, `webtoon.moreLessons`; remove `small.*`)
- Test: `src/app/phone-hub.test.tsx` (new); update `src/app/app.test.tsx:51-56` (drop the `큰 화면` assertion)

**Interfaces:**
- Consumes: `buildReviewHub`, `ReviewHub` (Task 1); `INCLUDE_DRAFTS`, `useContent`.
- Produces: `export function useIsPhone(): boolean` — `useSyncExternalStore` over `matchMedia('(max-width: 767.98px)')`; returns `false` when `window.matchMedia` is not a function. `export function PhoneReviewHub(): JSX.Element` — reads `useLocation().pathname`.
- Strings (exact): `'hub.title': '복습하기'`, `'hub.tagline': '수업에서 배운 내용을 웹툰으로 다시 봐요'`, `'hub.focus': '오늘 배운 수업'`, `'hub.open': '웹툰 보기'`, `'hub.empty': '아직 볼 수 있는 웹툰이 없어요'`, `'webtoon.moreLessons': '다른 수업 복습하기'`.

- [ ] **Step 1: Write failing tests** in `phone-hub.test.tsx` with a helper `stubMatchMedia(matches: boolean)` returning a controllable fake (`matches`, `addEventListener('change')`, `removeEventListener`) and `renderAt` as in `app.test.tsx`:
  - phone, `/` → heading level 1 `복습하기`; some link has `href` `/labs/making/lessons/gear-spinner-01/webtoon`; no link to `/settings`; `SciencePlay Lab` home heading absent.
  - phone, `/labs/making/lessons/seesaw-01/3` → `오늘 배운 수업` region contains a link with href `/labs/making/lessons/seesaw-01/webtoon`; `queryByTestId('player')` is null.
  - not-phone, `/` → home heading `SciencePlay Lab` present, `복습하기` absent.
  - no `matchMedia` (delete it), `/` → home renders, no throw.
  - fake fires `change` to `matches: true` → hub appears (wrap in `act`).
  - phone or not, `/labs/plant/lessons/bean-life-01/webtoon` → link `다른 수업 복습하기` with `href` `/`.
- [ ] **Step 2:** Run `pnpm vitest run src/app/phone-hub.test.tsx` — expect FAIL.
- [ ] **Step 3:** Implement `useIsPhone`, `PhoneReviewHub` (header, optional focus card, sections with lab title via `t(titleKey)`, rows as `Link` ≥ 48px tall with title, grade `Badge`s via `t(\`band.${gb}\`)`, and `hub.open` text; empty state with `StateMessage`), mobile-first layout matching `WebtoonPage` (`min-h-dvh bg-surface-muted`, `px-4`).
- [ ] **Step 4:** In `AppShell`, replace the notice + CSS hiding with `isPhone ? <PhoneReviewHub /> : <Suspense…><Outlet /></Suspense>`; keep `LiveRegion`/`ToastViewport`. Remove `small.*` strings. In `WebtoonPage` header add a `Link to="/"` (`buttonClasses('secondary')`) labelled `webtoon.moreLessons`. Update the `app.test.tsx` webtoon test.
- [ ] **Step 5:** Run `pnpm vitest run src/app` — expect PASS.
- [ ] **Step 6:** Propose commit: `feat(app): show review hub instead of big-screen notice on phones`

### Task 3: E2E, docs, full verify

**Files:**
- Create: `tests/e2e/phone-hub.spec.ts`
- Modify: `docs/ui-design-guide.md` (§3.6 last line), `docs/teacher-guide.ko.md` (§1.1: 학생은 휴대폰으로 기본 주소를 열면 복습 목록), `src/app/routes.tsx` comments (AppShell shows the hub below md)

- [ ] **Step 1:** Write `phone-hub.spec.ts` with `test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })`:
  - `./#/` shows heading `복습하기`, 7 `웹툰 보기` links, no horizontal scroll (`scrollWidth <= 390`), and no `canvas` element.
  - `./#/labs/plant/lessons/bean-life-01` → `오늘 배운 수업` card links to bean webtoon; tap → URL ends `/webtoon`, page heading visible; tap `다른 수업 복습하기` → back on hub.
  - Each hub row's bounding box height ≥ 48.
- [ ] **Step 2:** Run `pnpm test:e2e tests/e2e/phone-hub.spec.ts` — expect PASS on chromium, webkit, firefox (stop any `vite preview` on 4173 first).
- [ ] **Step 3:** Run full `pnpm test:e2e`; existing ≥ 768px specs unchanged. Then `git checkout -- docs/qa/` to restore rewritten screenshots.
- [ ] **Step 4:** Update the three docs above.
- [ ] **Step 5:** Run `pnpm verify` — expect all green.
- [ ] **Step 6:** Propose commit: `docs(webtoon): document phone review hub` (or squash with Task 2 into one PR: `feat(webtoon): phone review hub for home review`).
