# QA Report — stage2-review
Verdict: FAIL
Scope: Stage 2 gate review (Reusable 3D Assembly Engine) against `docs/development-roadmap.md` (Stage 2), `docs/stage2-brief.md`, CR-1 / CR-5 / CR-6 (`docs/change-requests.md`), and `docs/architecture.md` (§4, §5 incl. Stage 2 amendment, §6).

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (0 errors) |
| `pnpm lint` | PASS (0 errors, 0 warnings; also verified clean after adding new e2e specs) |
| `pnpm test` | PASS (21 test files, 139 tests passed; note Node emits `THREE_CJS_DEPRECATED` warning from `@react-three/test-renderer` / `three` test setup) |
| `pnpm test:coverage` | PASS (threshold `src/engine/**/*.ts` lines ≥ 90% enforced in `vitest.config.ts:19`). Exact engine coverage lines: `src/engine` 97.23% Stmts / 92.7% Branch / 100% Funcs / **99% Lines**; `src/engine/assembly` 95.13% Stmts / 91.08% Branch / 98.38% Funcs / **99.64% Lines**; `src/engine/sim` 97.6% Stmts / 89.16% Branch / 97.11% Funcs / **99.39% Lines** |
| `pnpm exec vitest run --reporter=verbose src/content-loader/golden-replay.test.ts` | PASS (5/5 passed, 0 skipped: `making/gear-car-01 @ g3-4`, `making/gear-car-01 @ g5-6`, `making/stable-tower-01 @ g1-2`, `making/stable-tower-01 @ g3-4`, plus setup test) |
| `pnpm validate:content` | PASS (`6 files, 1 labs, 2 lessons, 1 catalogs — 0 error(s), 10 warning(s)`; all 10 warnings point to future Stage 3+ lessons as expected) |
| `pnpm build` | PASS (built in 708ms, **0 chunk-size warnings**; `vite.config.ts:21` sets `chunkSizeWarningLimit: 800` for lazy `vendor-three` 746.74 kB raw / 188.36 kB gz; initial JS gz ≈ 168 KB, well within §8 budget) |
| `rg -n --glob '*.js' "dev/workspace" dist/` | PASS (exit 1, 0 matches — dev route excluded from prod JS; see minor finding on dead `WorkspaceDemo*` chunks) |
| `pnpm test:e2e` | **FAIL** (36 passed, **3 failed** out of 39 tests across existing Stage 1 specs + new `tests/e2e/stage2-engine.spec.ts` and `tests/e2e/stage2-screenshots.spec.ts`; failures are 3 genuine product bugs below) |

### SwiftShader FPS readouts (not reference hardware)
Recorded from `#/dev/workspace?perf=60` in headless Chromium (SwiftShader software WebGL — **not** evidence for the hardware FPS gate):
- `stage2-engine.spec.ts` (1280×720): `parts 60 · 8 fps` (SwiftShader, not reference hardware)
- `stage2-screenshots.spec.ts` (`1920x1080/dev-perf.png`): `parts 60 · 5 fps` (SwiftShader, not reference hardware)
- `stage2-screenshots.spec.ts` (`1366x768/dev-perf.png`): `parts 60 · 8 fps` (SwiftShader, not reference hardware)
- `stage2-screenshots.spec.ts` (`1180x820/dev-perf.png`): `parts 60 · 20 fps` (SwiftShader, not reference hardware)

