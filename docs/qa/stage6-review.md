# QA Report — stage6-review
Verdict: FAIL
Scope: Stage 6 QA & Deployment readiness against `docs/development-roadmap.md` (Stage 6) and `docs/stage6-brief.md` — full checks (`typecheck`, `lint`, `test`, `test:coverage`, `validate:content`, `build`, `check:size`), 2× 3-browser Playwright regression (`chromium`, `webkit`, `firefox`) after scoping `stage4-presentation.spec.ts:881`, new A01-12 context-loss & WebKit touch e2e tests (`tests/e2e/stage6-qa.spec.ts`), Esc/fullscreen and A02 UI checks, initial-JS budget & throttled LCP measurement (`dist/` and `dist-e2e/`), production-build smoke (`dist/`), `vercel.json` + `docs/deployment.md` review, and `CHANGELOG.md` + `docs/teacher-guide.ko.md` + `docs/making-lab-curriculum.md` §13 review. Screenshots saved under `docs/qa/stage6-screenshots/`. No external deploy, push, tag, or non-test network calls performed.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — initial and after e2e spec updates) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — 0 errors, 0 warnings — initial and after e2e spec updates) |
| `pnpm validate:content` | PASS (`content: 16 files, 2 labs, 11 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm validate:content src/content-loader/fixtures/invalid/content` | PASS (expected failure: exit 1 — `2 error(s), 1 warning(s)`) |
| `pnpm test` | PASS (47 test files, 413 tests passed in 11.72s) |
| `pnpm test:coverage` | PASS (47 test files, 413 tests passed in 15.14s; overall Statements 84.57%, Branches 76.15%, Functions 82.52%, Lines 86.52%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97% lines — all ≥ 90% gate) |
| `pnpm build` | PASS (`vite build`, 3111 modules in 1.32s; `dist/` generated) |
| `pnpm check:size` | PASS (**234.0 KB** initial JS gzip vs 600 KB budget; largest lazy chunks excluded: `vendor-three` 182.0 KB, `vendor-r3f` 85.0 KB, `Workspace` 36.1 KB, `SpecimenWorkspace` 6.5 KB, `WorkspaceScene` 2.5 KB) |
| `pnpm check:size <650KB-scratch-dist>` | PASS (expected failure: exit 1 — `check-bundle-size: FAIL — initial JS 650.2 KB > 600 KB`) |
| `pnpm exec playwright test tests/e2e/stage6-qa.spec.ts` | PASS (13 passed, 2 skipped [WebKit-only touch test skipped on chromium/firefox], 0 failed in 18.5s) |
| `pnpm test:e2e:all` (Run 1 of 2) | PASS (**364 passed**, 2 skipped, 0 failed in 6.7m across Chromium, WebKit, Firefox) |
| `pnpm test:e2e:all` (Run 2 of 2) | PASS (**364 passed**, 2 skipped, 0 failed in 6.5m across Chromium, WebKit, Firefox) |
| Chromium CDP throttled LCP (`dist/` & `dist-e2e/`, 150 ms RTT, 1.6 Mbps down / 750 kbps up, 4× CPU, cache disabled, median of 3 cold loads) | PASS (all medians **1972–2216 ms** ≤ 2500 ms; 0 console/page errors — see table below) |
| Production-build smoke (`dist/` served via `vite preview --outDir dist --port 4181`) | **FAIL (Finding #1)** — `#/`, `#/labs/making`, `#/dev/workspace`, `#/definitely-not-a-route` pass with 0 console/page errors, **but** direct URLs `#/labs/making/lessons/gear-car-01` and `#/labs/making/lessons/gear-car-01/intro?band=g5-6` render and play `status: "draft"` content in production |
| Running-app shortcut spot checks (`dist-e2e/` served on port 4182) | PASS (`?` help table has 24 rows matching `shortcuts.ts` and `docs/teacher-guide.ko.md` §2; `\`, `.`, `Shift+T`, `Home`, `End`, `V`, `Shift+V` verified live with 0 errors) |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Full Playwright regression on Chromium, WebKit, Firefox | **met** | After scoping `tests/e2e/stage4-presentation.spec.ts:881` (`chromium` → `/low @\d+/`, `webkit`/`firefox` → `/(high\|low) @\d+/`; `?quality=high` and `?quality=low` enforced in all 3 browsers) and adding `tests/e2e/stage6-qa.spec.ts`, `pnpm test:e2e:all` passed **2 consecutive full runs** with **364 passed, 2 skipped, 0 failed** (6.7m and 6.5m). |
| Manual check on Chrome/Edge (Windows), Safari (iPad), Chrome (Android tablet) | **not verifiable** | Owner-only real-device checks documented in `docs/deployment.md` §7. |
| A01-12 WebGL2 requirement & context loss/restore in all 3 browsers | **met** | Code & unit tests: `src/scene/webgl.ts:6-12` requires `getContext('webgl2')`; `src/scene/context-loss.ts:2-47` calls `preventDefault()`, emits lost/restored, calls `invalidate()` on restore, and gives up (`webglUnavailable`) after `5000` ms (`src/scene/context-loss.test.ts` passes). E2E (`tests/e2e/stage6-qa.spec.ts`): `WEBGL_lose_context.loseContext()` shows `"3D 화면이 잠시 멈췄어요. 다시 그리는 중이에요…"` (and `specimen-context-lost` on insect observe), and `restoreContext()` restores a non-blank canvas (> 0.5% non-bg pixels without any resize nudge) with 0 page errors in Chromium, WebKit, and Firefox. Visual: `docs/qa/stage6-screenshots/context-lost-assemble.png`, `context-lost-specimen.png`. |
| A01-12 Touch on WebKit (`hasTouch: true`) | **met** | E2E (`tests/e2e/stage6-qa.spec.ts` on WebKit `1180×820`, `hasTouch: true`): tapping the pre-placed `bottom` beam on `stable-tower-01/build-02` opens `part-toolbar`; two-finger pinch-out on open canvas moves the camera closer (> 25% increase in assembly pixel coverage) with 0 page errors. (See minor Finding #6 for pinch starting on a part mesh.) |
| A02 Esc & fullscreen behaviour | **met** | Code & unit tests: `src/features/lesson-player/PlayerPage.tsx:118-142` requests fullscreen only after an in-app navigation with active user gesture (`locationKey !== 'default'`), and treats fullscreen exit as Esc (`closeTop()` first; leaves presentation only when nothing is open); verified by `src/app/presentation.test.tsx:145-210`. E2E (`tests/e2e/stage6-qa.spec.ts`): clicking `"발표 모드로 시작"` on overview and pressing `F` both enter presentation (`data-present="true"`), and `Esc` closes stacked overlays top-down (`blank` → `spotlight` → `timer`, and `help`) before exiting presentation in all 3 browsers. |
| A02 UI hardening (SimControls at 1366×768 & 150%, callouts, reduced motion, 404/error page) | **met** | `SimControls` fits cleanly within 1366×768 at 150% font scale (`tests/e2e/stage6-qa.spec.ts`, `docs/qa/stage6-screenshots/sim-controls-1366x768-150pct.png`). Reduced motion applies `transition: none !important` (`src/styles/index.css:172-185`, verified via `getComputedStyle().transitionProperty === 'none'` in all 3 browsers). Callouts (`src/features/lesson-player/hotspots.ts:198-269`, `SpecimenHost.tsx:292,314`) use `transform` positioning, hysteresis (`prev`), and hard own-dot + crossing/over-dot penalties; visual re-inspection of `docs/qa/stage5-screenshots/{ant-present-150-all-revealed-top,ant-present-150-focus-head,spider-present-150-all-revealed-side-right,spider-present-150-focus-pedipalps}.png` confirms the Stage 5 carry-over minor is resolved (0 crossings, 0 leaders over another dot). Friendly 404 and route error pages verified via `src/app/not-found.test.tsx` and production smoke (`docs/qa/stage6-screenshots/prod-404.png`). |
| Performance budget: initial JS ≤ 600 KB gz (excluding lazy 3D chunk) | **met** | `pnpm check:size` on `dist/` reports **234.0 KB gz** (`vendor-react` 97.9 KB, `index` 87.4 KB, `vendor-zod` 26.1 KB, `engine` 12.2 KB, `PageHeader` 9.9 KB, `rolldown-runtime` 0.4 KB). `dist/index.html` script/modulepreload tags contain zero `three`/`r3f`/`Workspace`/`SpecimenWorkspace` chunks (all lazy: `vendor-three` 182.0 KB, `vendor-r3f` 85.0 KB, `Workspace` 36.1 KB, `SpecimenWorkspace` 6.5 KB). Home (`LabPickerPage`) and player (`LessonPlayerPage`) are in the entry graph (`src/features/index.ts:9,12`). |
| Performance budget: LCP ≤ 2.5 s on school-grade network profile | **met** | Chromium CDP throttling (150 ms RTT, 1.6 Mbps down, 750 kbps up, 4× CPU, cache disabled), median of 3 cold loads: `dist/` **1972–2188 ms**; `dist-e2e/` **2000–2216 ms** (every single run across both builds ≤ 2308 ms < 2500 ms). |
| Production-build smoke (`dist/` excludes drafts, no `#/dev/workspace`, 404, 0 console errors) | **unmet** | `#/` shows all 4 labs as `"곧 만나요"` (`prod-home.png`), `#/labs/making` shows `"곧 만나요 / 실험실을 찾을 수 없어요."` (`prod-lab-making.png`), `#/dev/workspace` and `#/definitely-not-a-route` render the 404 page `"페이지를 찾을 수 없어요."` (`prod-dev-workspace.png`, `prod-404.png`), and there are 0 console/page errors. **However**, direct URLs to draft lessons (`#/labs/making/lessons/gear-car-01` and `#/labs/making/lessons/gear-car-01/intro?band=g5-6`) still render and play draft content in `dist/` (see **major Finding #1**). |
| Static deployment config (`vercel.json`) & deployment runbook (`docs/deployment.md`) | **met** (config & runbook) / **not verifiable** (actual deploy) | `vercel.json` is valid JSON, sets immutable 1-year caching on `/assets/(.*)` and `no-cache` on `/(index.html)?`, sets security headers (`nosniff`, `Referrer-Policy`, `Permissions-Policy`), and uses `buildCommand: "pnpm validate:content && pnpm build && pnpm check:size"` (empirically verified to fail on content errors and size-budget breaches). `docs/deployment.md` covers environments, Preview-only `VITE_INCLUDE_DRAFTS=true`, rollback, self-hosting, tagging, and the §7 owner manual-check sheet. Minor gaps noted in Findings #2–#4. Actual Vercel deploy is owner-only (not verified). |
| Release tagged `v1.0.0`, CHANGELOG & content docs accurate | **met** (docs/CHANGELOG) / **not verifiable** (git tag) | `CHANGELOG.md` claims verified against code: 21 parts (`content/catalogs/making-parts.json` v`0.3.0`, 21 Korean entries in `making-parts.ko.json`), 19 concepts (`content/concepts.json`), 10 Making lessons (`cam-toy-01`, `crank-winch-01`, `gear-car-01`, `gear-spinner-01`, `pulley-crane-01`, `rolling-car-01`, `rubber-car-01`, `seesaw-01`, `stable-tower-01`, `strong-bridge-01`), 1 Insect lesson (`insect/insect-body-01`, bands `g1-2`, `g3-4`). `docs/making-lab-curriculum.md` §13 lists all 11 lessons accurately (4 recommended `published`, 7 `review`). All 24 shortcut rows in `docs/teacher-guide.ko.md` §2 match `src/features/presentation/shortcuts.ts` and the live `?` dialog (minor UI label discrepancies noted in Finding #5). Git tag `v1.0.0` is owner-only (not verified). |

### Throttled LCP Measurements (Chromium CDP: 150 ms RTT, 1.6 Mbps down, 750 kbps up, 4× CPU, cache disabled)
| Build | Route | Run 1 (ms) | Run 2 (ms) | Run 3 (ms) | Median (ms) | Budget (≤ 2500 ms) |
|---|---|---:|---:|---:|---:|---|
| Production (`dist/`) | `#/` | 1980 | 1972 | 1972 | **1972** | PASS |
| Production (`dist/`) | `#/labs/making` | 2148 | 2136 | 2132 | **2136** | PASS |
| Production (`dist/`) | `#/labs/making/lessons/gear-car-01` | 2300 | 2188 | 2184 | **2188** | PASS (note: leaked draft overview, Finding #1) |
| Production (`dist/`) | `#/labs/making/lessons/gear-car-01/intro?band=g5-6` | 2308 | 2012 | 2032 | **2032** | PASS (note: leaked draft player, Finding #1) |
| Drafts (`dist-e2e/`) | `#/` | 2004 | 2000 | 1992 | **2000** | PASS |
| Drafts (`dist-e2e/`) | `#/labs/making` | 2220 | 2216 | 2204 | **2216** | PASS |
| Drafts (`dist-e2e/`) | `#/labs/making/lessons/gear-car-01` | 2212 | 2208 | 2196 | **2208** | PASS |
| Drafts (`dist-e2e/`) | `#/labs/making/lessons/gear-car-01/intro?band=g5-6` | 2036 | 2036 | 2044 | **2036** | PASS |

## Findings (most severe first)

### [major] Production build (`dist/`) serves unpublished `draft`/`review` lessons via direct URL and home resume banner
- Where: `src/content-loader/queries.ts:35-37`, `src/features/lesson-overview/LessonOverviewPage.tsx:23-26`, `src/features/lesson-player/PlayerPage.tsx:45-48`, `src/features/lab-picker/LabPickerPage.tsx:17,32` (and `src/content-loader/bundled.ts:13`)
- Evidence:
  - Serving the production build (`pnpm build && pnpm exec vite preview --outDir dist --port 4181 --strictPort`, `VITE_INCLUDE_DRAFTS` unset), all 11 lessons and both labs are `"status": "draft"`.
  - While `#/` (`docs/qa/stage6-screenshots/prod-home.png`) and `#/labs/making` (`docs/qa/stage6-screenshots/prod-lab-making.png`) hide draft labs and lessons, navigating directly to `#/labs/making/lessons/gear-car-01` renders the full draft overview (`"톱니바퀴 자동차"`, `docs/qa/stage6-screenshots/prod-draft-leak-overview.png`) and `#/labs/making/lessons/gear-car-01/intro?band=g5-6` renders and plays the full draft lesson (`"도입 페달 한 바퀴의 비밀 자전거 페달을 한 바퀴 돌리면..."`, `docs/qa/stage6-screenshots/prod-draft-leak-player.png`).
  - `getLesson(index, id)` (`queries.ts:35-37`) returns `index.lessons.get(id)` unconditionally without checking `status === 'published'`. Neither `LessonOverviewPage`, `PlayerPage`, nor `LabPickerPage` (for `resumeLesson` from `localStorage`) guards on `INCLUDE_DRAFTS || lesson.status === 'published'` (or lab published status).
- Expected vs actual: Per `docs/deployment.md` §1 ("Production | `published` lessons only; no dev routes") and `docs/stage6-brief.md` ("The production build excludes `draft` and `review` content"), unpublished lessons should not be accessible in Production (showing `"레슨을 찾을 수 없어요."` on direct URLs and omitted from the home resume card). Once the owner publishes the 4 recommended lessons (`docs/making-lab-curriculum.md` §13) and keeps 7 in `review`, all 7 unreviewed lessons would remain playable on the Production URL by direct link or saved position.
- Suggested owner: A02 (or Leader if gated inside `content-loader` `getLesson` / `loadBundledContent`)

### [minor] Deployment runbook §6 omits bumping `package.json` `"version"` (`0.1.0` → `1.0.0`) before tagging `v1.0.0`
- Where: `docs/deployment.md:65-71`, `package.json:4`, `src/features/settings/SettingsPage.tsx:2,140`
- Evidence: `package.json:4` is `"version": "0.1.0"`, and `SettingsPage.tsx:2,140` renders `t('settings.version', { v: version })` (`"버전 0.1.0"`). `docs/deployment.md` §6 reminds the owner to update `CHANGELOG.md` before `git tag -s v1.0.0`, but omits bumping `package.json`.
- Expected vs actual: Following §6 verbatim would deploy `v1.0.0` displaying `"버전 0.1.0"` in Settings → 정보. Add a step to bump `package.json` `"version"` to `"1.0.0"` before tagging.
- Suggested owner: Leader

### [minor] `vercel.json` immutable `/assets/(.*)` cache header will over-cache future unhashed static media in `public/assets/**`
- Where: `vercel.json:9-12` (cf. `docs/agent-responsibilities.md:24,34`, `docs/making-lab-curriculum.md:546`)
- Evidence: `vercel.json:10` sets `Cache-Control: public, max-age=31536000, immutable` on `/assets/(.*)`. Today `public/` is empty so every file under `dist/assets/` is Vite content-hashed (safe for v1.0.0). However, planned lesson photos (`public/assets/content/**`) and GLB models (`public/assets/models/**`) will land under `dist/assets/` without content hashes and would be cached immutably for 1 year.
- Expected vs actual: Safe today; document the caveat in `docs/deployment.md` §3 or exclude `/assets/content/*` and `/assets/models/*` from `immutable` before adding unhashed assets under `public/assets/`.
- Suggested owner: Leader

### [minor] `vercel.json` `buildCommand` omits `pnpm typecheck` (and no CI workflow exists)
- Where: `vercel.json:5`
- Evidence: `"buildCommand": "pnpm validate:content && pnpm build && pnpm check:size"`. `vite build` does not run `tsc --noEmit`, and there is no `.github/workflows/` CI configuration. Content validation and bundle-size gates are enforced, so only typecheck is skipped if a commit is pushed without running `pnpm verify` locally.
- Expected vs actual: Consider prepending `pnpm typecheck &&` to `buildCommand` (or adding CI) so type errors cannot ship to Preview/Production.
- Suggested owner: Leader

### [minor] Minor quoted UI label mismatches in `docs/teacher-guide.ko.md`
- Where: `docs/teacher-guide.ko.md:10,41,99` (cf. `src/ui/strings/ko.ts:51,117`, `src/features/lesson-player/use-player-controls.ts:170-178,278-280`)
- Evidence:
  - Line 10 instructs `"**시작**을 누릅니다."` on the lesson overview screen, where the button is labelled `"수업 시작"` (`ko.ts:51`, `'overview.start'`).
  - Line 99 refers to each experiment's `"화면과 실제"` section, whereas the UI heading is `"실제와 화면의 차이"` (`ko.ts:117`, `'player.realVsSim'`).
  - Line 41 labels `F, F5, Shift+F5` as `"발표 모드 켜기"`, whereas `use-player-controls.ts:170-178,278-280` toggles presentation mode on and off.
- Expected vs actual: Align quoted Korean labels in `docs/teacher-guide.ko.md` with `src/ui/strings/ko.ts` so teachers see identical button/heading text on screen.
- Suggested owner: A03

### [minor] Two-finger pinch zoom starting on a part mesh is intercepted by single-pointer drag
- Where: `src/scene/Interaction.tsx:216-245`
- Evidence: In WebKit touch testing (`hasTouch: true`) on `stable-tower-01/build-02`, starting a two-finger pinch when finger 1 landed on the `bottom` beam hit `Interaction.tsx:244` (`setCameraEnabled(false)`), blocking `CameraControls` `TOUCH_DOLLY_TRUCK` (pixel coverage stayed unchanged at `8.32%`). Starting the pinch on open canvas (`y = 0.22 * height`) worked reliably (> 25% coverage increase; passes `tests/e2e/stage6-qa.spec.ts`).
- Expected vs actual: On crowded tablet builds, canceling an active part drag and re-enabling camera controls when a second touch pointer lands would let two-finger pinch zoom work anywhere on the canvas.
- Suggested owner: A01

## Not verified
- **Manual real-device checks (`docs/deployment.md` §7):** Windows laptop (Chrome, Edge), iPad (Safari), Android tablet (Chrome).
- **Actual Vercel deployment:** Creating the Vercel project, Preview deployment (`VITE_INCLUDE_DRAFTS=true`), and Production deployment (owner-only).
- **Release tag `v1.0.0`:** Signed tag and push to `origin` (owner-only).
- **Human readability checks H1–H4 (`docs/qa/readability-checklist.md`):** Real 65" classroom display at 6 m, 3D parts at 6 m, classroom projector washout, and physical wireless presenter remote clicker.
- **Stage 2 FPS gate on reference hardware:** ≥ 50 fps with 60 parts on an integrated-GPU laptop and ≥ 30 fps on a reference tablet (only software GL available in headless Playwright).
- **Pending owner/teacher content verifications:** Official NCIC 2022 개정 교육과정 `standardCode` confirmation, physical kit-measured 🧪 values and 1 U scale (kit Q1/Q2), and optional lesson photos.
