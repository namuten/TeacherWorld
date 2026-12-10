# QA Report — stage2-final2
Verdict: PASS
Scope: Independent verification of the two fixes from `docs/qa/stage2-final.md` (1 major: tap-to-attach marker on occupied male shafts; 1 minor: stale `PartToolbar` during tray placement), new touch Playwright E2E test tapping the blue attach marker directly on `stable-tower-01/build-02?band=g1-2` (1180×820) with pre-tap screenshot evidence, empty-shaft marker check, `PartToolbar` hide-on-tray-tap verification, Stage 2 regression pass, and visual inspection of retaken `docs/qa/stage2-screenshots/`.

Summary: **Both findings from `docs/qa/stage2-final.md` (1 major, 1 minor) are independently confirmed fixed with code, unit-test, touch-E2E, and screenshot evidence, and no new blocker, major, or minor issues were found.** All 177 unit tests, 43 Playwright E2E tests, `typecheck`, `lint`, `validate:content`, and production `build` pass. All Stage 2 acceptance criteria verifiable in software WebGL are met; real-device FPS remains `not verifiable` (SwiftShader).

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (0 errors; re-verified after updating `tests/e2e/stage2-engine.spec.ts`) |
| `pnpm lint` | PASS (0 errors, 0 warnings; re-verified after updating `tests/e2e/stage2-engine.spec.ts`) |
| `pnpm test` | PASS (24 test files, 177 tests passed — up from 174; Node emits `THREE_CJS_DEPRECATED` warning from `@react-three/test-renderer` / `three`) |
| `pnpm test:coverage` | PASS (24 test files, 177 tests passed; ≥ 90% engine line threshold met). Exact `src/engine` lines:<br>`src/engine`: 97.44% Stmts / 92.89% Branch / 100% Funcs / **99.25% Lines** (`create-engine.ts` 100%, `math.ts` 95.74%, `snap.ts` 100%, `validate.ts` 99.13%)<br>`src/engine/assembly`: 95.67% Stmts / 92.24% Branch / 98.38% Funcs / **99.64% Lines** (`derived.ts` 100%, `reducer.ts` 100%, `topology.ts` 97.95%)<br>`src/engine/sim`: 97.61% Stmts / 88.84% Branch / 97.11% Funcs / **99.39% Lines** (`kinematics.ts` 100%, `scenarios.ts` 99.07%, `shell.ts` 100%) |
| `pnpm validate:content` | PASS (`6 files, 1 labs, 2 lessons, 1 catalogs — 0 error(s), 10 warning(s)`; all 10 warnings refer to future Stage 3+ lessons) |
| `pnpm build` | PASS (built in 830ms, 0 errors) |
| `pnpm test:e2e` (before E2E update) | PASS (43/43 passed in 35.0s) |
| `pnpm test:e2e` (after updating `tests/e2e/stage2-engine.spec.ts`) | PASS (43/43 passed in 38.0s, including direct touch tap on the blue attach marker, `PartToolbar` hide-on-placement check, regression specs, and all retaken screenshots) |
| `pnpm exec tsx -e ...` (empty & occupied shaft marker probe) | PASS: empty `pin`, `pin-long`, `axle-8` at `[2, 1, -3]` all yield marker position `[2, 1, -3]` equal to `portWorldPose(ref).position`; occupied `pin-long` on `bottom.hole-1` advances marker to `[0, 0, -0.5]` (`axialOffset = 1`) and after second beam to `[0, 0, -1.5]` (`axialOffset = 2`), snapping cleanly with `target: m.port` |

### SwiftShader FPS readouts (not reference hardware)
Recorded from `#/dev/workspace?perf=60` in headless Chromium (SwiftShader software WebGL — **not** evidence for the hardware FPS gate; no pass/fail assigned):
- `docs/qa/stage2-screenshots/1920x1080/dev-perf.png`: `parts 60 · 5 fps` (SwiftShader, not reference hardware)
- `docs/qa/stage2-screenshots/1366x768/dev-perf.png`: `parts 60 · 7 fps` (SwiftShader, not reference hardware)
- `docs/qa/stage2-screenshots/1180x820/dev-perf.png`: `parts 60 · 13 fps` (SwiftShader, not reference hardware)
- `tests/e2e/stage2-engine.spec.ts` (1280×720): passed `/parts (5\d|6\d) · \d+ fps/` (SwiftShader, not reference hardware)

