# QA Report — stage2-recheck
Verdict: FAIL
Scope: Independent re-verification of all Stage 2 QA findings from `docs/qa/stage2-review.md` (2 blockers, 5 majors, 3 minors), production `dist/` audit, new unit-test review, retaken screenshot review across 3 viewports, and Stage 1 + Stage 2 regression pass against `docs/development-roadmap.md` (Stage 2) and `docs/stage2-brief.md`.

Summary: **All 10 earlier findings (2 blockers, 5 majors, 3 minors) are fixed and verified.** However, visual inspection of `stable-tower-01/build-04` uncovered **1 new major defect**: `compileLessonAssembly` / `compileAssembly` delta-only goals cause `stable-tower-01/build-04` and `gear-car-01/build-03` to report `satisfied: true` (`100%` — `"완성했어요! 잘했어요."`) at `step.start` before the student places a single part. Per the verdict rules ("PASS only if ... no new blocker or major has appeared"), verdict is **FAIL**.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (0 errors) |
| `pnpm lint` | PASS (0 errors, 0 warnings; also verified clean after updating `tests/e2e/`) |
| `pnpm test` | PASS (23 test files, 165 tests passed; Node emits `THREE_CJS_DEPRECATED` warning from `@react-three/test-renderer` / `three` setup) |
| `pnpm test:coverage` | PASS (23 test files, 165 tests passed; ≥ 90% engine line threshold met). Exact `src/engine` lines:<br>`src/engine`: 97.6% Stmts / 93.61% Branch / 100% Funcs / **99.25% Lines** (`create-engine.ts` 100%, `math.ts` 95.74%, `snap.ts` 100%, `validate.ts` 99.12%)<br>`src/engine/assembly`: 95.67% Stmts / 92.24% Branch / 98.38% Funcs / **99.64% Lines** (`derived.ts` 100%, `reducer.ts` 100%, `topology.ts` 97.95%)<br>`src/engine/sim`: 97.61% Stmts / 88.84% Branch / 97.11% Funcs / **99.39% Lines** (`kinematics.ts` 100%, `scenarios.ts` 99.07%, `shell.ts` 100%) |
| `pnpm exec vitest run --reporter=verbose src/content-loader/golden-replay.test.ts` | PASS (13/13 passed, 0 skipped: replay, visible-trial setup coverage, and simulation-vs-expected observations across all 4 lesson × band pairs, plus setup check) |
| `pnpm validate:content` | PASS (`6 files, 1 labs, 2 lessons, 1 catalogs — 0 error(s), 10 warning(s)`; all 10 warnings refer to future Stage 3+ lessons) |
| `pnpm build` | PASS (built in 804ms, 0 chunk-size warnings) |
| `ls -la dist/assets/*Workspace*` & `rg -n --glob '*.js' "WorkspaceDemo\|dev/workspace" dist/` | PASS (only `dist/assets/Workspace-CyCCVPMz.js` + `.map` exist — **no `WorkspaceDemo*` chunks**; **0 matches** for `WorkspaceDemo` or `dev/workspace` in `dist/**/*.js`) |
| `pnpm test:e2e` | **FAIL** (40 passed, **1 failed** out of 41 tests). All Stage 1 regression specs (23/23), all earlier Stage 2 recheck specs (5/5 + touch + perf), and all 12 viewport screenshot & record-table layout specs pass. The single failure is the new test `tests/e2e/stage2-engine.spec.ts:49` exposing the new major bug below. |

### SwiftShader FPS readouts (not reference hardware)
Recorded from `#/dev/workspace?perf=60` in headless Chromium (SwiftShader software WebGL — **not** evidence for the hardware FPS gate; no pass/fail assigned):
- `stage2-screenshots.spec.ts` (`1920x1080/dev-perf.png`): `parts 60 · 6 fps` (SwiftShader, not reference hardware)
- `stage2-screenshots.spec.ts` (`1366x768/dev-perf.png`): `parts 60 · 8 fps` (SwiftShader, not reference hardware)
- `stage2-screenshots.spec.ts` (`1180x820/dev-perf.png`): `parts 60 · 13 fps` (SwiftShader, not reference hardware)
- `stage2-engine.spec.ts` (1280×720): passed regex `/parts (5\d|6\d) · \d+ fps/` (SwiftShader, not reference hardware)

