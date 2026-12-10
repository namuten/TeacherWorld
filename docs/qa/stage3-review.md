# QA Report — stage3-review
Verdict: FAIL
Scope: Stage 3 Making Lab Content (`docs/development-roadmap.md`, `docs/stage3-brief.md`) — 10 Making lessons, catalog 0.3.0, Stage 3 scenarios & visuals, player updates, scientific accuracy audit, full play-through e2e, visual inspection, touch base-plate tower build, and Stage 1/2 regression.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0) |
| `pnpm lint` | PASS (`eslint .`, exit 0) |
| `pnpm validate:content` | PASS (`content: 14 files, 1 labs, 10 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (32 test files, 288 tests passed) |
| `pnpm test:coverage` | PASS (overall Lines 87.21%; `src/engine/**` ≥ 99% lines — see table below) |
| `pnpm build` | PASS (`vite build`, 3084 modules, built in 788ms) |
| `pnpm test:e2e` (Stage 1 + Stage 2 after fixing stale selector in `tests/e2e/stage2-screenshots.spec.ts:79`) | PASS (43/43 passed in 37.3s; Stage 2 screenshots retaken) |
| `pnpm test:e2e` (full suite incl. new `stage3-lessons.spec.ts` + `stage3-visuals.spec.ts`) | FAIL — **63 passed, 2 failed** (1.7m): all 43 Stage 1/2 tests pass; 14/15 `stage3-lessons` pass (fails on `crank-winch-01@g5-6` `dv-force` `0.13` vs `0.125`); 6/7 `stage3-visuals` pass (fails on 1180×820 touch base-plate tower build `7/15` vs `8/15`) |

### `src/engine` coverage (`pnpm test:coverage`)
```
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
 src/engine        |   98.17 |    94.08 |     100 |   99.75 |
  create-engine.ts |     100 |    98.21 |     100 |     100 | 157
  math.ts          |   98.36 |       80 |     100 |     100 | 25,51,72
  snap.ts          |      96 |    91.89 |     100 |     100 | ...,92,94,100,115
  validate.ts      |   97.12 |    93.54 |     100 |   99.13 | 78
 ...ngine/assembly |   96.48 |    93.41 |   98.38 |   99.64 |
  derived.ts       |   94.44 |    88.88 |     100 |     100 | 52-70,76
  reducer.ts       |   96.51 |    92.96 |     100 |     100 | ...73,332,370,403
  topology.ts      |   98.27 |      100 |   91.66 |   97.95 | 23
 src/engine/sim    |   96.89 |       85 |   97.59 |   99.18 |
  cam.ts           |   94.66 |    77.27 |     100 |     100 | ...03-118,130-131
  frame-load.ts    |   96.47 |     77.5 |     100 |     100 | ...71,114,122,139
  helpers.ts       |   98.52 |      100 |   93.33 |     100 |
  hoist.ts         |   94.59 |    79.56 |   97.29 |   96.68 | 48-53
  kinematics.ts    |   97.36 |    86.11 |     100 |     100 | 50-51,57,81
  lever.ts         |   98.85 |    83.92 |     100 |     100 | ...88-108,118,132
  rubber.ts        |   98.88 |    84.09 |   93.75 |     100 | 61,105-119
  scenarios.ts     |    97.5 |    90.96 |   95.89 |   99.11 | 226,339
  shell.ts         |   96.66 |    86.48 |     100 |     100 | 52,69,88-98
-------------------|---------|----------|---------|---------|-------------------
```
Engine coverage gate (≥ 90% lines on `src/engine/**`): **met** (`99.75%` / `99.64%` / `99.18%`).

## Acceptance criteria
| Criterion | Status | Evidence |
|---|---|---|
| MVP lesson set (all 10 lessons in `making-lab-curriculum.md` §1) authored, validated, and playable end-to-end | **unmet** | All 10 lessons exist and pass `pnpm validate:content` (0 errors, 0 warnings) and `src/content-loader/golden-replay.test.ts`; 13/14 lesson×band play-throughs pass end-to-end with 0 `pageerror`s and no error boundaries. **Unmet** due to: (a) `crank-winch-01@g5-6` record-table rounding `0.13` vs expected `0.125` (Finding #3), (b) touch users cannot build the upright 2-pin base-plate tower in `seesaw-01`/`crank-winch-01`/`pulley-crane-01` (Finding #1), and (c) 3D visual defects in `cam-toy-01` and `pulley-crane-01` (Findings #2, #4). |
| Every lesson has grade-differentiated explanations, hints, an experiment, and a quiz | **met** | Audited all 10 JSONs: all 10 have `explain`, `experiment`, `quiz`, and 6–12 hints each; all 4 multi-band lessons (`stable-tower-01`, `seesaw-01`, `crank-winch-01`, `gear-car-01`) differentiate `explain` text/keyTerms, trials, and quiz items per band; single-band lessons match their target band's wording rules. |
| Scientific accuracy review signed off by A03 + A04 checklist | **met** (with minor text-hygiene note) | Zero scientific errors in student-facing Korean text across all 10 lessons; all hand-computed physics and quiz answers verified (see per-lesson table below). Minor non-scientific wording leak (`trial a` / `trial b` in unused `feedback.incorrect`, Finding #6). |
| "Show solution" animates each assembly step; "reset step" restores the step's start state | **met** | Verified across every assemble step of all 10 lessons × all 14 bands in `tests/e2e/stage3-lessons.spec.ts` (and `src/features/lesson-player/solution-reset.test.ts`): `"조립 시연"` completes to `완성했어요! 잘했어요.` (`n/n`), `"처음부터"` restores `0/n`, and `"조립 시연"` is hidden on no-build steps (`gear-car-01/build-07`, `rubber-car-01/build-05`). |
| Stage 1 & Stage 2 regression + retaken Stage 2 screenshots | **met** | Fixed stale selector at `tests/e2e/stage2-screenshots.spec.ts:79` (`[data-testid="record-row"] p.font-bold`, keeping horizontal aspect-ratio check); all 43 Stage 1 + Stage 2 e2e tests pass and Stage 2 screenshots under `docs/qa/stage2-screenshots/` were retaken and visually verified. |
| Stage 3 visuals (1366×768) & touch base-plate tower build (1180×820) | **unmet** | Visual audit of `docs/qa/stage3-screenshots/*.png` passed for `seesaw-01`, `crank-winch-01`, and `strong-bridge-01`, and confirmed movable pulley hangs under fixed pulley at rest; **failed** on `cam-toy-01` `hub-2` (follower floats ~1 U above cam at rest, cam clips into floor mid-run — Finding #2), `pulley-crane-01` movable rope X-cross (Finding #4), `rubber-car-01` low-contrast red band / backward roll (Finding #5), and 1180×820 touch base-plate tower build (`7/15` horizontal snap, Finding #1). |

## Scientific accuracy audit (per-lesson)
Audited `docs/making-lab-curriculum.md` §10–§11 against all 10 files in `content/labs/making/*.json`, `content/catalogs/making-parts.ko.json`, `src/engine/sim*.test.ts`, and `src/engine/sim/*.ts`.

- **Global wording checks:**
  - `"토크"`: absent from all student-facing text across all 10 lessons (appears only once in `gear-car-01.json` teacher note with explicit instruction `"학생에게는 '돌리는 힘'이라고만 말합니다"`).
  - `"압축"` / `"인장"`: absent from all student-facing text; `strong-bridge-01` (g3-4) uses `"누르는 힘"` / `"당기는 힘"`.
  - `"힘이 다 떨어져서 멈춰요"`: absent from all student-facing text (metadata `misconceptions[].belief` is not rendered to students; `rolling-car-01` q3 uses `"힘이 다 없어져서"` as an incorrect distractor with corrective `perChoice` feedback).
  - `"2배 감으면 2배 멀리"`: absent from all student-facing text (`rubber-car-01` student text explicitly states `"하지만 꼭 2배는 아니에요"` / `"감은 횟수만큼 똑같은 배수로 늘지는 않아요"`).
  - g1-2 sentence length (`stable-tower-01`, `rolling-car-01`, `seesaw-01` g1-2 steps): short, clear sentences (max 31–34 chars in student instructions/body/hints).
  - Quiz MC check: every single-select MC item across all 10 lessons has `answer.length === 1` and a valid choice ID; the two multi-select items (`stable-tower-01` q4, `crank-winch-01` q5) set `multiSelect: true` and explicitly prompt `"모두 골라 보세요"` / `"모두 고르세요"`.

| Lesson | Bands | Numeric & physics check | Wording & banned phrases | Quiz items | Status |
|---|---|---|---|---|---|
| `making/stable-tower-01` | g1-2, g3-4 | 6-8-10 right triangle (`beam-7`/`beam-9`/`beam-11`); unbraced 4-bar DOF 1 (`changes`) vs braced 2 triangles DOF 0 (`stays`); SSS congruence in g3-4 | Clean; `"대각선 막대"` glossed in g1-2, geometry term `"대각선"` in g3-4 only | 5 items (4 g1-2, 5 g3-4): q1 MC (`a`), q2 TF (`true`), q3 MC (`tri2`), q4 multiSelect MC (`tower,bridge,bike`), q5 ordering (`build→push1→brace→push2`) — all correct | **PASS** |
| `making/rolling-car-01` | g1-2 | Rolling resistance < sliding friction; towel stops sooner than desk; non-standard beam-count unit; `realVsSimNote` honestly notes sim ignores floor friction | Clean; friction = `"바닥이 붙잡아요"`; `mc-friction-bad` addressed (`"붙잡아 주는 것도 필요해요… 헛돌지 않고"`); max 31 chars/sentence | 4 items: q1 MC (`circle`), q2 TF (`false`), q3 MC (`floor`), q4 MC (`cart`) — all correct | **PASS** |
| `making/seesaw-01` | g1-2, g3-4 | g1-2: 1:1 `level`, 1:2 `right-down` at equal distance (hole-2/10); g3-4: 1×4 = 2×2 `level`, 1×3 < 2×2 `right-down`, 1×5 > 2×2 `left-down` | Clean; no `"토크"`; g3-4 uses `"무게와 받침점까지의 거리"` and `무게 × 거리`; teacherNote line 881 cites `"trial c"` instead of `d5` (minor) | 6 items (3 g1-2, 5 g3-4): q1 (`right`), q2 (`same`), q3 g1-2 TF (`true`), q3b g3-4 TF (`false`), q4 MC (`6`: 3×2=1×6), q5 MC (`near`) — all correct | **PASS** |
| `making/strong-bridge-01` | g3-4 | Flat 2-beam pinned chain sags under load (`changes`, `sags`, DOF 2 resting / collinear 3-hinge instantaneous mechanism); king-post truss (4 joints, 5 bars, DOF 0) holds (`stays`, `holds`); centre-bottom load puts rafters in compression (`"눌리고"`) and king post + bottom chord in tension (`"당겨져요"`) | Clean; `"누르는 힘"` / `"당기는 힘"` only (no `"압축"`/`"인장"`); `"하중"`, `"트러스"` glossed | 4 items: q1 MC (`fold`), q2 TF (`true`), q3 MC (`push`), q4 ordering (`chord→post→rafters`) — all correct | **PASS** |
| `making/gear-spinner-01` | g3-4 | 2/3/4 × 24t chain → opposite/same/opposite (`(-1)^(n-1)`), ratio 1; 40t→8t at 3 U → opposite, 5 turns; 40t+24t (needs 4 U) never authored | Clean | 4 items: q1 TF (`false`), q2 MC (`cw`), q3 MC (`same` for 5 gears), q4 MC (`more`) — all correct | **PASS** |
| `making/crank-winch-01` | g3-4, g5-6 | Ideal winch `F = W·r/R` (`r=0.5`, `R=2` → `0.25`, `R=4` → `0.125`); `turnsToLift = 6.2832/(2π·0.5) = 2` for both arms; `handPathPerTurn = 2πR` (`12.57` vs `25.13`) | Clean; g5-6 adds `"절반"`; UI record table rounds `0.125` → `0.13` (product bug, Finding #3, not content error) | 5 items (4 g3-4, 5 g5-6): q1 MC (`long`), q2 TF (`false`), q3 MC (`same`), q4 g5-6 MC (`half`), q5 multiSelect MC (`sharpener,reel`) — all correct | **PASS** (content) |
| `making/gear-car-01` | g3-4, g5-6 | Ratios A `1` (`opposite`), B `5` (`opposite`), C `0.2` (`opposite`), D `1` (`same` with idler); speed–force tradeoff; 40t radius 2.625 > wheel 2.5 → run on stand | Clean; `"토크"` only in teacherNote with student wording `"돌리는 힘"` | 5 items (4 g3-4, 5 g5-6): q1 MC (`more`), q2 TF (`false`), q3 g5-6 MC (`three`: 24÷8=3), q4 ordering (`b→a→c`), q5 MC (`heavy`) — all correct | **PASS** |
| `making/pulley-crane-01` | g5-6 | Direct `F=1, rope=10, up`; fixed `F=1, rope=10, down` (direction only); movable `F=(1+0.1)/2=0.55, rope=20, down` (with fixed guide pulley) | Minor: `quiz.q2.feedback.incorrect` contains English `"trial b에서"` (Finding #6) | 5 items: q1 MC (`movable`), q2 TF (`false`), q3 MC (`movable`), q4 MC (`60` cm for 30 cm lift), q5 MC (`fixed`) — all correct | **PASS** (science) |
| `making/rubber-car-01` | g5-6 | Energy chain elastic → motion → heat/sound (energy not lost); saturating `bandEnergy` (`116/178/212/229 U` for 5/10/15/25 winds, slips past 20); `distance = wheelTurns × 2π × 2.5`; speed `3 m ÷ 6 s = 0.5 m/s` | Clean; never `"2배 감으면 2배 멀리"`, never `"에너지가 사라져서"` as fact (distractor only in q3) | 5 items: q1 ordering (`elastic→motion→heat`), q2 TF (`false`), q3 MC (`friction`), q4 MC (`half`: 0.5 m/s), q5 MC (`limit`) — all correct | **PASS** |
| `making/cam-toy-01` | g5-6 | Eccentric disc radius 2.5 U, `hub-0/1/2` → travel `2e` = `0 / 2 / 4` U (`still` / `up-down` / `up-down`), `e(1 − cos φ)`, 1 cycle per shaft turn | Minor: `quiz.q1.feedback.incorrect` contains English `"trial a에서"` (Finding #6) | 5 items: q1 TF (`true`), q2 MC (`two`), q3 MC (`three`: 3×2=6), q4 MC (`one`), q5 MC (`rot-to-updown`) — all correct | **PASS** (science) |

## Visual & Touch inspection
Screenshots captured under `docs/qa/stage3-screenshots/` (1366×768 visuals + 1180×820 touch) and retaken under `docs/qa/stage2-screenshots/`.
- **Passed visually:**
  - `seesaw-d4-rest.png`, `seesaw-d3-midrun.png`: upright red towers pinned twice to `base-plate` rails, level vs right-down seesaw tilt clearly visible, no clipping.
  - `crank-winch-short-rest.png`, `crank-winch-short-midrun.png`, `crank-winch-long-rest.png`: upright towers, rope connects drum tangent to hanging load cup, cup rises cleanly as crank turns, long crank arm clearly 2× short arm.
  - `pulley-crane-fixed-rest.png`, `pulley-crane-fixed-midrun.png`: fixed pulley mounted on upright towers, load cup rises as pull strand lowers (front camera places tower partially in front of cup).
  - `pulley-crane-movable-rest.png`: confirms the movable pulley block hangs cleanly under the fixed pulley at rest (NOT at the origin or inside the plate) — however, rope routing has an X-cross (Finding #4).
  - `strong-bridge-flat-rest.png`, `strong-bridge-flat-midrun.png`, `strong-bridge-truss-rest.png`, `strong-bridge-truss-midrun.png`: flat pinned chain visibly sags into a V under load; king-post truss holds rigid.
  - `docs/qa/stage2-screenshots/1366x768/experiment-record.png`, `assemble.png`: record cards with IV setting lines fit cleanly inside the side panel with no clipping.
- **Failed visually / on touch:** `cam-toy-hub2-rest.png` & `cam-toy-hub2-midrun.png` (Finding #2), `pulley-crane-movable-rest.png` & `midrun.png` (Finding #4), `rubber-car-10w-rest.png` & `midrun.png` (Finding #5), `touch-tower-05-after-beam.png` (Finding #1).

## Findings (most severe first)

### [major] Touch students cannot build an upright 2-pin base-plate tower via tray and attach markers
- **Where:** `src/engine/snap.ts:93`, `src/features/lesson-player/assembly-tools.tsx:93-98`, `src/engine/assembly/reducer.ts:352-359`
- **Evidence:** `tests/e2e/stage3-visuals.spec.ts:140` (`seesaw-01/build-01 @ 1180x820`) fails (`Expected: 8, Received: 7`); screenshots `docs/qa/stage3-screenshots/touch-tower-03-two-pins.png`, `touch-tower-04-beam-markers.png`, `touch-tower-05-after-beam.png`.
- **Expected vs actual:** After placing `base-plate` and two vertical-pair pins (`a-3`, `a2-3`, progress `5/15`), tapping `beam-7` from the tray and tapping the pin attach marker should snap `beam-7` upright onto both pins (`8/15`). Instead, `querySnap` only evaluates `orient = 0`, so `beam-7` snaps horizontally along `+X` hidden behind the base-plate rail onto 1 pin only (`7/15`). Because `PartToolbar` is hidden during tray placement (so touch users cannot pre-rotate), lacks a Z-axis rotation control, and `rotatePart` rotates the entire connected cluster (`base-plate + pins + beam`), a touch student has no way to stand the tower upright in `seesaw-01`, `crank-winch-01`, or `pulley-crane-01`.
- **Suggested owner:** A01 (evaluate `orient ∈ {0, 1, 2, 3}` for revolute snaps in `querySnap` and prefer orientations that create secondary connections `extra.length > 0`, breaking ties by least rotation — this snaps `beam-7` upright onto both pins in a single tap).

### [major] `cam-toy-01` `hub-2`: follower tip floats ~1 U above the cam at rest, and cam disc clips into the floor mid-run
- **Where:** `src/engine/sim/cam.ts:72-77`, `content/labs/making/cam-toy-01.json` (cam shaft mounted on bottom beam `frame-bottom` at `y = 0`)
- **Evidence:** Screenshots `docs/qa/stage3-screenshots/cam-toy-hub2-rest.png` and `docs/qa/stage3-screenshots/cam-toy-hub2-midrun.png`.
- **Expected vs actual:**
  1. The follower tip must touch the cam at rest and while turning for every hub. In `cam-toy-hub2-rest.png`, there is a visible ~1.0 U air gap between the bottom of the gray `axle-8` follower and the orange cam disc. `cam.ts:74` places the follower foot at `center_y + radius` (exact for a wide flat-footed plate), but the rendered follower is a thin vertical rod at `x = onAxis_x`; when the disc center is shifted by `dx = 2` U (`hub-2`), the disc rim directly below the rod is only `sqrt(2.5² − 2²) = 1.5` U above center, leaving a `1.0` U visual gap.
  2. Nothing may clip or sink into the floor. In `cam-toy-hub2-midrun.png`, as the eccentric disc rotates downward (`y = -2 - 2.5 = -4.5` vs static rest lift `+2.5`), the bottom of the orange cam disc sinks into the work-plane floor and is clipped flat.
- **Suggested owner:** A01 (add a flat foot plate to the follower visual or account for contact geometry, and include dynamic sweep clearance or lift so the cam never clips below `y = 0` — coordinate with A03 if the cam axle should sit higher in the frame).

### [major] `crank-winch-01` (g5-6): "시뮬레이션 값 넣기" rounds `forceRatio` `0.125` to `0.13`, mismatching `expected` (`0.125 ± 0`)
- **Where:** `src/features/lesson-player/sim-record.ts:28-30`, `content/labs/making/crank-winch-01.json:676`
- **Evidence:** `tests/e2e/stage3-lessons.spec.ts:90` (`making/crank-winch-01 @ g5-6`) fails: `making/crank-winch-01@g5-6/exp-arm/b/dv-force: got 0.13, expected 0.125 (±0)`.
- **Expected vs actual:** Trial `b` (`긴 손잡이`) expects `dv-force = 0.125` (`tolerance: 0`, `"짐 무게의 1/8, 짧은 손잡이의 절반이에요."`), and `winchModel` outputs exact `0.125`. However `sim-record.ts:29` rounds all numbers to 2 decimal places (`Math.round(n * 100) / 100`), filling `0.13` into the record table so students see `0.25` vs `0.13` (not half). `golden-replay.test.ts` did not catch this because its local `mapOutput` omits `round()` and uses `toBeCloseTo(..., 2)`.
- **Suggested owner:** A02 (round to 3 decimal places in `sim-record.ts`, e.g. `Math.round(n * 1000) / 1000`, which outputs `0.125` while keeping `12.566` / `25.133` within `12.57 ± 0.01` / `25.13 ± 0.01`).

### [major] `pulley-crane-01` movable pulley rope crosses in an "X" between the fixed and movable pulleys
- **Where:** `src/engine/sim/hoist.ts:101-109`
- **Evidence:** Screenshots `docs/qa/stage3-screenshots/pulley-crane-movable-rest.png` and `docs/qa/stage3-screenshots/pulley-crane-movable-midrun.png`.
- **Expected vs actual:** Rope visuals should connect the right anchors without crossing. In `hoist.ts:104-109`, both `under = arc(m, -1)` and `top = arc(fixed, 1)` run from `−side → +side`, so `[anchor, ...under, ...top, hand]` draws a diagonal segment from `+side` of the movable pulley across to `−side` of the fixed pulley, forming an "X" between the pulleys instead of two vertical strands.
- **Suggested owner:** A01 (reverse the arc direction or swap anchor/hand sides so the strand from `+side` of the movable pulley rises vertically to `+side` of the fixed pulley).

### [minor] `rubber-car-01`: red rubber band blends into the red chassis beam, and the car rolls backward behind the top overlay
- **Where:** `src/scene/sim-visuals-layout.ts:7`, `src/engine/sim/rubber.ts:102-108`
- **Evidence:** Screenshots `docs/qa/stage3-screenshots/rubber-car-10w-rest.png`, `docs/qa/stage3-screenshots/rubber-car-10w-midrun.png`, and `rubberCarModel` output (`rear-axle` at `x = 0`, `front-axle` at `x = 10`, `hook` at `[8, 0.35, 0.85]`, `rootOffset` at `t = 0.4s` = `[-9.99, 0, 0]`).
- **Expected vs actual:** The rubber band (`#d94040`) is the same red as `beam-11` (`side-left`) and runs 0.35 U outside its red side face, making it nearly invisible at rest and mid-run. Additionally, `forward = cross(axleAxis, UP) = [-1, 0, 0]` rolls the car toward `rear-axle` (backward relative to the front hook at `hole-9`) and immediately behind the top-left `energy-bar` overlay.
- **Suggested owner:** A01.

### [minor] English `"trial a"` / `"trial b"` in student-facing Korean quiz feedback and stale trial/status notes
- **Where:**
  - `content/labs/making/cam-toy-01.json:869` (`"trial a에서 가운데 구멍일 때..."`)
  - `content/labs/making/pulley-crane-01.json:840` (`"trial b에서 고정도르래와 직접 들기의 힘을 비교해 봐요."`)
  - `content/labs/making/seesaw-01.json:881` (teacherNote references `"trial c"` instead of g3-4's 3rd trial `d5` / `"5칸"`)
  - `docs/making-lab-curriculum.md:616` (still states `"Open (A01): the free movable block rests at the world origin"`, which is already fixed in `hoist.ts:137-143`)
- **Evidence:** Automated scan of all 10 lesson JSONs against CLAUDE.md Rule 6 ("Student-facing text: Korean"). Currently `QuizStepView` renders only `feedback.correct`, so students do not yet see `feedback.incorrect`.
- **Suggested owner:** A03.

## Not verified
- **Real-kit pilot values (🧪):** physical kit measurements (coin counts in `strong-bridge-01`, rolled distances in `rolling-car-01` / `rubber-car-01`, real-kit pin play wobble, spring-scale vs rubber-band force readings in `pulley-crane-01` / `crank-winch-01`).
- **Official 2022 개정 교육과정 codes:** `curriculumLinks[].note` entries still pending official text check (`교육부 고시 제2022-33호`) by a teacher reviewer before moving to `standardCode` / `published`.
- **Real-world photos (`docs/making-lab-curriculum.md` §8):** out of scope for Stage 3 (no licensed photo files referenced yet).
- **Reference-hardware FPS gate (≥ 50 fps laptop / ≥ 30 fps tablet @ 60 parts):** not verifiable under Playwright SwiftShader software WebGL (`#/dev/workspace?perf=60` renders ~60 parts without errors; measure on reference hardware).
