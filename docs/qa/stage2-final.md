# QA Report — stage2-final
Verdict: FAIL
Scope: Independent verification of the two fixes from `docs/qa/stage2-recheck.md` (1 major: assemble steps starting complete; 1 minor: experiment trial camera), extended Playwright E2E checks (0/n start → playSolution → reset, student-style touch build on `stable-tower-01/build-02`, trial camera evidence), `validate-snap.test.ts` review, retaken screenshot audit across 3 viewports, and Stage 2 regression pass against `docs/development-roadmap.md`.

Summary: **Both findings from `docs/qa/stage2-recheck.md` (1 major, 1 minor) are confirmed fixed with full test and visual evidence.** All 43 Playwright tests, 174 unit tests, typecheck, lint, content validation, and production build pass. However, executing the requested student-style touch build on `stable-tower-01/build-02` (g1-2) uncovered **1 new major defect**: tap-to-attach markers (`attachMarkers`) on any male shaft (`pin`, `pin-long`, `axle-8`) whose `axialOffset = 0` slot is already occupied sit at `axialOffset = 0`, causing `querySnap` to reject the snap (`movedBy = 1.5 > SNAP_RADIUS_TOUCH = 1.0`) and `Interaction` to block placement with a collision error (`"다른 부품과 겹쳐요"`) whenever a student taps the blue attach marker or hovers over the hole from the default `front` camera. Per the verdict rules ("PASS only if both findings are fixed with evidence and no new blocker or major issue has appeared"), verdict is **FAIL**.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (0 errors; re-verified after E2E updates) |
| `pnpm lint` | PASS (0 errors, 0 warnings; re-verified after E2E updates) |
| `pnpm test` | PASS (24 test files, 174 tests passed; Node emits `THREE_CJS_DEPRECATED` warning from `@react-three/test-renderer` / `three` setup) |
| `pnpm test:coverage` | PASS (24 test files, 174 tests passed; ≥ 90% engine line threshold met). Exact `src/engine` lines:<br>`src/engine`: 97.44% Stmts / 92.74% Branch / 100% Funcs / **99.25% Lines** (`create-engine.ts` 100%, `math.ts` 95.74%, `snap.ts` 100%, `validate.ts` 99.13%)<br>`src/engine/assembly`: 95.67% Stmts / 92.24% Branch / 98.38% Funcs / **99.64% Lines** (`derived.ts` 100%, `reducer.ts` 100%, `topology.ts` 97.95%)<br>`src/engine/sim`: 97.61% Stmts / 88.84% Branch / 97.11% Funcs / **99.39% Lines** (`kinematics.ts` 100%, `scenarios.ts` 99.07%, `shell.ts` 100%) |
| `pnpm exec vitest run --reporter=verbose src/content-loader/golden-replay.test.ts` | PASS (17/17 passed, 0 skipped — includes all 4 `"assemble steps start unsatisfied and end satisfied"` cases for `gear-car-01` and `stable-tower-01` across all bands) |
| `pnpm validate:content` | PASS (`6 files, 1 labs, 2 lessons, 1 catalogs — 0 error(s), 10 warning(s)`; all 10 warnings refer to future Stage 3+ lessons) |
| `pnpm build` | PASS (built in 1.47s, 0 chunk-size warnings) |
| `pnpm test:e2e` (before edits) | PASS (41/41 passed, including `stage2-engine.spec.ts:49`) |
| `pnpm test:e2e` (after extending `stage2-engine.spec.ts` and `stage2-screenshots.spec.ts`) | PASS (43/43 passed in 38.7s: all Stage 1 regression specs, extended 0/n → `"조립 시연"` → `"처음부터"` spec, student-style touch build spec, trial camera spec, and all 12 retaken viewport screenshots) |

### SwiftShader FPS readouts (not reference hardware)
Recorded from `#/dev/workspace?perf=60` in headless Chromium (SwiftShader software WebGL — **not** evidence for the hardware FPS gate; no pass/fail assigned):
- `docs/qa/stage2-screenshots/1920x1080/dev-perf.png`: `parts 60 · 7 fps` (SwiftShader, not reference hardware)
- `docs/qa/stage2-screenshots/1366x768/dev-perf.png`: `parts 60 · 12 fps` (SwiftShader, not reference hardware)
- `docs/qa/stage2-screenshots/1180x820/dev-perf.png`: `parts 60 · 14 fps` (SwiftShader, not reference hardware)
- `tests/e2e/stage2-engine.spec.ts` (1280×720): passed regex `/parts (5\d|6\d) · \d+ fps/` (SwiftShader, not reference hardware)

