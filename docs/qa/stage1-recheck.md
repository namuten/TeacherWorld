# QA Report — stage1-recheck
Verdict: PASS
Scope: Independent verification of all 8 findings from `docs/qa/stage1-review.md`, plus CR-4 (`CameraPresetId` contract/validation/scene) and A01 3D visual updates (`#e7ebf1` work plane, projector grid, `contrast` wiring, camera presets), with regenerated 3-viewport Playwright screenshots and new E2E regression assertions.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (exit 0; 0 errors after E2E updates) |
| `pnpm lint` | PASS (exit 0; 0 errors, 0 warnings after E2E updates) |
| `pnpm test` | PASS (exit 0; 9 test files, 49 tests passed; benign `THREE_CJS_DEPRECATED` warning from `@react-three/test-renderer`) |
| `pnpm validate:content` | PASS (exit 0; 6 files, 1 lab, 2 lessons, 1 catalog — 0 errors, 10 expected warnings for unwritten lessons) |
| `pnpm validate:content src/content-loader/fixtures/invalid/content` | PASS (exit 1 as expected; 2 errors: `broken-01.json [steps.0.body.0]: Invalid input`, `lab.json: part catalog "kit-parts" not found`) |
| `pnpm build` | PASS (exit 0 in 829ms; `dist/assets/index-CX1M05h3.js` 508.26 kB / **155.07 kB gz** ≤ 250 kB Stage 1 budget; lazy `Workspace-B6tBGWzx.js` 971.93 kB / 255.66 kB gz; non-blocking >500 kB chunk warning only) |
| `pnpm test:e2e` | PASS (exit 0; 23/23 Playwright Chromium/SwiftShader tests passed in 13.0s, including 2 new tests for Fixes #1 and #2 and 15 regenerated screenshots) |

## Previous findings verification (`docs/qa/stage1-review.md`)
| # | Previous finding | Status | Evidence |
|---|---|---|---|
| 1 | [major] `PhaseStepper` clipping at 1180×820 (A02) | **fixed** | `src/features/lesson-player/TopBar.tsx:16-80` collapses inactive phases to a single dot below `xl` (1280px), scrolls `[aria-current="step"]` into view (`inline: 'center'`), and applies horizontal edge-fade masks. Verified by new E2E test (`tests/e2e/stage1-classroom.spec.ts:184-217`: checks `quiz`, `wrap`, and `build-07` on 13-step `gear-car-01` at 1180×820 — active step button/dot inside `phase-stepper` box, 7 visible buttons on `quiz`) and visual inspection of regenerated `docs/qa/stage1-screenshots/1180x820/player-quiz.png`. |
| 2 | [minor] Student mode `TopBar` accessible while locked (A02) | **fixed** | `src/features/lesson-player/TopBar.tsx:92-130` hides back link, band switcher, help, presentation, and settings links when `locked`, and disables all `PhaseStepper` buttons (`disabled={locked}`). `src/features/lesson-player/PlayerPage.tsx:192-193,233,278` removes the `교사용` tab (redirecting away if active) and omits `onReveal` in `HintList`. Verified by new E2E test (`tests/e2e/stage1-classroom.spec.ts:219-269`). One small edge case remains when a timer is active (see Finding below). |
| 3 | [minor] `features` → `app` cycle (A02 + Leader) | **fixed** | Shared `prefs-store`, `content`, and `use-document-prefs` moved to `src/features/shared/` and re-exported from `src/features/index.ts:13-15`. `src/app/index.ts:1-4` exports only `App`, `routes`, `PageFallback`. `eslint.config.js:19` restricts `features` to `['contracts', 'content-loader', 'engine', 'scene', 'ui']` (forbidding `@/app`). `grep -rn "@/app" src/features/` finds 0 imports; `pnpm lint` passes. |
| 4 | [minor] `gear-car-01` `q5` feedback references `g5-6`-only finger-brake test for `g3-4` (A03) | **fixed** | `content/labs/making/gear-car-01.json:590-593` splits `q5.feedback.incorrect` by band: `g3-4` now reads `"선생님이 보여 준 B 모양을 떠올려 봐요. 바퀴가 빨리 돌 때 크랭크 돌리기가 어땠나요?"` (aligning with `teacherNotes[0]` at line 604), while `g5-6` keeps the finger-brake prompt. |
| 5 | [minor] `"대각선"` used in `g1-2` without definition (A03) | **fixed** | `content/labs/making/stable-tower-01.json` introduces `"대각선 막대"` inline on first build (`line 256`: `"한 모서리에서 반대쪽 모서리까지 걸쳐요. 이 막대를 대각선 막대라고 해요."`), glosses the variable label (`line 208`: `"대각선 막대(비스듬히 걸친 막대)"`), adds a `g1-2` `keyTerms` entry (`line 329`: `"대각선 막대"`), and adds a `g1-2` teacher note (`line 339`) instructing teachers to use it as a part name rather than a 4th-grade geometry term. |
| 6 | [minor] `gear-car-01` `비`/`비율` conflation + bicycle chain-drive caveat (A03) | **fixed** | `content/labs/making/gear-car-01.json:487` rewords `keyTerms[1]` (`"톱니 수의 비"`) to `"두 톱니바퀴의 톱니 수를 40 : 8처럼 기호 :를 써서 나타내어 비교한 것"`. Line 491 adds a `g5-6` teacher note distinguishing `비` (`40 : 8`) from `비율` (`40 ÷ 8 = 5`), and line 492 adds a `misconception` (`mc-gear-same-direction`) teacher note clarifying that bicycle chain-linked sprockets turn in the same direction unlike directly meshed gears. |
| 7 | [minor] `compileAssembly` did not accept/append `goalOverride` (Leader) | **fixed** | `src/content-loader/compile-assembly.ts:17-22,51-52` accepts `goalOverride: readonly StepGoal[] = []` and appends it via `goals.push(...goalOverride)` without replacing compiled `hasPart`/`connected` goals (CR-3). Covered by unit test in `src/content-loader/content-loader.test.ts:82-84`. |
| 8 | [minor] >500 kB chunk warning on main bundle (Leader) | **deferred (verified)** | Still a non-blocking warning only (`index-CX1M05h3.js`: 508.26 kB uncompressed / **155.07 kB gz** ≤ 250 kB Stage 1 budget; lazy `Workspace-B6tBGWzx.js`: 971.93 kB / 255.66 kB gz). Deferred to Stage 2. |

## Acceptance criteria (Stage 1 + new items)
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Stage 1 core gates (build, typecheck, lint, unit, content validation, routes, step kinds, teacher controls, e2e) | met | All 6 checks pass with 0 errors (`pnpm test`: 49/49; `pnpm test:e2e`: 23/23); all Stage 1 acceptance criteria from `docs/development-roadmap.md` satisfied. |
| Layout verified at 1920×1080, 1366×768, 1180×820 via regenerated screenshots | met | 15 screenshots overwritten under `docs/qa/stage1-screenshots/{1920x1080,1366x768,1180x820}/` and inspected. Zero horizontal overflow; `PhaseStepper` is clean and unclipped at all 3 viewports (including 13-step `gear-car-01` at 1180×820). |
| CR-4: `CameraPresetId` enum in `src/contracts`, validated in content, all 7 presets in `src/scene/camera-presets.ts` | met | `src/contracts/assembly/geometry.ts:13` defines `CameraPresetId` (`overview`, `front`, `top`, `side-left`, `side-right`, `back`, `iso`); `src/contracts/content/steps.ts:67` validates `AssemblyStepGoal.camera` against it (`contracts.test.ts:72-78` rejects unknown `'side'`); `src/scene/camera-presets.ts:31-39` implements all 7 with `Record<CameraPresetId, CameraPose>` (`camera-presets.test.ts:11-29` verifies all 7, `iso === overview`, `overview` 35°, `top` 70°); `src/features/lesson-player/workspace-view.ts:11` maps directly via `CameraPresetId`. |
| 3D visuals (A01): `#e7ebf1` background/plane, stronger projector grid, `contrast` prop wired, `overview` 35° / `top` ≈ 70° | met | `src/scene/WorkspaceScene.tsx:14-43` uses `GROUND = '#e7ebf1'` (matching `--color-viewport-bg` in `src/styles/index.css:36`) for background, fog, and unlit work plane; projector-tuned `GRID` (`normal` + `high`) wired from `usePrefsStore((s) => s.highContrast)` via `src/features/lesson-player/WorkspaceHost.tsx:28,102` → `src/scene/Workspace.tsx:25,125`. Inspected regenerated `player-assemble.png` at 1920×1080, 1366×768, and 1180×820: seamless light neutral backdrop, crisp 1 U cell + 4 U section lines clearly distinguishable without visual clutter, good contrast for future 3D parts. |

## Findings (most severe first)

### [minor] Active `TimerBadge` remains clickable while student mode is locked
- Where: `src/features/lesson-player/TopBar.tsx:114` and `src/features/lesson-player/PlayerPage.tsx:266`
- Evidence: Both `TopBar` and `PresentationLayout` render `<TimerBadge onClick={controls.toggleTimer} />` unconditionally. When no timer is running `TimerBadge` returns `null`, but if a teacher starts a timer and then locks student mode (`L`), tapping the countdown badge still opens `TimerPanel` (allowing pause/reset/preset edits).
- Expected vs actual: Expected the countdown to stay visible as read-only (non-interactive) while `locked` is `true`, preventing students from opening `TimerPanel`. Actual: clicking `TimerBadge` toggles `TimerPanel` even when locked.
- Suggested owner: A02

### [minor] Uncompressed main chunk > 500 kB warning (deferred to Stage 2)
- Where: `pnpm build` output (`dist/assets/index-CX1M05h3.js`: 508.26 kB uncompressed / 155.07 kB gz)
- Evidence: Gzip size (155.07 kB) is well within the Stage 1 budget (≤ 250 kB gz), and 3D `Workspace` (971.93 kB / 255.66 kB gz) is lazy-loaded. Tracked for vendor chunking in Stage 2.
- Expected vs actual: Non-blocking warning only; acceptable for Stage 1 gate.
- Suggested owner: Leader

## Not verified
- Visual inspection of high-contrast 3D grid rendering (`contrast="high"`) in a live browser screenshot (code wiring `WorkspaceHost` → `Workspace` → `WorkspaceScene` verified by inspection and typecheck; `WorkspaceScene.test.tsx` tests default contrast only).
- Real physical classroom kit dimensions/clearances (catalog/lesson values remain unverified against physical kit per `docs/stage0-contract.md` Q1).
- Cross-browser E2E on WebKit/Firefox and real-hardware touch/projector tests (scheduled for Stage 6).
- `pnpm verify` as a single chained invocation (all 6 constituent commands were run and passed individually; `pnpm test:e2e` required loopback port binding on port 4173 outside the default sandbox).