## Re-verification of earlier Stage 2 findings
| Earlier finding (`stage2-review.md`) | Status | Evidence |
|---|---|---|
| **[blocker] Trial A loads Trial B** | **Fixed** | `src/content-loader/compile-lesson.ts:111-115` emits a trial entry with `setup: start` for every visible trial lacking `setupGoal`. `src/features/lesson-player/lesson-runtime.ts:41` and `workspace-view.ts:25` fall back to `p.start` / `plan.start`. `golden-replay.test.ts:49-87` passes 13/13 (verifying trial setup coverage and simulated expected observations). E2E (`tests/e2e/stage2-engine.spec.ts:130-198`) confirms `gear-car-01` starts on Trial A (`24T→24T` → `1` / `opposite`), B (`5` / `opposite`), C (`0.2` / `opposite`), D (`1` / `same`), and `stable-tower-01` Trial A gives `"changes"` while B & C give `"stays"`. Screenshots `docs/qa/stage2-screenshots/*/experiment-sim.png` show 24T→24T on Trial A. |
| **[blocker] Student lock (`L`)** | **Fixed** | `src/features/lesson-player/WorkspaceHost.tsx:43-51,137` passes `interaction="locked"`, calls `engine.setInteractionLock(locked)` and `api?.cancelPlacement()`, and hides tray & toolbar. `PlayerPage.tsx:94,268` disables scene keys and `"조립 시연"`. `experiment.tsx:36-175` disables all sim controls and record-table inputs/selects/buttons. E2E (`tests/e2e/stage2-engine.spec.ts:227-315`) verifies `data-interaction="locked"`, hidden tray/toolbar, disabled `"조립 시연"`, `]` and `Delete` ignored (verified via post-unlock selection & undo count), all sim & record controls disabled, and full restoration after unlock. |
| **[major] Assembly sinking below floor** | **Fixed** | `src/scene/Workspace.tsx:73-95` runs `liftRoot()` on mount, on `rootGroupRef` attach, and on every assembly change; `src/scene/Interaction.tsx:139` clears `dragging: false` before committing drag. All 12 retaken screenshots (`docs/qa/stage2-screenshots/{1920x1080,1366x768,1180x820}/*.png`) show wheels, gears, cranks, and frames resting cleanly on top of the floor with zero clipping. |
| **[major] `stable-tower-01` camera** | **Fixed** | `content/labs/making/stable-tower-01.json:161,244,308,372,453,596,716` sets `"camera": "front"` on `build-01..04` and Trial B (matching Trial C) and adds the teacher note (`"화면은 틀을 세워 앞에서 본 모습으로 보여 줍니다"`). Retaken `docs/qa/stage2-screenshots/*/assemble.png` read clearly as a closed 4-bar rectangle at all 3 viewports (see also Minor #2 below regarding `setupGoal.camera` on `exp-push`). |
| **[major] Tray tap commits under tray** | **Fixed** | `src/features/lesson-player/assembly-tools.tsx:51-55` stops propagation and prevents default on tap `pointerup`. `src/scene/Interaction.tsx:42,175-183,210-212,244` commits tap-to-place only on the release of a subsequent press that started on the canvas (`c.placeDown === e.pointerId && e.target === el`). Verified by `src/scene/Interaction.test.tsx:41-75` and touch E2E (`tests/e2e/stage2-engine.spec.ts:340-405`, `1180×820`, `hasTouch: true`). |
| **[major] Sim `"처음으로"` stuck in `"멈춤"`** | **Fixed** | `src/engine/sim/shell.ts:92-96` returns status to `'idle'`, releases `simulationLock`, and emits `'status'` on `reset()`; `src/features/lesson-player/use-step-simulation.ts:94-99` invokes `sim.stop()` + `sim.reset()`. Verified by `src/engine/sim.test.ts:139-151` and E2E (`tests/e2e/stage2-engine.spec.ts:200-225`: Run → Pause → 처음으로 shows `"준비"` and allows re-running). |
| **[major] Record table collapsed / clipped** | **Fixed** | `src/features/lesson-player/experiment.tsx:114-170` renders stacked per-trial cards. E2E assertions (`tests/e2e/stage2-screenshots.spec.ts:62-84`) pass at `1920×1080`, `1366×768`, and `1180×820`: zero controls clipped outside `side-panel`, and every trial label has horizontal aspect ratio `width / height >= 2`. Confirmed visually in `docs/qa/stage2-screenshots/*/experiment-record.png`. |
| **[minor] Engine unit-test assertion gaps** | **Fixed** | `src/engine/history-cr.test.ts:20-130` adds real assertions for all 10 remaining mutating commands' undo/redo (`movePart`, `rotatePart`, `connect`, `placeAndConnect`, `disconnect`, `detachPart`, `removePart`, `setColor`, `setLocked`, `clear`), the `15.71 U` (`2π·2.5`) vehicle distance per full crank turn, CR-1 negative cases (non-`through` female back-face rejection + `through` ignored on male ports), and CR-5 `orient` 0–3 unit direction vectors. `src/content-loader/golden-replay.test.ts:62-87` replays every trial's simulation against authored `expected` values. |
| **[minor] Dead `WorkspaceDemo*` chunks in `dist/`** | **Fixed** | `src/features/index.ts:15-16` and `src/scene/index.ts:11` (`/* @__PURE__ */`) drop dev demo chunks in prod. Verified 0 `WorkspaceDemo*` chunks and 0 JS matches in `dist/`. |
| **[minor] Perf harness fog fade-out** | **Fixed** | `src/scene/perf-assembly.ts:15,29` arranges cars in a compact grid and `src/scene/WorkspaceScene.tsx:28` extends fog to `70..180 U`. All 5 cars (60 parts) are crisp and legible in `docs/qa/stage2-screenshots/*/dev-perf.png`. |

## Acceptance criteria
| Criterion (Stage 2, `docs/development-roadmap.md`) | Status | Evidence |
|---|---|---|
| `src/engine` runs in Node (Vitest, no WebGL) with ≥ 90% line coverage on assembly, snap, command and sim modules. | **met** | `pnpm test:coverage`: `src/engine` 99.25%, `src/engine/assembly` 99.64%, `src/engine/sim` 99.39% lines; `history-cr.test.ts` closes all earlier unit-test assertion gaps. |
| Part catalog (≥ 8 Making parts) loads from `content/catalogs/`; parts render (procedural or GLB). | **met** | 13 parts validated by `pnpm validate:content`; assemblies rest cleanly on the floor in all 12 retaken screenshots. |
| Drag from tray, move on work plane, rotate 90°, snap to compatible port with preview, detach — with mouse **and** touch. | **met** | `Interaction.test.tsx`, `stage2-engine.spec.ts` touch suite (swipe no-scroll, tray tap enters tap-to-place without dropping, second canvas tap commits, toolbar ≥ 44×44 px), and student lock (`L`) all pass. |
| Undo/redo for every mutating command; serialize → deserialize round-trips identically. | **met** | `assembly.test.ts`, `create-engine.test.ts`, `history-cr.test.ts:20-51` cover every mutating command individually; E2E verifies buttons, `Ctrl+Z`/`Ctrl+Shift+Z`, and step-boundary isolation. |
| Step-goal validator reports satisfied/unsatisfied for the exemplar lesson's assembly steps. | **unmet** | **New major finding #1:** `stable-tower-01/build-04` (both bands) and `gear-car-01/build-03` (both bands) evaluate to `satisfied: true` (`7/7` and `3/3`, `"완성했어요! 잘했어요."`) at `step.start` before any part is added. Fails `tests/e2e/stage2-engine.spec.ts:49`. |
| Kinematic simulation: gear train ratio/direction and wheel/axle rotation correct vs. hand-computed fixtures; `frame-rigidity` scenario distinguishes braced vs. unbraced frames. | **met** | `sim.test.ts`, `history-cr.test.ts:53-65` (15.71 U fixture), `golden-replay.test.ts:62-87`, and E2E (`gear-car-01` A/B/C/D + `stable-tower-01` A/B/C + Run→Pause→처음으로) all pass. |
| `compileAssembly` + content golden test: every exemplar step replays and satisfies its goals. | **met** (with caveat in Finding #1) | `golden-replay.test.ts` passes 13/13 (0 skipped) for post-step replay and simulation observations, but does not yet assert that steps with non-empty `addParts`/`connections` start unsatisfied. |
| ≥ 50 fps with 60 parts on the reference laptop (integrated GPU) and ≥ 30 fps on a reference tablet. | **not verifiable** | Headless Chromium runs SwiftShader (`6–13 fps` across viewports — not reference hardware). |

## Findings (most severe first)

### [major] Assemble steps `stable-tower-01/build-04` and `gear-car-01/build-03` falsely report `satisfied: true` (`"완성했어요! 잘했어요."`) at `step.start` before any part is added
- Where: `src/content-loader/compile-assembly.ts:29-53`, `src/content-loader/compile-lesson.ts:88-105`, `src/engine/validate.ts:167-201`, `src/content-loader/golden-replay.test.ts:39-46`
- Evidence:
  - Direct Node/tsx check running `createAssemblyEngine({ catalog, initial: s.start }).validate(s.goals)` on every assemble step of both exemplar lessons:
    - `making/stable-tower-01 @ g1-2` and `g3-4`, `build-04` ("네모 완성하기"): `satisfied: true, progress: 100%, 7/7` at `step.start` (only `bottom`, `left`, `right`, `pin-bl`, `pin-br` exist; `top`, `pin-tl`, `pin-tr` are absent).
    - `making/gear-car-01 @ g3-4` and `g5-6`, `build-03` ("앞바퀴 축"): `satisfied: true, progress: 100%, 3/3` at `step.start` (only `rear-axle` exists; `front-axle` is absent).
  - Root cause: `compileAssembly` emits goals only for the current step's delta (`hasPart` for `goal.addParts` without cumulative part counts or prior-step bindings, plus `connected` with `useSymmetry: true`). Because `validateGoals` searches for any injective `bind → instanceId` assignment over the existing assembly:
    - On `stable-tower-01/build-04` start, `top → bottom`, `pin-tl → pin-br`, `pin-tr → pin-bl`, `left → right`, `right → left` satisfies all 7 delta goals via `beam-7` (`hole-1 ↔ hole-7`) and `beam-9` (`hole-1 ↔ hole-9`) port symmetry.
    - On `gear-car-01/build-03` start, `front-axle → rear-axle` satisfies all 3 delta goals via `beam-11` (`hole-1 ↔ hole-11`) port symmetry.
  - Visual evidence: `docs/qa/runs/20261208-180213-stage2-recheck/diag-b4-before.png` shows `stable-tower-01/build-04` immediately upon page load — an open 3-bar U-shape with `"완성했어요! 잘했어요. 7/7"` already displayed and the completion toast shown before any student action. (This also caused the initial `stage2-screenshots.spec.ts` run to resolve `expect(goal-progress).toContainText('완성했어요! 잘했어요.')` at `t = 0` mid-animation before `playSolution` finished.)
  - Failing E2E test: `tests/e2e/stage2-engine.spec.ts:49` (`assemble steps with parts to add start unsatisfied (stable-tower build-04, gear-car build-03)`) fails on line 61 (`Received string: "완성했어요! 잘했어요.7/7"`).
- Expected vs actual: Every assemble step whose `goal` adds parts or connections must evaluate to `satisfied: false` at `step.start` (and after `"처음부터"` reset), transitioning to `satisfied: true` only once the required new parts/connections are actually built. (`gear-car-01/build-07` has `addParts: []`, `connections: []` intentionally as a sticker check step, so `0/0` is expected there.) Actually, `stable-tower-01/build-04` and `gear-car-01/build-03` immediately show `"완성했어요! 잘했어요."` at step start with nothing added.
- Suggested owner: Leader (`compile-lesson.ts` / `compile-assembly.ts` should include cumulative goals or per-`partId` minimum counts for the step's end state, and `golden-replay.test.ts` should assert `!startReport.satisfied` for every assemble step with non-empty `addParts` or `connections`; coordinate with A01 if `validate.ts` needs changes).

### [minor] `toStepView()` ignores `trial.setupGoal.camera` on experiment steps
- Where: `src/features/lesson-player/workspace-view.ts:11,16`, `content/labs/making/stable-tower-01.json:596,716`
- Evidence:
  - `stable-tower-01.json` sets `"camera": "front"` on `exp-push` Trial B (`line 596`) and Trial C (`line 716`).
  - `workspace-view.ts:11,16` sets `const goal = step.kind === 'assemble' ? step.goal : undefined; cameraPreset: goal?.camera ?? 'overview';`, so `trial.setupGoal.camera` is never read and experiment steps always stay on `'overview'`.
  - Visually `'overview'` shows the `stable-tower-01/exp-push` rectangle clearly (`docs/qa/runs/20261208-180213-stage2-recheck/diag-exp-push-a.png`), so this does not impair legibility, but authored trial camera overrides are silently ignored.
- Expected vs actual: Either honor `trial.setupGoal.camera` in `toStepView` when switching trials, or document that experiment steps always use `'overview'` (or a step-level camera).
- Suggested owner: A02 (or Leader / A03 if content schema intent is `'overview'` only)

## Not verified
- Real-device FPS gate (`≥ 50 fps` on reference laptop integrated GPU, `≥ 30 fps` on reference tablet with 60 parts) — headless Chromium uses SwiftShader software WebGL (`6–13 fps`). Must be measured on reference hardware by the Leader.
- Physical touch hardware (iPad Safari, Android tablet Chrome) and real multi-browser compatibility (WebKit, Firefox — Stage 6 scope).