## Verification of `stage2-recheck` fixes
| Finding (`stage2-recheck.md`) | Status | Evidence |
|---|---|---|
| **[major] Steps complete at start (`stable-tower-01/build-04`, `gear-car-01/build-03`)** | **Fixed** | Code verified: `src/content-loader/compile-lesson.ts:115-130` orders `goals = [...own, ...prior]` and exposes `stepGoalCount = own.length`; `src/engine/validate.ts:174-179` reserves same-named existing instances for their own bind while keeping engine-generated IDs in the tolerant search; `src/features/lesson-player/use-engine.ts:34-37` slices `results.slice(0, stepGoalCount)` for `done/total` while keeping `satisfied: report.satisfied` (verified by `src/features/lesson-player/use-engine.test.ts:6-14`); `src/content-loader/golden-replay.test.ts:49-65` passes all 4 lesson × band pairs. E2E (`tests/e2e/stage2-engine.spec.ts:49-89`) verifies on both `stable-tower-01/build-04?band=g1-2` (`0/7` → `"조립 시연"` → `"완성했어요! 잘했어요." 7/7` → `"처음부터"` → `0/7`) and `gear-car-01/build-03?band=g5-6` (`0/3` → `"조립 시연"` → `"완성했어요! 잘했어요." 3/3` → `"처음부터"` → `0/3`). Engine-generated ID completion verified both in unit tests (`src/engine/validate-snap.test.ts:64-84`, asserting `^p\d+$` IDs satisfy `build-04`) and in touch E2E (`tests/e2e/stage2-engine.spec.ts:451-505` on `stable-tower-01/build-02?band=g1-2`, completing `0/4` → `2/4` → `4/4` `"완성했어요! 잘했어요."`). |
| **[minor] Trial camera (`trial.setupGoal.camera` ignored)** | **Fixed** | Code verified: `src/features/lesson-player/workspace-view.ts:13,18` reads `step.trials.find((t) => t.id === trialId)?.setupGoal?.camera ?? 'overview'` (covered by `src/features/lesson-player/workspace-view.test.ts:32-42`); `src/scene/Workspace.tsx:239-242` calls `api.camera.setPreset(preset ?? 'overview')` on preset change. Visual E2E evidence (`tests/e2e/stage2-screenshots.spec.ts:114-149`): `docs/qa/stage2-screenshots/exp-push-trial-a-overview.png` renders Trial A (`"대각선 없음"`) at the angled `overview` camera, while `docs/qa/stage2-screenshots/exp-push-trial-b-front.png` (`"대각선 있음"`) and `docs/qa/stage2-screenshots/exp-push-trial-c-front.png` (`"반대쪽 대각선"`) clearly switch to the head-on `front` camera. |

## Retaken screenshots review (`docs/qa/stage2-screenshots/`)
Inspected all 12 viewport screenshots (`1920x1080`, `1366x768`, `1180x820` × `assemble.png`, `experiment-sim.png`, `experiment-record.png`, `dev-perf.png`) plus the 3 trial-camera screenshots:
- `assemble.png` (all 3 viewports): `stable-tower-01/build-04` shows `"완성했어요! 잘했어요. 7/7"` and a complete 4-bar red rectangular frame resting cleanly on top of the floor with no clipping or sinking.
- `experiment-sim.png` & `experiment-record.png` (all 3 viewports): `gear-car-01/exp-gear-pair` Trial A (`24톱니 → 24톱니`) wheels, gears, and crank sit cleanly on the floor; stacked record-table cards stay within the side panel with no clipping.
- `dev-perf.png` (all 3 viewports): all 5 cars (60 parts) render crisply with no fog fade-out or floor clipping.

