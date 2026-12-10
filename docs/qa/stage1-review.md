# QA Report — stage1-review
Verdict: PASS WITH ISSUES
Scope: Independent Stage 1 ("Teacher Classroom Foundation") gate review across build/lint/unit/content/e2e verification, Playwright E2E + visual layout inspection (1920×1080, 1366×768, 1180×820), scientific & Korean pedagogical review of both Making exemplar lessons (`stable-tower-01`, `gear-car-01`), and architectural layer compliance (`docs/architecture.md` §2, §5, §6, §7).

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (exit 0; 0 errors after adding new E2E specs) |
| `pnpm lint` | PASS (exit 0; 0 errors, 0 warnings after adding new E2E specs) |
| `pnpm test` | PASS (exit 0; 8 test files, 44 tests passed; Node emitted benign `THREE_CJS_DEPRECATED` warning from `@react-three/test-renderer`) |
| `pnpm validate:content` | PASS (exit 0; 6 files, 1 lab, 2 lessons, 1 catalog — 0 errors, 10 expected warnings for unwritten lessons) |
| `pnpm validate:content src/content-loader/fixtures/invalid/content` | PASS (exit 1 as expected; 2 errors: `broken-01.json [steps.0.body.0]: Invalid input`, `lab.json: part catalog "kit-parts" not found`) |
| `pnpm build` | PASS (exit 0 in 853ms; `dist/assets/index-*.js` 506.87 kB / **155.34 kB gz** ≤ 250 kB Stage 1 budget; lazy 3D `Workspace-*.js` 971.54 kB / 255.48 kB gz) |
| `pnpm test:e2e` | PASS (exit 0; 21/21 Playwright Chromium/SwiftShader tests passed in 12.7s across `smoke.spec.ts`, `stage1-classroom.spec.ts`, `stage1-screenshots.spec.ts`) |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Vite + React + TS strict builds (`pnpm build`) with zero type errors; lint, Vitest, Playwright smoke in `pnpm verify` | met | `package.json:21` defines `verify`; all 6 constituent checks pass (0 type/lint/unit/content/build/e2e errors). |
| `src/contracts` contains content-schema zod schemas + engine data declarations | met | `src/contracts/index.ts:1-13` exports `ids`, `assembly/*`, `content/*`; imports only `zod`; unit tests pass in `src/contracts/contracts.test.ts`. |
| `pnpm validate:content` validates every file in `content/` and fails on invalid fixture | met | Exits 0 on `content/` (0 errors, 10 expected warnings); exits 1 on `src/content-loader/fixtures/invalid/content` (2 errors). |
| Routes exist: home → lab picker (Making enabled, others "곧 만나요") → lesson list with grade filter (1–5) → overview → player (step nav, deep-linkable URL) → presentation toggle | met | Verified in `tests/e2e/stage1-classroom.spec.ts`: `#/` (1 enabled + 3 `"곧 만나요"`), `#/labs/making?grade=1` (`stable-tower-01` only), `?grade=5` (`gear-car-01` only), overview, player deep link, unknown stepId redirect to first step, `?present=1` toggle. |
| Player renders all non-3D step kinds (intro/observe/explain/quiz/wrapUp) from real content; assemble/experiment hosts A01 `<Workspace>` stub with agreed props | met | Verified in `tests/e2e/stage1-classroom.spec.ts` across all 7 step kinds; `<Workspace>` mounts R3F `<Canvas>` under SwiftShader with 0 `pageerror`s and obeys `architecture.md` §5 + Stage 1 amendments (`WorkspaceStepView`, `WorkspaceProvider`, `registerKeys`). |
| Teacher controls: next/prev (buttons, Arrow/PageUp/PageDown), hint reveal, fullscreen toggle | met | Verified in `tests/e2e/stage1-classroom.spec.ts`: `ArrowRight`, `PageDown`, `ArrowLeft`, `PageUp` change step URL; `H` reveals progressive hint; `F` toggles `?present=1`; `L` enables student lock and blocks step keys. |
| Layout verified at 1920×1080, 1366×768, 1180×820 via Playwright screenshots | met (1 major clipping issue at 1180×820) | 15 screenshots saved under `docs/qa/stage1-screenshots/{1920x1080,1366x768,1180x820}/{home,lesson-list,player-intro,player-assemble,player-quiz}.png` and inspected. Zero document-level horizontal overflow; 1920×1080 and 1366×768 are clean; 1180×820 clips `PhaseStepper` on 13-step `gear-car-01` (Finding #1). |
| Both A03 exemplar lessons (`stable-tower-01`, `gear-car-01`) authored in JSON and validated | met | Both validate with 0 errors; core geometry/physics (6-8-10 triangle, 2D linkage DOF, 8/24/40 gear pitch radii & 3-hole mesh spacing, 1:1 / 5:1 / 1:5 ratios, idler direction, 40t vs `wheel-m` clearance) and 해요체 tone are sound. Minor pedagogical polish items noted in Findings #4–#6. |

## Findings (most severe first)

### [major] `PhaseStepper` in `TopBar` clips active step pill and final step dot at 1180×820 on 13-step lessons
- Where: `src/features/lesson-player/TopBar.tsx:15-45,67-69` (visual evidence: `docs/qa/stage1-screenshots/1180x820/player-quiz.png`)
- Evidence: At `1180×820` (tablet landscape) on `making/gear-car-01` step 12/13 (`quiz`), `PhaseStepper` (`flex min-w-0 items-center gap-1 overflow-x-auto`) overflows its middle flex container between the title and the `3–4학년 | 5–6학년` band selector. The active `"확인 문제"` pill's step dot is sliced in half at the right edge, and step 13 (`마무리`) is completely clipped out of view with no auto-scroll to the active step.
- Expected vs actual: Expected all 13 step indicators (or at minimum the active step scrolled cleanly into view with an overflow cue / tighter dot sizing) to remain unclipped at `1180×820`. Actual: the active step dot is visually truncated and step 13 is hidden.
- Suggested owner: A02

### [minor] Student mode (`L`) leaves `TopBar` navigation controls accessible in non-presentation mode
- Where: `src/features/lesson-player/PlayerPage.tsx:148-163`
- Evidence: When `session.locked` is `true` in normal (non-`?present=1`) mode, `TeacherControlBar` is replaced by `<LockBadge />` and keyboard step shortcuts are blocked, but `<TopBar />` remains mounted with active links/buttons for back-to-overview, `PhaseStepper` step jumping, grade band switcher, presentation toggle, and `/settings`.
- Expected vs actual: `docs/ui-design-guide.md` §4.1 states that student mode hides next/prev, solution, reset, settings, and navigation. (In `?present=1` mode there is no `TopBar`, so locking works as specified there.)
- Suggested owner: A02

### [minor] Bidirectional layer dependency between `src/features` and `src/app`
- Where: `eslint.config.js:19-20`, `src/app/routes.tsx:2`, `src/features/lab-picker/LabPickerPage.tsx:5` (and 6 other files under `src/features/` importing `@/app`)
- Evidence: `src/contracts`, `src/engine`, `src/content-loader`, `src/scene`, and `src/ui` strictly obey `docs/architecture.md` §2 (verified by import scan and `pnpm lint`: `src/engine` imports only `@/contracts` and `zustand/vanilla`; `src/scene` never imports `content-loader`, `features`, `app`, `ui`, or `react-router`, and installs no global key listeners). However, `eslint.config.js` permits both `app -> features` and `features -> app` because `prefs-store` and `useContent` live in `src/app` and are re-exported from the same `@/app` barrel as `routes`.
- Expected vs actual: `docs/architecture.md` §2 specifies an acyclic stack (`features` imports layers above it + `ui`, and `app` sits above `features`). Either extract shared app state/context into a non-cyclic module or document the `features -> app` exception in `architecture.md` §2.
- Suggested owner: Leader

### [minor] `gear-car-01.json` quiz item `q5` references a `g5-6`-only finger-brake test in feedback shown to `g3-4`
- Where: `content/labs/making/gear-car-01.json:574-593` (specifically `steps[11].items[4].feedback.incorrect` at line 586) vs `steps[9]` lines `335,349,448,452`
- Evidence: `q5` has no `bands` filter, so `g3-4` students see it, and its `feedback.incorrect` says `"B 모양에서 친구가 바퀴를 살짝 누를 때 크랭크를 돌려 본 느낌을 떠올려 봐요."` Yet in `exp-gear-pair`, `dv-effort` (line 335), `controlled[3]` (line 349), `hints[2]` (line 448), and `teacherNotes[1]` (line 452) all restrict the finger-brake test to `g5-6` (and `quiz.teacherNotes[0]` at line 597 notes that `g3-4` classes may not have run it).
- Expected vs actual: Expected `q5.feedback.incorrect` to provide a `g3-4` `GText` variant that does not assume the student ran the `g5-6`-only finger-brake trial (or restrict `q5` to `g5-6`). Actual: `g3-4` sees a prompt to recall a test they were not asked to perform.
- Suggested owner: A03

### [minor] `stable-tower-01.json` uses 4th-grade math term `"대각선"` throughout `g1-2` text while restricting its glossary entry to `g3-4`
- Where: `content/labs/making/stable-tower-01.json:11,21,22,256,316,329,354,368,379,439`
- Evidence: `"대각선"` appears in `summary.g1-2`, `objectives[0..1]`, `steps[6].trials[1].instruction.g1-2`, `steps[7].body[1].g1-2`, `steps[8]` (`q1`/`q2`/`q3`), and `steps[9].takeaways[1]`, whereas `steps[7].keyTerms[0]` (`"대각선"`) is gated to `"bands": ["g3-4"]` (line 329). In the Korean 2022 elementary math curriculum, `"대각선"` is formally introduced in grade 4.
- Expected vs actual: Expected either a `g1-2`-accessible inline gloss on first use (e.g. `"비스듬히 가로지르는 막대(대각선)"`) or a `g1-2` glossary entry in `keyTerms`. Actual: `g1-2` students encounter the term repeatedly without an on-screen definition.
- Suggested owner: A03

### [minor] `gear-car-01.json` glossary slightly conflates `"비"` and `"비율"`, and bicycle example omits chain-direction caveat
- Where: `content/labs/making/gear-car-01.json:487` (`steps[10].keyTerms[1]`) and `493-494` (`steps[10].realWorld[0]`)
- Evidence: `keyTerms[1]` defines `"톱니 수의 비"` as `"두 톱니바퀴의 톱니 개수를 나눗셈으로 비교한 것"`. In Korean elementary math (5–6학년군 비와 비율), `"비"` expresses the relationship $a:b$ whereas the quotient $a \div b$ is `"비율"`. Separately, `realWorld[0]` introduces bicycles right after teaching that meshed gears rotate in opposite directions (`steps[10].body[3..4]`), without noting for teachers that bicycle sprockets connected by a chain rotate in the *same* direction (unlike directly meshed gears).
- Expected vs actual: Expected `"톱니 수의 비(비율)"` or aligned wording matching 2022 math terminology, and a brief teacher note clarifying chain drive direction vs direct gear mesh.
- Suggested owner: A03

### [minor] `compileAssembly` skeleton does not yet accept/append `goalOverride`
- Where: `src/content-loader/compile-assembly.ts:17-47` vs `docs/architecture.md` §4 (`goalOverride?: StepGoal[] ──► APPENDED to compiled goals`) and `content/labs/making/gear-car-01.json:239-241`
- Evidence: `compileAssembly` compiles `addParts` and `connections` into `solution` and `goals`, but has no parameter for `goalOverride` (which `gear-car-01.json` already authors on `build-05` for `{ kind: "meshes", ... }`).
- Expected vs actual: Acceptable as a Stage 1 skeleton (L3), but must be wired when Stage 2 golden replay lands.
- Suggested owner: Leader

### [minor] Vite production build reports uncompressed chunk > 500 kB for main bundle
- Where: `pnpm build` output (`dist/assets/index-*.js`: 506.87 kB uncompressed / 155.34 kB gz)
- Evidence: Gzip size (155.34 kB) is well within the Stage 1 budget (≤ 250 kB gz), and the 3D `Workspace` chunk (971.54 kB / 255.48 kB gz) is properly lazy-loaded, but Vite emits a `> 500 kB` chunk warning on `index`.
- Expected vs actual: Non-blocking now; monitor chunk splitting (e.g., vendor chunking for `react`/`zod`) in Stage 2–3 before initial JS grows.
- Suggested owner: Leader

## Not verified
- Real physical classroom kit dimensions/clearances (catalog/lesson values remain flagged as unverified against a physical kit per `docs/stage0-contract.md` Q1).
- Cross-browser E2E on WebKit and Firefox, and real-hardware touch / fullscreen / projector contrast checks (Playwright config currently runs headless Chromium with SwiftShader; full cross-browser & hardware matrix is scheduled for Stage 6).
- `pnpm verify` as a single chained invocation (each of the 6 constituent scripts was run and passed individually; `pnpm test:e2e` requires loopback port binding for `vite preview` on port 4173).
- Real 3D assembly interaction, snap/collision, undo/redo, and kinematic simulation outputs (Stage 1 3D engine is an intentional stub; verified only that `<Workspace>` mounts without errors).