## Verification of `stage2-final` fixes
| Finding (`stage2-final.md`) | Status | Evidence |
|---|---|---|
| **[major] Tap-to-attach marker on occupied male shaft (`pin`, `pin-long`, `axle-8`)** | **Fixed** | Code verified: `firstFreeOffset()` and `attachMarkers()` (`src/scene/interaction-utils.ts:34-78`) compute the lowest free axial slot when a male shaft already has connections (`on.length > 0`) and keep `along = 0` (port origin) when empty (`on.length === 0`); each `AttachMarker` carries `port: PortRef`; `SnapQuery.target?: PortRef` (`src/engine/types.ts:77`, `src/engine/snap.ts:68-100`) restricts candidates to that stationary port and skips reach/radius rejection while preserving OBB collision checking; `Interaction.tsx:72-75,96,266` attaches `userData={{ port: m.port }}` and passes `target` to `engine.querySnap()`. Unit tests pass (`src/scene/scene-utils.test.ts:120-150`). Empty-shaft probe confirmed `pin`, `pin-long`, and `axle-8` markers sit at exact port origin `[2, 1, -3]`. Touch E2E (`tests/e2e/stage2-engine.spec.ts:453-536`) at 1180×820 on `stable-tower-01/build-02?band=g1-2` places `pin-long` into `bottom.hole-1` (`2/4`), captures `docs/qa/stage2-screenshots/build-02-marker-free-slot.png` showing the light-blue marker sphere at the free axial slot behind `bottom.hole-1`, and taps directly on that marker (`world [0, 0.5, -0.5]`), committing `beam-7` cleanly with zero collision toast (`"다른 부품과 겹쳐요"` count 0) and completing the step (`"완성했어요! 잘했어요."`, `4/4`). |
| **[minor] `beginPlacement()` leaves stale `PartToolbar` open** | **Fixed** | Code verified: `Workspace.tsx:165-172` records `hadSelection = sceneStore.getState().selection !== null`, sets `selection: null`, and emits `{ type: 'selectionChanged', instanceId: null }` when `hadSelection` is true; `WorkspaceHost.tsx:85-87` clears `selected` so `PartToolbar` unmounts. Unit test passes (`src/scene/WorkspaceScene.test.tsx:46-71`). Touch E2E (`tests/e2e/stage2-engine.spec.ts:496-521`) verifies both transitions: (1) tapping already-placed `bottom` shows `part-toolbar` → tapping `"긴 핀"` in tray hides `part-toolbar`; (2) auto-selected newly placed `pin-long` shows `part-toolbar` → tapping `"짧은 막대"` in tray hides `part-toolbar` (visually confirmed in `docs/qa/stage2-screenshots/build-02-marker-free-slot.png`). |