## Acceptance criteria
| Criterion (Stage 2, `docs/development-roadmap.md`) | Status | Evidence |
|---|---|---|
| `src/engine` runs in Node (Vitest, no WebGL) with ≥ 90% line coverage on assembly, snap, command and sim modules. | **met** | `pnpm test:coverage`: `src/engine` 99.25%, `src/engine/assembly` 99.64%, `src/engine/sim` 99.39% lines. |
| Part catalog (≥ 8 Making parts) loads from `content/catalogs/`; parts render (procedural or GLB). | **met** | 13 parts validated by `pnpm validate:content`; assemblies rest cleanly on the floor in all retaken screenshots. |
| Drag from tray, move on work plane, rotate 90°, snap to compatible port with preview, detach — with mouse **and** touch. | **unmet** | **New major finding #1:** tapping the glowing blue tap-to-attach marker (or dragging over the hole from the `front` camera) on any occupied male shaft (`pin`, `pin-long`, `axle-8` with `axialOffset = 0` occupied) fails to snap and triggers a collision block. Touch snap only succeeds when aiming into empty space behind the beam (verified in `tests/e2e/stage2-engine.spec.ts:451-505`). |
| Undo/redo for every mutating command; serialize → deserialize round-trips identically. | **met** | `assembly.test.ts`, `create-engine.test.ts`, `history-cr.test.ts`, and E2E undo/redo + step-boundary isolation tests all pass. |
| Step-goal validator reports satisfied/unsatisfied for the exemplar lesson's assembly steps. | **met** | `validate-snap.test.ts` (including engine-generated IDs), `golden-replay.test.ts` (17/17), and extended E2E (`0/7` / `0/3` start → `"조립 시연"` complete → `"처음부터"` reset, plus student touch build `0/4` → `4/4`) all pass. |
| Kinematic simulation: gear train ratio/direction and wheel/axle rotation correct vs. hand-computed fixtures; `frame-rigidity` scenario distinguishes braced vs. unbraced frames. | **met** | `sim.test.ts`, `history-cr.test.ts`, `golden-replay.test.ts`, and E2E (`gear-car-01` A/B/C/D + `stable-tower-01` A/B/C + Run→Pause→처음으로) all pass. |
| `compileAssembly` + content golden test: every exemplar step replays and satisfies its goals. | **met** | `golden-replay.test.ts` passes 17/17 (0 skipped), verifying replay, start-unsatisfied / end-satisfied, trial setups, and simulated expected observations across both lessons and all bands. |
| ≥ 50 fps with 60 parts on the reference laptop (integrated GPU) and ≥ 30 fps on a reference tablet. | **not verifiable** | Headless Chromium runs SwiftShader (`7–14 fps` across viewports — not reference hardware). |

## Findings (most severe first)

### [major] Tap-to-attach markers on occupied shafts (`pin`, `pin-long`, `axle-8`) fail to snap and block placement with collision
- Where: `src/scene/interaction-utils.ts:37-42`, `src/scene/Interaction.tsx:69-71`, `src/engine/snap.ts:95-99`
- Evidence:
  - Browser reproduction on `stable-tower-01/build-02?band=g1-2` (touch context, `1180×820`):
    1. Tap `"긴 핀"` (`pin-long`) from the tray and tap `bottom.hole-1` (`[0, 0.5, 0.5]`). `pin-long` snaps cleanly at `axialOffset = 0` (progress `2/4`).
    2. Tap `"짧은 막대(구멍 7개)"` (`beam-7`) from the tray. `attachMarkers()` renders a single blue target sphere (`marker:<id>.shaft`, `depthTest={false}`) directly over `bottom.hole-1` at `[0, 0, +0.5]`.
    3. Tapping that blue marker leaves `beam-7` stuck in red translucent preview overlapping `bottom` (progress stays `2/4`) and refuses to commit due to collision.
  - Direct Node/tsx reproduction against `createAssemblyEngine({ catalog })` with `SNAP_RADIUS_TOUCH = 1.0`:
    - `pin` (`axialOffset = 0` occupied by `beam-9`): `portWorldPose(p.shaft).position = [0, 0, 0.5]` → `querySnap(beam-7, [0, 0, 0.5], radius=1.0)` returns `null`; `checkCollision` returns `true`.
    - `pin-long` (`axialOffset = 0` occupied by `beam-9`): `portWorldPose(p.shaft).position = [0, 0, 0.5]` → `querySnap(beam-7, [0, 0, 0.5], radius=1.0)` returns `null`; `checkCollision` returns `true`.
    - `axle-8` (`axialOffset = 0` occupied by `beam-9`): `portWorldPose(p.shaft).position = [0, 0, 0.5]` → `querySnap(beam-7, [0, 0, 0.5], radius=1.0)` returns `null`.
    - By contrast, querying `beam-7` at `[0, 0, -0.5]` (the first free slot `axialOffset = 1` along `shaft` axis `[0, 0, -1]`) returns a valid snap (`pose: [0, 0, -1]`, `axialOffset: 1`, `score: 0.5`).
  - Root cause: `attachMarkers()` places every male shaft's marker at `wp.position` (`axialOffset = 0`), even when `axialOffset = 0` is already occupied. `Interaction.tsx:69-71` prioritizes `markerHits[0]` above part surfaces and the table plane, feeding `pose.position = [0, 0, +0.5]` to `querySnap`. `connect(..., { nearest: true })` aligns `beam-7.hole-1` (`port.position.z = +0.5`) to the first free slot `axialOffset = 1` (`hole-1` at `z = -0.5`, part origin at `z = -1.0`). `snap.ts:97-98` then computes `movedBy = distance([0, 0, +0.5], [0, 0, -1.0]) = 1.5 > SNAP_RADIUS_TOUCH (1.0)` and discards the candidate. Because every beam-to-beam joint in `stable-tower-01/build-02..04` places a second beam on an occupied pin from the `front` camera, tapping the blue attach marker (or dragging over the hole where the `depthTest={false}` marker intercepts the ray) fails unless the student avoids the marker and aims into empty space behind the beam (`[0, 0.5, -1.5]`) or orbits behind the assembly.
