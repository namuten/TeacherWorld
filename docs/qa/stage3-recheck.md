# QA Report — stage3-recheck
Verdict: PASS
Scope: Independent verification of all six fixes from `docs/qa/stage3-review.md` (touch base-plate tower snap, `cam-toy-01` foot plate & floor clearance, `pulley-crane-01` movable rope routing, 3-decimal record rounding, `rubber-car-01` band visibility & forward roll, Korean text/note cleanup), retaken screenshots under `docs/qa/stage3-screenshots/`, full Stage 1–3 e2e regression, and scientific accuracy spot-check of the changed lessons.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — re-run after extending `tests/e2e/stage3-visuals.spec.ts`) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — re-run after extending `tests/e2e/stage3-visuals.spec.ts`) |
| `pnpm validate:content` | PASS (`content: 14 files, 1 labs, 10 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (32 test files, 291 tests passed in 7.85s) |
| `pnpm test:coverage` | PASS (overall Lines 87.26%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97% — table below) |
| `pnpm build` | PASS (`vite build`, 3084 modules, built in 876ms) |
| `pnpm test:e2e` | PASS (**67 passed / 67** in 1.8m: all Stage 1, Stage 2, and Stage 3 suites incl. all 14 lesson×band play-throughs, 6 visual captures, and 3 touch tower builds) |
| `grep -rn -i "trial " content/labs/making/` | PASS (exit 1 — 0 matches across all 10 lesson JSONs) |
| `grep -rn -E "토크\|압축\|인장\|힘이 다 떨어\|2배 감으면 2배 멀리\|trial[[:space:]]*[a-zA-Z0-9]" content/labs/making/` | PASS (0 matches in student-facing Korean text; matches only JSON keys `trials`/`trialParams` and internal `misconceptions[].belief` / `teacherNotes` guardrails) |

### `src/engine` coverage (`pnpm test:coverage`)
```
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
 src/engine        |    98.4 |    94.57 |     100 |   99.75 |
  create-engine.ts |     100 |    98.21 |     100 |     100 | 157
  math.ts          |   98.36 |       80 |     100 |     100 | 25,51,72
  snap.ts          |   97.43 |    94.18 |     100 |     100 | 22,35,93,113,135
  validate.ts      |   97.12 |    93.54 |     100 |   99.13 | 78
 ...ngine/assembly |   96.48 |    93.41 |   98.38 |   99.64 |
  derived.ts       |   94.44 |    88.88 |     100 |     100 | 52-70,76
  reducer.ts       |   96.51 |    92.96 |     100 |     100 | ...73,332,370,403
  topology.ts      |   98.27 |      100 |   91.66 |   97.95 | 23
 src/engine/sim    |   96.76 |    84.79 |    97.6 |   98.97 |
  cam.ts           |   93.33 |    76.38 |     100 |    97.4 | 86-87
  frame-load.ts    |   96.47 |     77.5 |     100 |     100 | ...71,114,122,139
  helpers.ts       |   98.52 |      100 |   93.33 |     100 |
  hoist.ts         |   94.62 |    79.56 |   97.29 |   96.71 | 48-53
  kinematics.ts    |   97.36 |    86.11 |     100 |     100 | 50-51,57,81
  lever.ts         |   98.85 |    83.92 |     100 |     100 | ...88-108,118,132
  rubber.ts        |   98.92 |    83.67 |   93.75 |     100 | 63,107-124
  scenarios.ts     |    97.5 |    90.96 |   95.89 |   99.11 | 226,339
  shell.ts         |   96.66 |    86.48 |     100 |     100 | 52,69,88-98
-------------------|---------|----------|---------|---------|-------------------
```
Engine coverage gate (≥ 90% lines on `src/engine/**`): **met** (`99.75%` / `99.64%` / `98.97%`).

## Verification of the 6 stage3-review fixes
| # | Previous finding | Status | Independent evidence |
|---|---|---|---|
| 1 | [major] Touch tower snap (`src/engine/snap.ts`) | **FIXED** | Audited `src/engine/snap.ts:91-147` (`evaluate` tries `orient ∈ {0,1,2,3}`; `better` prefers `extra.length` then lowest `score`; `target` marker tap compares all candidates without early break) and `src/engine/assembly/reducer.ts:320-336` (`placeAndConnect` places at `cmd.snap.pose` and connects with `allowSwing: false`, preserving the snap rotation). Unit test `src/engine/catalog-v3.test.ts:81-96` passes. Extended `tests/e2e/stage3-visuals.spec.ts:137-227` to run touch base-plate tower builds at 1180×820 across all 3 affected lessons: `seesaw-01/build-01` (**8/15**), `crank-winch-01/build-01` (**8/15**), and `pulley-crane-01/build-01` (**8/15**) all pass. Visually confirmed upright 2-pin towers in `docs/qa/stage3-screenshots/touch-tower-05-after-beam.png`, `touch-tower-crank-winch.png`, and `touch-tower-pulley-crane.png`. |
| 2 | [major] `cam-toy-01` follower gap & floor clip (`src/engine/sim/cam.ts`, `src/scene/sim-visuals-layout.ts`, `src/scene/Assembly.tsx`) | **FIXED** | Audited `src/engine/sim/cam.ts:29,80-98,119-122` (`SimVisual` `plate` with `FOOT_PLATE = 0.2`, width `2e + 1`, resting at `top`, rod foot at `top + FOOT_PLATE`; `rootOffset[1] = lift = max(0, restMin - lowest)`), `src/scene/sim-visuals-layout.ts:67-72`, and `src/scene/Assembly.tsx:168-172` (adds `off[1]` onto `floorLift`). Unit test `src/engine/sim-stage3.test.ts:253-289` passes. Visually inspected all 6 retaken screenshots (`cam-toy-hub0/hub1/hub2` rest & mid-run): foot plate touches disc top with zero air gap at all 3 hubs; rod stands directly on the plate; in `cam-toy-hub2-midrun.png` the disc's lowest sweep stays cleanly above the floor with zero clipping; in `cam-toy-hub0-rest.png` vs `cam-toy-hub0-midrun.png` the follower and plate do not move while the crank turns. |
| 3 | [major] `pulley-crane-01` movable rope X-cross (`src/engine/sim/hoist.ts`) | **FIXED** | Audited `src/engine/sim/hoist.ts:102-115,146-150` (movable block hangs `fixed.radius + movable.radius = 2 U` to `−side`; anchor strand runs vertically from `mLeft` up to `fixed.centre[1]`; rising strand runs straight up from `m +side` to `fixed −side`; rope x is monotonically non-decreasing). Unit test `src/engine/sim-stage3.test.ts:132-138` passes. Visually inspected `pulley-crane-movable-rest.png` and `pulley-crane-movable-midrun.png`: no X-cross, anchor strand vertical on left, rising strand vertical between movable right rim and fixed left rim, pull strand descends on right as the movable pulley + blue load rises. |
| 4 | [major] Record table rounding (`src/features/lesson-player/sim-record.ts`, `src/content-loader/golden-replay.test.ts`) | **FIXED** | Audited `src/features/lesson-player/sim-record.ts:33-35` (`roundRecord` rounds to 3 decimals: `Math.round(n * 1000) / 1000`) and `src/content-loader/golden-replay.test.ts:96-101` (compares 3-decimal `shown` against `exp.value ± tolerance`). Unit tests `src/features/lesson-player/sim-record.test.ts:13-42` confirm `0.125` stays `0.125` and every numeric expected value across all 10 lessons stays within tolerance. `tests/e2e/stage3-lessons.spec.ts` `making/crank-winch-01 @ g5-6` passes (`dv-force` fills exact `0.125`, `dv-hand` `12.566`/`25.133` within `12.57 ± 0.01`/`25.13 ± 0.01`), and all 14/14 lesson×band play-throughs pass with zero regressions. |
| 5 | [minor] `rubber-car-01` band contrast & roll direction (`src/scene/sim-visuals-layout.ts`, `src/engine/sim/rubber.ts`) | **FIXED** | Audited `src/scene/sim-visuals-layout.ts:8` (`BAND` material `#8e44d6` purple) and `src/engine/sim/rubber.ts:112-113,124` (`dir` flips `forward` toward the hook and applies `dir * ds / radius` to wheel angle so wheels roll without slipping, verified by `src/engine/sim-stage3.test.ts:338-348`). Visually inspected `rubber-car-10w-rest.png` and `rubber-car-10w-midrun.png`: purple band is clearly visible against the red chassis beam at rest and mid-run; the car rolls forward (hook-first, down-right) completely clear of the top-left `energy-bar` overlay (`100%` → `85% / 14% / 1%`). |
| 6 | [minor] Korean text & doc cleanup (`content/labs/making/*.json`, `docs/making-lab-curriculum.md`) | **FIXED** | `grep -rn -i "trial " content/labs/making/` returns 0 matches. Verified `cam-toy-01.json:869` (`"'가운데' 실험에서 가운데 구멍일 때 막대가 어떻게 되었는지 떠올려 봐요."`), `pulley-crane-01.json:840` (`"'고정도르래' 실험에서 고정도르래와 직접 들기의 힘을 비교해 봐요."`), `seesaw-01.json:881` (`"'5칸' 실험에서 가벼운 왼쪽이 내려가는 것을 보여 주며 바로잡습니다."`), and `docs/making-lab-curriculum.md:616` (updated to `Resolved by A01: at rest the movable block hangs under the fixed pulley...`). |

## Acceptance criteria (Stage 3 — `docs/development-roadmap.md`)
| Criterion | Status | Evidence |
|---|---|---|
| MVP lesson set from `making-lab-curriculum.md` authored, validated, and playable end-to-end | **met** | All 10 lessons pass `pnpm validate:content` (0 errors, 0 warnings), `golden-replay.test.ts` (all 14 lesson×band combinations), and `tests/e2e/stage3-lessons.spec.ts` (14/14 full play-throughs, 0 `pageerror`s, 0 error boundaries, all record table values within tolerance). Touch base-plate tower builds succeed (8/15) across `seesaw-01`, `crank-winch-01`, and `pulley-crane-01`, and all Stage 3 visual captures pass inspection. |
| Every lesson has grade-differentiated explanations, hints, an experiment and a quiz | **met** | Verified in `stage3-review.md` and unchanged in structure; validated by `pnpm validate:content` and `stage3-lessons.spec.ts`. |
| Scientific accuracy review signed off by A03 + A04 checklist | **met** | Spot-checked all 4 changed lessons (`cam-toy-01`, `pulley-crane-01`, `rubber-car-01`, `seesaw-01`) plus `crank-winch-01`: zero scientific errors, zero banned terms in student-facing Korean text, zero English `trial` leaks, all quiz answers/explanations verified (see table below). |
| "Show solution" animates each assembly step; "reset step" restores the step's start state | **met** | Verified across all assemble steps of all 10 lessons × 14 bands in `tests/e2e/stage3-lessons.spec.ts` (`67/67` e2e pass) and `src/features/lesson-player/solution-reset.test.ts`. |
| Stage 1 & Stage 2 regression | **met** | All 43 Stage 1 & Stage 2 Playwright tests pass inside the 67/67 `pnpm test:e2e` run. |

## Scientific accuracy spot-check (changed lessons)
| Lesson | Spot-check summary | Status |
|---|---|---|
| `making/cam-toy-01` (g5-6) | `hub-0/1/2` travel = `2e` (`0/2/4` U), `e(1 − cos φ)`, 1 cycle/turn; visual flat foot plate matches flat-follower math (`2e` exact); `q1.feedback.incorrect` now uses `'가운데' 실험`; `teacherNote` cites `'1칸' 실험`; all 5 quiz items verified. | **PASS** |
| `making/pulley-crane-01` (g5-6) | Direct `F=1, rope=10, up`; fixed `F=1, rope=10, down`; movable `F=(1+0.1)/2=0.55, rope=20, down`; visual 2-strand movable rope geometry matches `"줄 두 가닥이 짐을 나누어 들기 때문에"`; `q2.feedback.incorrect` and `teacherNote` cite `'고정도르래' 실험`; all 5 quiz items verified. | **PASS** |
| `making/rubber-car-01` (g5-6) | Energy chain elastic → motion → heat/sound (never `"에너지가 사라져서"` as fact, never `"2배 감으면 2배 멀리"`); saturating `bandEnergy` slips past 20 winds; visual roll direction matches hook-first propulsion and wheels roll without slipping; speed `3 m ÷ 6 s = 0.5 m/s`; all 5 quiz items verified. | **PASS** |
| `making/seesaw-01` (g1-2, g3-4) | g1-2 equal-distance 1:1 `level` / 1:2 `right-down`; g3-4 `1×4=2×2` `level`, `1×3<2×2` `right-down`, `1×5>2×2` `left-down`; no `"토크"`; `teacherNote` line 881 now accurately cites `'5칸' 실험`; all 6 quiz items verified. | **PASS** |

## Findings (most severe first)
None. All four major and two minor findings from `docs/qa/stage3-review.md` are verified fixed, and no new blocker, major issue, minor issue, or student-facing science error was found.

## Not verified
Out of scope for this recheck (unchanged from `docs/qa/stage3-review.md`):
- **Reference-hardware FPS gate (≥ 50 fps laptop / ≥ 30 fps tablet @ 60 parts):** SwiftShader software WebGL only under Playwright; measure on reference hardware via `#/dev/workspace?perf=60`.
- **Real-kit pilot values (🧪):** physical kit measurements pending pilot.
- **Official 2022 개정 교육과정 codes (`교육부 고시 제2022-33호`):** pending teacher reviewer sign-off before promoting lessons from `draft` to `published`.
- **Real-world photos (`docs/making-lab-curriculum.md` §8):** out of scope for Stage 3.