## Acceptance criteria
| Criterion (Stage 2, `docs/development-roadmap.md`) | Status | Evidence |
|---|---|---|
| `src/engine` runs in Node (Vitest, no WebGL) with ≥ 90% line coverage on assembly, snap, command and sim modules. | **met** (with minor test-gap finding) | `vitest.config.ts:11,19` runs in `node`; `pnpm test:coverage` reports `src/engine` 99%, `src/engine/assembly` 99.64%, `src/engine/sim` 99.39% lines. Layer audit (`rg` on `src/engine/`) confirms zero React, `three`, or DOM imports. See Finding #8 for missing assertion cases. |
| Part catalog (≥ 8 Making parts) loads from `content/catalogs/`; parts render (procedural or GLB). | **met** (with major rendering-lift finding) | `content/catalogs/making-parts.json` defines 13 parts (`beam-7/9/11`, `pin`, `pin-long`, `axle-8/10`, `gear-8t/24t/40t`, `wheel-m`, `crank`, `bushing`), all validated by `pnpm validate:content` and rendered procedurally in `src/scene/geometry.ts`. However, assemblies sink half-way below the floor on initial mount (Finding #3). |
| Drag from tray, move on work plane, rotate 90°, snap to compatible port with preview, detach — with mouse **and** touch. | **unmet** | Horizontal tray swipe does not scroll page and `part-toolbar` buttons are ≥ 44×44 px (`tests/e2e/stage2-engine.spec.ts` touch suite passes), and engine snap/detach pass unit tests. However, tapping a tray tile immediately drops the part under the tray on the same `pointerup` instead of entering tap-to-place mode (Finding #5), and student lock (`L`) fails to block assembly interaction (Finding #2). |
| Undo/redo for every mutating command; serialize → deserialize round-trips identically. | **met** (with minor test-gap finding) | `src/engine/create-engine.ts:122-141` uses snapshot history for all mutating commands and resets history on `loadAssembly` (`create-engine.test.ts:106-122`); `serialize → loadAssembly` round-trip verified (`assembly.test.ts:109-118`); E2E confirms button + `Ctrl+Z` / `Ctrl+Shift+Z` and step-boundary isolation (`stage2-engine.spec.ts:52`). Unit tests do not exercise undo/redo per individual command (Finding #8). |
| Step-goal validator reports satisfied/unsatisfied for the exemplar lesson's assembly steps. | **met** | `validate-snap.test.ts:15-88`, `golden-replay.test.ts` (all 4 lesson×band replays pass), and E2E `stage2-engine.spec.ts:7` confirms `goal-progress` transitions to `"완성했어요! 잘했어요."` after `playSolution` and resets to `0` on `"처음부터"`. |
| Kinematic simulation: gear train ratio/direction and wheel/axle rotation correct vs. hand-computed fixtures; `frame-rigidity` scenario distinguishes braced vs. unbraced frames. | **unmet** (integration blocker) | Engine unit tests (`sim.test.ts`) pass for gear-car ratios (`-1`, `-5`, `-0.2`, `+1`), directions, and `frame-rigidity` (`dof: 1 / changes` vs `dof: 0 / stays`); `lever-balance` and `pulley-lift` are expected `noDriver` stubs. **However, in the integrated player**, Trial A of BOTH `gear-car-01` and `stable-tower-01` loads Trial B's assembly (Finding #1), and sim Reset leaves status stuck in `paused` (Finding #6). Unit test also omits the `15.71 U/turn` fixture (Finding #8). |
| `compileAssembly` + content golden test: every exemplar step replays and satisfies its goals. | **met** | `golden-replay.test.ts` actually executed all 4 cases (not skipped; `engineIsStub()` returned `false`). `compile-lesson.ts:105-116` correctly snapshots `start` before the trial loop and dispatches `loadAssembly(start)` after each trial so trials branch from step start without mutating build lineage. |
| ≥ 50 fps with 60 parts on the reference laptop (integrated GPU) and ≥ 30 fps on a reference tablet. | **not verifiable** | Headless Chromium uses SwiftShader software rendering (`5–20 fps` across viewports — SwiftShader, not reference hardware). Must be measured by Leader on reference hardware. |

### Additional brief checks
- **Science & content JSON (`content/labs/making/*.json`):**
  - `gear-car-01.json`: All `axialOffset` values across `build-02` (`1, 3.5, 6`), `build-03` (`1, 6`), `build-04` (`0, 7`), `build-05` (`2, 4.5, 7`), and `build-06` (`0, 8`) place both gears coplanar at `z = -2.5` centered between `side-left` (`z = 0`) and `side-right` (`z = -5.0`), with wheels flush outside the beams and `crank-handle` clearing `wheel-rl` by `0.5 U`. Trial B (`40T/8T`), Trial C (`8T/40T`), and Trial D (`24T → 24T idler → 24T` at holes `7, 4, 1` with `drive-axle` as driver via `trialParams.d`) are physically sound and mesh on the 3 U pitch grid; `teacherNotes` appropriately instructs placing the car on a stand (`받침대`) so the 40T gear (radius `2.625 U` > wheel `2.5 U`) does not touch the table. `simOutput` mappings (`dv-wheel-turns` → `ratio` + `abs`; `dv-direction` → `ratio` + `signToSameOpposite`; `dv-effort` intentionally unmapped) produce exact expected values (`1/opposite`, `5/opposite`, `0.2/opposite`, `1/same`) once the right trial assembly is loaded.
  - `stable-tower-01.json`: `build-02`/`build-03` (`orient: 1`) and `build-04` build a valid 8×6 rectangle (`6-8-10` right triangle with `beam-11` brace); Trial B (`pin-bl` ↔ `pin-tr`) and Trial C (`steps[6].trials[2].setupGoal`, replacing `pin-tl`/`pin-br` with `pin-long` and connecting `brace-2` at `axialOffset: 2`) are physically valid and produce `frameShape: "stays"`, `dof: 0`. `dv-shape` (`simOutput: { key: "frameShape" }`) matches `"changes"` / `"stays"`. However, camera presets (`"top"`) clash with the upright XY frame orientation (Finding #4).
- **Layer rules (`docs/architecture.md` §2):**
  - `src/engine`: Imports only `@/contracts`, `zustand/vanilla`, and internal engine modules (plus `@content/catalogs/making-parts.json` in `test-fixtures.ts` for tests). Zero React, `three`, or DOM (`window`/`document`) usage.
  - `src/scene`: Imports `@/contracts`, `@/engine`, `three`, `@react-three/*`, `gsap`, `react`, `zustand` (plus catalog JSON in two test files). Zero imports from `content-loader` or `features`.
  - Production `dist/`: `dev/workspace` route string is absent from `dist/**/*.js` (`src/app/routes.tsx:26` gates it on `INCLUDE_DRAFTS`), though dead `WorkspaceDemoPage`/`WorkspaceDemo` chunks are still emitted (Finding #9).

## Findings (most severe first)

### [blocker] Experiment Trial A (no `setupGoal`) loads Trial B's assembly in both exemplar lessons
- Where: `src/features/lesson-player/lesson-runtime.ts:40-41`, `src/features/lesson-player/workspace-view.ts:24-27`, `src/content-loader/compile-lesson.ts:108-115`
- Evidence:
  - `compile-lesson.ts:110` skips trials without `setupGoal` (`if (!trial.setupGoal) continue;`), so `compiled.trials` contains `[b, c, d]` for `making/gear-car-01` and `[b]` / `[b, c]` for `making/stable-tower-01`.
  - `lesson-runtime.ts:40-41` defines `trialStart = (p, trialId) => (p.trials.find((x) => x.trialId === trialId) ?? p.trials[0])?.start ?? p.start` (same pattern in `workspace-view.ts:25`). When `trialId === 'a'`, `find()` misses and falls back to `p.trials[0]` (Trial B) instead of `p.start`.
  - Failing E2E test `tests/e2e/stage2-engine.spec.ts:108`: clicking `"시뮬레이션 값 넣기"` on `A: 24톱니 → 24톱니` populated `5` instead of `1`.
  - Direct runtime verification via `tsx`: `making/gear-car-01` trial `a` loaded `['crank-gear-40', 'wheel-gear-8']` (`dv-wheel-turns: 5`); `making/stable-tower-01` trial `a` (`"대각선 없음"`) loaded `['brace']` (`dv-shape: 'stays'`).
  - Screenshots `docs/qa/stage2-screenshots/*/experiment-sim.png` visually show the 40T gear (Trial B) while Trial A is selected.
- Expected vs actual: Selecting a trial with no `setupGoal` (Trial A) must load the step's `start` assembly (24T→24T ratio `1` for `gear-car-01`; unbraced frame `"changes"` for `stable-tower-01`). Actually loads Trial B, making Trial A completely unreachable in both exemplar lessons.
- Suggested owner: A02 (fix fallback to `p.start` when `trialId` is not in `p.trials`, and/or coordinate with Leader so `compileLessonAssembly` emits a `CompiledTrialAssembly` entry with `setup: start` for every trial regardless of `setupGoal`).

### [blocker] Student lock (`L`) does not block 3D assembly interaction or simulation controls
- Where: `src/features/lesson-player/WorkspaceHost.tsx:43,129-143`, `src/features/lesson-player/experiment.tsx:32-88,91-176`, `src/features/lesson-player/PlayerPage.tsx:87`
- Evidence:
  - `WorkspaceHost.tsx:43` hardcodes `const interaction: WorkspaceInteraction = step.kind === 'assemble' ? 'full' : 'view-only';` and never subscribes to `useSessionStore((s) => s.locked)`.
  - `rg -n "setInteractionLock" src/` confirms `engine.setInteractionLock(...)` is never called outside `src/engine/**`.
  - `PartsTray` (`WorkspaceHost.tsx:135`), `PartToolbar` (`WorkspaceHost.tsx:132`), `SimControls` (`experiment.tsx:43-86`), and `RecordTable` (`experiment.tsx:108-174`) remain enabled while `locked === true`.
  - Failing E2E test `tests/e2e/stage2-engine.spec.ts:178`: after pressing `KeyL` on `stable-tower-01/build-02`, `getByTestId('workspace')` kept `data-interaction="full"` instead of `"locked"`.
- Expected vs actual: Pressing `L` must switch `<Workspace>` to `interaction="locked"`, sync `engine.setInteractionLock(locked)`, disable/hide `PartsTray` and `PartToolbar`, and disable/block `SimControls` (and scene keyboard shortcuts). Currently all 3D assembly and simulation controls remain active while locked.
- Suggested owner: A02

### [major] Initial 3D assembly is sunk half-way below the work plane (`Y = 0`) on mount
- Where: `src/scene/Workspace.tsx:72-90`, `src/scene/WorkspaceScene.tsx:30-33`
- Evidence:
  - `Workspace.tsx:75-80` only updates `rootGroup.current.position.y = b ? Math.max(0, -b.min[1]) : 0` inside `engine.store.subscribe(...)` when `s.assembly !== prev.assembly`.
  - Because `PlayerPage`'s `useStepAssembly()` loads the assembly before the lazy `<Workspace>` mounts (and `WorkspaceDemo.tsx:49` loads it inside `useState`), the subscriber does not run for the initial state, leaving `rootGroup.position.y = 0`.
  - Screenshots `docs/qa/stage2-screenshots/{1920x1080,1366x768,1180x820}/experiment-sim.png`, `experiment-record.png`, and `dev-perf.png` show the bottom half of every `wheel-m`, `gear-*`, and rotating yellow `crank` clipped below the opaque `work-plane` mesh at `y = -0.01`.
- Expected vs actual: On mount/ready (and whenever `engine` or `rootGroup` attaches), `rootGroup.position.y` should immediately lift the assembly so `minY >= 0` rests on top of the work plane. Actually the car and perf assemblies render half-buried in the floor until a subsequent engine mutation occurs.
- Suggested owner: A01

### [major] `stable-tower-01` upright XY frame viewed from `"camera": "top"` (`70°`) occludes `bottom` and looks like an open U-shape
- Where: `content/labs/making/stable-tower-01.json:229,238,302,366,447,475,590,710`, `src/scene/camera-presets.ts:38`
- Evidence:
  - `compileLessonAssembly` builds the `stable-tower-01` frame upright in the XY plane (`bottom` at `y = 0, z = 0`; `left`/`right` along `y = 0..6, z = -1`; `top` at `y = 6, z = 0`).
  - Steps `build-01`..`build-04` (`steps[2..5].goal.camera`) and Trial B (`steps[6].trials[1].setupGoal.camera`) all set `"camera": "top"` (`orbit(0, 70)`), whereas Trial C (`steps[6].trials[2].setupGoal.camera`, line 710) sets `"camera": "front"`. Student instructions (`build-01`: `"긴 막대(구멍 9개) 1개를 책상 위에 눕혀 놓아요."`, `exp-push`: `"네모 틀을 책상 위에 눕혀 놓아요."`) describe laying it flat on the desk.
  - Screenshots `docs/qa/stage2-screenshots/{1920x1080,1366x768,1180x820}/assemble.png` show `top` (`y = 6, z = 0`) projecting directly over `bottom` (`y = 0, z = 0`) while `left` and `right` (`z = -1`) stick up above it, creating the appearance of an open U-shape instead of a closed rectangle.
- Expected vs actual: The completed 4-bar rectangle should be unmistakably visible face-on during `build-01..04` and `exp-push` (e.g., use `"camera": "front"` or `"overview"` on `build-01..04` and Trial B to match Trial C, or orient the frame flat on XZ if instructions remain `"책상 위에 눕혀 놓아요"`).
- Suggested owner: A03 (camera presets / text alignment; coordinate with A01 if XZ flat orientation is preferred)

### [major] Tapping a tray tile commits placement immediately beneath the tray on the same `pointerup`
- Where: `src/features/lesson-player/assembly-tools.tsx:47-51`, `src/scene/Interaction.tsx:167-186`
- Evidence:
  - `PartsTray`'s `onPointerUp` calls `onPlace(p.partId)` → `api.beginPlacement(partId)` without stopping propagation.
  - The same `pointerup` event bubbles to `window`, where `Interaction.tsx:167-186` sees `placement !== null`, evaluates `ray(e.clientX, e.clientY)` as `true` (because the DOM tray floats over the canvas), and immediately executes `commitPlacement()`, dropping the part under the tray.
  - Verified in Playwright touch context (`1180×820`, `hasTouch: true`): a single `firstTile.tap()` immediately created a part, enabled `되돌리기`, and opened `part-toolbar` without waiting for a canvas tap.
- Expected vs actual: Tapping a tray tile should enter tap-to-place mode (ghost + blue attach markers visible) so the student can choose a snap target or table spot with a second tap. Actually it drops the part immediately underneath the tray on release.
- Suggested owner: A02 / A01

### [major] Simulation reset button (`"처음으로"`) leaves status stuck in `"멈춤"` (`paused`), keeps engine locked, and does not repaint paused 3D meshes
- Where: `src/features/lesson-player/experiment.tsx:51`, `src/features/lesson-player/use-step-simulation.ts:93-96`, `src/engine/sim/shell.ts:88-94`, `src/scene/Workspace.tsx:92-98`
- Evidence:
  - `SimControls`'s Reset button calls `sim.reset` → `simulation.reset()`, which only calls `model.reset(f)` and neither sets status to `'idle'`, emits `'status'`, nor calls `engine.setSimulationLock(false)` (unlike `simulation.stop()` in `shell.ts:88-91`).
  - Failing E2E test `tests/e2e/stage2-engine.spec.ts:152`: after `실행` → `멈춤` → `처음으로`, status remained `"멈춤"` instead of `"준비"`.
  - Because `Workspace.tsx:92-98` only calls `invalidate()` on `'status'` events, clicking Reset while paused leaves the 3D scene frozen at the paused rotation angle.
- Expected vs actual: Clicking `"처음으로"` should reset the simulation to `t = 0`, return status to `"준비"` (`idle`), unlock the engine, and invalidate/repaint the 3D canvas.
- Suggested owner: A02 (`use-step-simulation.ts:reset` should call `sim?.stop()` so status returns to `idle` and triggers `invalidate()`)

### [major] Experiment record table collapses the trial column to 1 character wide and clips the clear (`×`) button across all viewports
- Where: `src/features/lesson-player/experiment.tsx:111-168`, `src/features/lesson-player/PlayerPage.tsx:235`
- Evidence:
  - Each dependent-variable `<th>` sets `min-w-28` (`336px` total for `gear-car-01` g5-6) inside a `21rem–27.5rem` side panel while the first column (`실험`) has no minimum width.
  - Screenshots `docs/qa/stage2-screenshots/{1920x1080,1366x768,1180x820}/experiment-sim.png` and `experiment-record.png` show trial names crushed to 1 character per line vertically (`B:\n4\n0\n톱\n니\n→\n8\n톱\n니`), the 3rd dependent variable cut off at `1366×768` and `1180×820`, and the `×` clear button clipped off the right edge at all three viewports.
- Expected vs actual: Trial labels should stay readable horizontally (e.g., `min-w` on column 1 or a stacked/compact per-trial layout inside the narrow side panel) without clipping inputs or the clear button.
- Suggested owner: A02

### [minor] Engine unit tests have assertion gaps against Stage 2 criteria
- Where: `src/engine/assembly.test.ts:83-107`, `src/engine/validate-snap.test.ts:118-125`, `src/engine/sim.test.ts:171-185`, `src/content-loader/golden-replay.test.ts:37-46`
- Evidence:
  - `assembly.test.ts:84` (`'undo/redo every mutating command; transactions are one entry'`) only runs undo/redo on `transaction` (`addPart`+`connect`) and `addPart`; `movePart`, `rotatePart`, standalone `connect`, `placeAndConnect`, `disconnect`, `detachPart`, `removePart`, `setColor`, `setLocked`, and `clear` lack individual undo/redo tests.
  - `sim.test.ts:171-185` checks `vehicle` travel for `1 s` at `30 RPM` (`0.5` turns ≈ `7.85 U`), never asserting the hand-computed `15.71 U` (`2π × 2.5`) per full turn (`crankTurns: 1`).
  - `validate-snap.test.ts:118-125` tests a `through: true` female port accepting a flipped hub, but has no negative test for a non-`through` female port rejecting the back face or for `through: true` being ignored on male ports (CR-1); `orient` is only tested at `orient: 1` (never `0`, `2`, `3`).
  - `golden-replay.test.ts` checks static assembly goals only (`compile-lesson.ts:64-68` filters out `simOutput`) and does not run scenarios against content `expected` values.
- Expected vs actual: Unit tests should explicitly cover every Stage 2 criterion and CR edge case; golden replay should also assert scenario outputs for experiment trials (architecture §9).
- Suggested owner: A01 (engine tests), Leader (golden replay scenario assertions)

### [minor] Production `dist/` still emits dead `WorkspaceDemoPage` / `WorkspaceDemo` chunks
- Where: `src/features/index.ts:12`, `src/scene/index.ts:9`, `src/app/routes.tsx:26`
- Evidence: `pnpm build` outputs `dist/assets/WorkspaceDemoPage-CDf6v4Y2.js` (0.71 kB) and `dist/assets/WorkspaceDemo-C0kCwpT-.js` (4.61 kB), listed in `__vite__mapDeps` of `dist/assets/index-*.js` and `dist/assets/scene-*.js` (though `dev/workspace` is absent from all `dist/**/*.js`).
- Expected vs actual: Production builds should not emit dead dev-only demo chunks.
- Suggested owner: A02 / A01

### [minor] Distance fog (`40..120 U`) fades out far cars in `#/dev/workspace?perf=60`
- Where: `src/scene/WorkspaceScene.tsx:27`, `src/scene/perf-assembly.ts`
- Evidence: `docs/qa/stage2-screenshots/{1920x1080,1366x768,1180x820}/dev-perf.png` show the 4th and 5th gear-cars nearly invisible in the `#e7ebf1` fog because fitting 5 cars in a line pushes camera distance near the `120 U` fog far distance.
- Expected vs actual: All 60 parts in the perf harness should remain visually legible (e.g., arrange cars in a tighter grid or extend fog far distance).
- Suggested owner: A01

## Not verified
- Real-device FPS gate (`≥ 50 fps` on reference laptop integrated GPU, `≥ 30 fps` on reference tablet with 60 parts) — headless Chromium runs SwiftShader software rendering; Leader must measure on reference hardware.
- Physical touch hardware (iPad Safari, Android tablet Chrome) and real drag-from-tray-to-snap ergonomics across WebKit and Firefox.
- Visual rendering of `stable-tower-01/exp-push` shear animation under real user playback (Trial A could not be loaded due to Blocker #1).