- Expected vs actual: Tapping the blue attach marker on a free-capacity `pin`, `pin-long`, or `axle-8` (e.g. `stable-tower-01/build-02` after placing `pin-long`) must snap the incoming `beam-7` into the next free axial slot (`axialOffset = 1`) with green preview and commit cleanly. Actually, `attachMarkers()` places the marker on the occupied `axialOffset = 0` slot, `querySnap` rejects `movedBy = 1.5 > 1.0`, and placement is blocked with a collision error.
- Suggested owner: A01 (`attachMarkers()` in `src/scene/interaction-utils.ts` should position a male shaft marker at its first free axial slot — e.g. `wp.position + wp.axis * freeOffset` — and/or `Interaction.tsx` should pass a snap radius or pose offset matching the marker's free slot).

### [minor] `beginPlacement()` leaves `PartToolbar` open for the previously selected part
- Where: `src/scene/Workspace.tsx:160-170`, `src/features/lesson-player/WorkspaceHost.tsx:85-87,139-141`
- Evidence:
  - When a student places a part (emitting `selectionChanged: instanceId` so `PartToolbar` appears) and then taps another part in `PartsTray`, `Workspace.tsx:165-169` clears `selection: null` in `sceneStore` and emits `{ type: 'placementChanged', partId }`, but does not emit `{ type: 'selectionChanged', instanceId: null }`.
  - Observed during touch testing on `stable-tower-01/build-02`: after placing `"긴 핀"` and tapping `"짧은 막대(구멍 7개)"` to begin placement, `PartToolbar` (`"옆으로 돌리기"`, `"세워 돌리기"`, `"떼어내기"`, `"빼기"`) remained visible above `PartsTray` while in placement mode (where `"떼어내기"` / `"빼기"` do nothing because `sceneStore.selection` is already `null`).
- Expected vs actual: Starting placement from the tray should clear `WorkspaceHost`'s `selected` state (via `emit({ type: 'selectionChanged', instanceId: null })` when `selection` was non-null) so `PartToolbar` hides while placing a new part. Actually, `PartToolbar` stays rendered with stale `selected` until placement completes or cancels.
- Suggested owner: A01

## Not verified
- Real-device FPS gate (`≥ 50 fps` on reference laptop integrated GPU, `≥ 30 fps` on reference tablet with 60 parts) — headless Chromium uses SwiftShader software WebGL (`7–14 fps`). Must be measured on reference hardware by the Leader.
- Physical touch hardware (iPad Safari, Android tablet Chrome) and multi-browser compatibility (WebKit, Firefox — Stage 6 scope).
