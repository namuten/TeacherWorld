# QA Report — stage6-recheck
Verdict: FAIL
Scope: Independent verification of all 6 fixes reported for `docs/qa/stage6-review.md` (1 major, 5 minor), extended Playwright tests in `tests/e2e/stage6-qa.spec.ts` (production `dist/` smoke + `dist-e2e/` parity, WebKit `hasTouch` pinch-on-part + tap-select + 1-finger drag, and cross-browser mouse part drag), full static/unit/coverage/content/build/size checks, 2× full 3-browser Playwright regression (`pnpm test:e2e:all`), and throttled LCP spot check on `dist-e2e/`. Updated screenshots saved under `docs/qa/stage6-screenshots/`. No deploy, push, tag, or non-test network calls performed.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — initial and after `stage6-qa.spec.ts` edits) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — 0 errors, 0 warnings — initial and after `stage6-qa.spec.ts` edits) |
| `pnpm validate:content` | PASS (`content: 16 files, 2 labs, 11 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (47 test files, 416 tests passed in 8.05s) |
| `pnpm test:coverage` | PASS (47 test files, 416 tests passed in 13.47s; overall Statements 85.04%, Branches 76.69%, Functions 82.62%, Lines 87.05%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97% lines — all ≥ 90%) |
| `pnpm build` | PASS (`vite build`, 3111 modules in 870ms; `dist/` generated) |
| `pnpm check:size` | PASS (**234.0 KB** initial JS gzip vs 600 KB budget; largest lazy chunks excluded: `vendor-three` 182.0 KB, `vendor-r3f` 85.0 KB, `Workspace` 36.3 KB, `SpecimenWorkspace` 6.5 KB, `WorkspaceScene` 2.5 KB) |
| `vercel.json` JSON & header pattern verification (Node) | PASS (valid JSON; `buildCommand` starts with `pnpm typecheck`; `/assets/([^/]+)` matches top-level Vite hashed files only; `/assets/content/(.*)` and `/assets/models/(.*)` match nested media with `public, max-age=0, must-revalidate`) |
| `pnpm test:e2e:all` (Run 1 of 2) | **FAIL** (**369 passed**, 2 skipped, **4 failed** in 6.5m across Chromium, WebKit, Firefox — all 4 failures are the same new `Interaction.tsx` part-drag `TypeError` regression; all 369 other tests passed) |
| `pnpm test:e2e:all` (Run 2 of 2) | **FAIL** (**369 passed**, 2 skipped, **4 failed** in 6.5m across Chromium, WebKit, Firefox — identical 4 `Interaction.tsx` part-drag failures; 0 flakes in the 369 passing tests) |
| Chromium CDP throttled LCP on `dist-e2e/` (150 ms RTT, 1.6 Mbps down / 750 kbps up, 4× CPU, cache disabled, gzip, median of 3 cold loads) | PASS (`#/` median **1908 ms** [runs: 2840, 1904, 1908 ms]; `#/labs/making/lessons/gear-car-01/intro?band=g5-6` median **1944 ms** [runs: 2288, 1944, 1944 ms]; both ≤ 2500 ms with 0 console/page errors) |

## Verification of stage6-review findings
| Previous finding | Status | Evidence |
|---|---|---|
| **#1 [major] Draft leak in `dist/` (Leader)** | **FIXED** | `publishedOnly(index)` (`src/content-loader/queries.ts:40-46`) drops unpublished labs and unpublished lessons / lessons of unpublished labs; `loadBundledContent()` (`src/content-loader/bundled.ts:17-18`) applies it unless `DEV` or `VITE_INCLUDE_DRAFTS === 'true'`; unit-tested in `src/content-loader/content-loader.test.ts:134-152`. `docs/deployment.md:22-23` documents that unpublished JSON stays in the JS bundle (hidden, not secret). E2E (`tests/e2e/stage6-qa.spec.ts:363-485`) passed in all 3 browsers: on `dist/`, direct overview and player URLs for `making/gear-car-01` and `insect/insect-body-01` all show `"레슨을 찾을 수 없어요."`, a seeded `tw:prefs:v1` resume entry for `making/gear-car-01` does not appear on `#/`, `#/dev/workspace` and unknown routes show `"페이지를 찾을 수 없어요."`, with 0 console/page errors; `dist-e2e/` continues serving all draft labs, lessons, player, and the seeded resume card. Screenshots: `docs/qa/stage6-screenshots/prod-home-seeded-resume-hidden.png`, `prod-draft-overview-not-found.png`, `prod-draft-player-not-found.png`. |
| **#2 [minor] Package version bump in runbook (Leader)** | **FIXED** | `docs/deployment.md:74-77` §6 now instructs bumping `"version"` in `package.json` before updating `CHANGELOG.md` and tagging, noting that `Settings → 정보` (`src/features/settings/SettingsPage.tsx:2,140`) renders it. |
| **#3 [minor] Over-broad `/assets/(.*)` immutable caching (Leader)** | **FIXED** | `vercel.json:8-35` sets `public, max-age=0, must-revalidate` on `/assets/content/(.*)` and `/assets/models/(.*)`, and scopes `public, max-age=31536000, immutable` to `/assets/([^/]+)` (single top-level segment). Verified valid JSON and path matching: `/assets/index--PBNjK4j.js`, `/assets/index-Y8Is1zhZ.css`, and `/assets/PretendardVariable.subset.0-BHUkWNFR.woff2` match only `/assets/([^/]+)` (`immutable`); `/assets/content/x.webp`, `/assets/content/making/stable-tower-01/photo.webp`, `/assets/models/beam-7.glb`, and `/assets/models/sub/gear.glb` match only `/assets/content/(.*)` or `/assets/models/(.*)` (`must-revalidate`, disjoint from `/assets/([^/]+)`). Documented in `docs/deployment.md:45-49`. |
| **#4 [minor] `vercel.json` `buildCommand` omitted typecheck (Leader)** | **FIXED** | `vercel.json:5` is now `"buildCommand": "pnpm typecheck && pnpm validate:content && pnpm build && pnpm check:size"`, matching `docs/deployment.md:37`. |
| **#5 [minor] Teacher guide UI label mismatches (A03)** | **FIXED** | Audited `docs/teacher-guide.ko.md` against `src/ui/strings/ko.ts` and `src/features/presentation/shortcuts.ts`: line 10 now quotes `"수업 시작"` (`overview.start`) and `"발표 모드로 시작"` (`overview.startPresent`), lines 41 & 54 say `"발표 모드 켜기/끄기"` (matches `togglePresent`), line 42 aligns `Esc` with `"닫기 / 나가기 (발표 모드 끝내기)"` (`help.exit`, `player.exitPresent`), line 43 aligns `?` with `"단축키 보기"` (`help.help`), line 63 aligns long-press unlock with `"2초 길게 누르기"` (`settings.unlock.longPress`), and line 99 quotes `"실제와 화면의 차이"` (`player.realVsSim`). |
| **#6 [minor] Touch pinch starting on a part mesh (A01)** | **PARTIAL / REGRESSED (see Blocker #1)** | Pinch-on-part itself works in WebKit (`hasTouch: true`): starting finger 1 on the `bottom` beam mesh (even after nudging > 6 px into drag preview) and landing finger 2 cancels the drag without mutating engine state (`되돌리기` stays disabled, `part-toolbar` stays closed) and zooms the camera (> 25% increase in non-bg pixel coverage; `docs/qa/stage6-screenshots/webkit-pinch-on-part.png`). After `KeyC` reset, single-finger tap-select on the original coordinates still selects the beam and opens `part-toolbar`. **However**, the refactor in `src/scene/Interaction.tsx` broke committing every placed-part drag (both 1-finger touch drag and mouse drag across all 3 browsers — see Blocker #1 below). |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Full Playwright regression on Chromium, WebKit, Firefox | **unmet** | `pnpm test:e2e:all` failed identically in both runs (`369 passed, 2 skipped, 4 failed`, 6.5m each) due to the new `Interaction.tsx` part-drag regression across Chromium, WebKit, and Firefox. All 369 non-drag tests (including all new production-smoke and `dist-e2e` parity tests) passed with 0 flakes. |
| Manual check on Chrome/Edge (Windows), Safari (iPad), Chrome (Android tablet) | **not verifiable** | Owner-only real-device checks documented in `docs/deployment.md` §7. |
| Performance budget: initial JS ≤ 600 KB gz (excluding lazy 3D chunk) | **met** | `pnpm check:size` on `dist/`: **234.0 KB** gz total vs 600 KB budget; Three/R3F/Workspace chunks remain lazy. |
| Performance budget: LCP ≤ 2.5 s on school-grade network profile | **met** | Throttled Chromium CDP spot check on `dist-e2e/` (150 ms RTT, 1.6 Mbps / 750 kbps, 4× CPU, cache disabled, gzip, median of 3): `#/` **1908 ms**, player intro **1944 ms** (both ≤ 2500 ms, 0 errors). |
| Production-build smoke (`dist/` excludes drafts, no `#/dev/workspace`, 404, 0 console errors) | **met** | Automated in `tests/e2e/stage6-qa.spec.ts:363-485` and passed in Chromium, WebKit, and Firefox across both full runs (0 console errors, 0 page errors). |
| Static deployment config (`vercel.json`) & deployment runbook (`docs/deployment.md`) | **met** (config & runbook) / **not verifiable** (actual deploy) | `vercel.json` valid JSON with `pnpm typecheck` in `buildCommand` and scoped `/assets/([^/]+)` vs `/assets/content/(.*)` / `/assets/models/(.*)` cache headers; `docs/deployment.md` §1–§9 accurate including `package.json` version bump and `publishedOnly` hidden-not-secret note. Actual Vercel deploy is owner-only. |
| Release tagged `v1.0.0`, CHANGELOG & teacher guide accurate | **met** (docs/CHANGELOG) / **not verifiable** (git tag) | `docs/teacher-guide.ko.md` labels verified against `src/ui/strings/ko.ts` and `shortcuts.ts`. Git tag `v1.0.0` is owner-only. |

## Findings (most severe first)

### [blocker] Dragging any placed part crashes in `commitDrag()` (`c.drag` cleared to `null` before reading `c.drag!.pose`)
- Where: `src/scene/Interaction.tsx:146-158`, `src/scene/Interaction.tsx:206-210`
- Evidence:
  - In `onUp` (`src/scene/Interaction.tsx:206-210`):
    ```ts
    const d = c.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    c.drag = null;
    setOrbitSuspended(false);
    if (d.moved) commitDrag();
    ```
  - `commitDrag` (`src/scene/Interaction.tsx:146-151`) immediately dereferences `c.drag!`:
    ```ts
    const commitDrag = () => {
      const d = c.drag!;
      const status = sceneStore.getState().preview?.status;
      sceneStore.setState({ preview: null, dragging: false });
      if (status === 'blocked' || !d.pose) emit({ type: 'invalidAction', reason: 'collision' });
    ```
  - Because `c.drag` was set to `null` on line 208 before `commitDrag()` runs on line 210, releasing any placed-part drag (touch or mouse) throws an uncaught `TypeError` on line 151 (`!d.pose`), clears the preview, dispatches nothing to the engine, and snaps the part back to its pre-drag position.
  - Reproduced deterministically in both `pnpm test:e2e:all` runs (`tests/e2e/stage6-qa.spec.ts:195,335`) across all 3 browsers:
    - Chromium (mouse drag): `TypeError: Cannot read properties of null (reading 'pose')`
    - WebKit (1-finger touch drag & mouse drag): `TypeError: null is not an object (evaluating 'e.pose')`
    - Firefox (mouse drag): `TypeError: can't access property "pose", e is null`
  - `src/scene/Interaction.test.tsx` tests drag cancellation by a second finger and tap-select, but has no test that commits a 1-pointer placed-part drag (so `pnpm test` missed it).
- Expected vs actual: Releasing a 1-finger touch drag or mouse drag on a placed part must pass the captured drag record `d` into `commitDrag(d)` (and clear `c.snap = null`), dispatching `movePart` (enabling Undo) with 0 page errors. Currently every placed-part drag throws an uncaught `TypeError` and silently reverts the move.
- Suggested owner: A01 (pass `d` into `commitDrag(d)`, clear `c.snap = null`, and add a unit test in `src/scene/Interaction.test.tsx` covering a committed 1-pointer placed-part drag)

## Not verified
- **Manual real-device checks (`docs/deployment.md` §7):** Windows laptop (Chrome, Edge), iPad (Safari), Android tablet (Chrome).
- **Actual Vercel deployment:** Creating the Vercel project, Preview deployment (`VITE_INCLUDE_DRAFTS=true`), and Production deployment (owner-only).
- **Release tag `v1.0.0`:** Signed tag and push to `origin` (owner-only).
- **Human readability checks H1–H4 (`docs/qa/readability-checklist.md`):** Real 65" classroom display at 6 m, 3D parts at 6 m, classroom projector washout, and physical wireless presenter remote clicker.
- **Stage 2 FPS gate on reference hardware:** ≥ 50 fps with 60 parts on an integrated-GPU laptop and ≥ 30 fps on a reference tablet (only software GL available in headless Playwright).
- **Pending owner/teacher content verifications:** Official NCIC 2022 개정 교육과정 `standardCode` confirmation, physical kit-measured 🧪 values and 1 U scale (kit Q1/Q2), and optional lesson photos.