## Regression & retaken screenshots review (`docs/qa/stage2-screenshots/`)
- **Assemble 0/n → `"조립 시연"` → `"처음부터"`:** PASS (`tests/e2e/stage2-engine.spec.ts:49-91` on `stable-tower-01/build-04?band=g1-2` (`0/7` → `7/7` → `0/7`) and `gear-car-01/build-03?band=g5-6` (`0/3` → `3/3` → `0/3`)).
- **Trial camera switch (`overview` → `front`):** PASS (`tests/e2e/stage2-screenshots.spec.ts:117-149`); visually confirmed in `exp-push-trial-a-overview.png` (angled overview) vs. `exp-push-trial-b-front.png` and `exp-push-trial-c-front.png` (head-on `front` camera with highlighted diagonal brace).
- **Student lock (`L`):** PASS (`tests/e2e/stage2-engine.spec.ts:261-352`) blocks assembly interaction, hides tray/toolbar, disables `playSolution`, blocks scene keys (`]`, `Delete`), disables sim and record-table controls, and restores cleanly on unlock.
- **Screenshots visual audit:** Inspected all 12 retaken viewport screenshots (`1920x1080`, `1366x768`, `1180x820` × `assemble.png`, `experiment-sim.png`, `experiment-record.png`, `dev-perf.png`), all 3 trial-camera screenshots, and `build-02-marker-free-slot.png`. No clipping, floor-sinking, z-fighting, or layout overflow observed; `build-02-marker-free-slot.png` clearly shows the translucent blue attach marker at the free `axialOffset = 1` slot along `pin-long` behind `bottom.hole-1` with `PartToolbar` hidden while placing `beam-7`.

## Acceptance criteria
| Criterion (Stage 2, `docs/development-roadmap.md`) | Status | Evidence |
|---|---|---|
| `src/engine` runs in Node (Vitest, no WebGL) with ≥ 90% line coverage on assembly, snap, command and sim modules. | **met** | `pnpm test:coverage`: `src/engine` 99.25%, `src/engine/assembly` 99.64%, `src/engine/sim` 99.39% lines. |
| Part catalog (≥ 8 Making parts) loads from `content/catalogs/`; parts render (procedural or GLB). | **met** | 13 parts validated by `pnpm validate:content`; assemblies render cleanly on the floor in all retaken screenshots. |
| Drag from tray, move on work plane, rotate 90°, snap to compatible port with preview, detach — with mouse **and** touch. | **met** | Mouse and touch placement/snap/toolbar/drag/detach unit tests (`Interaction.test.tsx`, `scene-utils.test.ts`) and touch E2E (`tests/e2e/stage2-engine.spec.ts:379-536`, including direct tap on the occupied-shaft blue attach marker with screenshot `docs/qa/stage2-screenshots/build-02-marker-free-slot.png`) all pass. |
| Undo/redo for every mutating command; serialize → deserialize round-trips identically. | **met** | `assembly.test.ts`, `create-engine.test.ts`, `history-cr.test.ts`, and E2E undo/redo + step-boundary isolation (`tests/e2e/stage2-engine.spec.ts:93-150`) all pass. |
| Step-goal validator reports satisfied/unsatisfied for the exemplar lesson's assembly steps. | **met** | `validate-snap.test.ts`, `golden-replay.test.ts`, and E2E (`0/n` → `"조립 시연"` → `"처음부터"`, plus touch marker build `0/4` → `2/4` → `4/4`) all pass. |
| Kinematic simulation: gear train ratio/direction and wheel/axle rotation correct vs. hand-computed fixtures; `frame-rigidity` scenario distinguishes braced vs. unbraced frames. | **met** | `sim.test.ts`, `history-cr.test.ts`, `golden-replay.test.ts`, and E2E (`gear-car-01` A/B/C/D + `stable-tower-01` A/B/C + Run→Pause→처음으로) all pass. |
| `compileAssembly` + content golden test: every exemplar step replays and satisfies its goals. | **met** | `golden-replay.test.ts` passes within `pnpm test` (24/24 files, 177/177 tests). |
| ≥ 50 fps with 60 parts on the reference laptop (integrated GPU) and ≥ 30 fps on a reference tablet. | **not verifiable** | Headless Chromium runs SwiftShader software WebGL (`5–13 fps` across viewports — not reference hardware). |

## Findings (most severe first)
None.

## Not verified
- Real-device FPS gate (`≥ 50 fps` on reference laptop integrated GPU, `≥ 30 fps` on reference tablet with 60 parts) — headless Chromium uses SwiftShader software WebGL (`5–13 fps`). Must be measured on reference hardware by the Leader.
- Physical touch hardware (iPad Safari, Android tablet Chrome) and multi-browser compatibility (WebKit, Firefox — Stage 6 scope).
