# QA Report — stage4-review
Verdict: FAIL
Scope: Independent verification of Stage 4 (Teacher Presentation Mode) against `docs/development-roadmap.md` Stage 4 acceptance criteria, `docs/stage4-brief.md`, `docs/ui-design-guide.md` §3.7/§3.8/§4/§4.1/§5, and `docs/qa/readability-checklist.md` (R1–R17 measured at 1920×1080 `?present=1` at 100% and 150% scale; H1–H4 marked not verified). Added `tests/e2e/stage4-readability.spec.ts`, `tests/e2e/stage4-presentation.spec.ts`, and 43 screenshots under `docs/qa/stage4-screenshots/`.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — re-run after adding Stage 4 specs) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — re-run after adding Stage 4 specs) |
| `pnpm validate:content` | PASS (`content: 14 files, 1 labs, 10 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (37 test files, 325 tests passed in 8.05s) |
| `pnpm test:coverage` | PASS on retry (37 files, 325 tests passed in 11.32s; overall Lines 86.91%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97%). Note: first run flaked with 5000 ms timeout on `src/app/presentation.test.tsx:32` (Finding #12). |
| `pnpm build` | PASS (`vite build`, 3098 modules in 837ms; initial core JS `index` 47.94 + `vendor-react` 101.57 + `vendor-zod` 26.99 + `rolldown-runtime` 0.44 = **176.94 kB gz**, excluding lazy 3D/route chunks, well within 600 kB budget) |
| `pnpm test:e2e` (Stage 1–3 baseline, pre-Stage 4 specs) | PASS (**67 passed / 67** in 1.9m — full Stage 1–3 regression green) |
| `pnpm exec playwright test tests/e2e/stage4-readability.spec.ts --reporter=list` | FAIL (**3 passed, 10 failed** in 31.5s — R14, R15, R17 pass; R2, R7, R8, R9, R11, R12, R13 and HintCard viewport positioning fail; 43 screenshots saved in `docs/qa/stage4-screenshots/`) |
| `pnpm exec playwright test tests/e2e/stage4-presentation.spec.ts --reporter=list` | FAIL (**10 passed, 3 failed** in 31.1s — full 13-step `gear-car-01` presentation flow, debounce/repeat, student lock/long-press/PIN/Back/`beforeunload`, persistence/resume/corrupt-storage/clear-all, and quality overrides pass; `Esc` topmost overlay order, `+` (`Shift+Equal`) zoom key, and `reducedMotion` camera rendering under `frameloop="demand"` fail) |
| Caption length audit across all 10 lessons × all bands | PASS (`maxLen=69`, 0 captions > 3 lines at 24 chars, 0 captions > 3 lines at 32 chars) |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Fullscreen presentation with teacher control bar, presenter-remote keys, hint/solution reveal, interaction lock, timer, camera preset views, focus-on-part | **unmet** | Core flow (`gear-car-01` g5-6 all 13 steps, 0 `pageerror`s), dock auto-hide (3 s idle) & reappear (pointer/key/focus), remote nav/blank/F5 keys, 250 ms debounce, `e.repeat` rules, student lock (`L`, Back `"선생님께 말씀하세요"`, `beforeunload`, 2 s long-press, PIN), timer countdown to `00:00` overlay, camera popover (6 presets + `"이번 단계 부품 보기"`), `"이 부품 보기"`, and quiz reveal (`S`/`Enter`) work (`tests/e2e/stage4-presentation.spec.ts`, 10/13 pass). Fails on: HintCard positioned off-screen/overlapping dock with `pointer-events-none` (#1), `+` (`Shift+=`) zoom key unbound (#6), camera keys/presets/focus failing to re-render under `reducedMotion` (#7), and `Esc` closing `timer-panel` behind `blank-screen` (#8). |
| Readable from 6 m on a 65" display (min type sizes in `ui-design-guide.md`), verified by checklist | **unmet** | Measured checklist R1–R17 in `tests/e2e/stage4-readability.spec.ts` (4 sampled lessons × 7 step kinds at 100% and 150% scale): R1, R3, R4, R5, R6, R10, R14, R15, R17 pass. **Failed:** R2 (caption renders 39–47 chars/line > 32), R7/R8/R9 (HintCard 14/18 px, TimerPanel heading 20 px, HelpOverlay 18 px, LockBadge 18 px), R11 (4 px / 8 px button gaps in `SimControls` and `PartsTray`), R12 (1.14–2.88:1 border contrast < 3:1), and R13 (high-contrast borders remain 1 px instead of 2 px). Human checks H1–H4 are **not verified** (expected). |
| Teacher preferences and last position persist in localStorage | **met** | Verified in `tests/e2e/stage4-presentation.spec.ts`: font scale (150%) and high contrast persist across reload; `seesaw-01` g3-4 step 6 (`exp-balance`) with trial 2 selected offers `"이어서 하기"` (`resume-banner`, no silent auto-jump) after clearing `sessionStorage` and restores step 6, band `g3-4`, and selected trial on accept; bad JSON and mixed valid/invalid `tw:prefs:v1` hydrate safely keeping valid fields and dropping corrupt ones; Settings → `"저장된 위치와 설정 지우기"` clears positions and prefs; Settings shows shortcut table and `버전 0.1.0`. |
| 3D Quality badge & overrides (`#/dev/workspace?perf=60`) | **met** (with minor notes) | `?quality=low` and `?quality=high` force resolved level on fresh load; `auto` resolves on SwiftShader (`parts 60 · 9–17 fps · low @14` once frames meet the 100 ms gap threshold; SwiftShader FPS recorded as info only, not a gate). See minor findings #9 and #10. |
| Stage 1–3 regression | **met** | 67/67 Stage 1–3 Playwright e2e tests pass (`pnpm test:e2e`). |

### Readability checklist matrix (R1–R17, H1–H4)
| # | Rule | Status | Measured evidence (1920×1080, `?present=1`) |
|---|---|---|---|
| R1 | Caption ≥ 40 px, weight ≥ 500 | **PASS** | `[data-testid="caption"] p` computes ≥ 40 px, weight 700 across all sampled 3D steps (100% & 150%). |
| R2 | Caption ≤ 32 chars/line, ≤ 3 lines | **FAIL** | Rendered line lengths reach **40–47 chars** on 1 line (`gear-car-01/build-01`: 40, `seesaw-01/build-01`: 42, `seesaw-01/exp-balance`: 42, `pulley-crane-01/build-01`: 47 at 100% / 42 at 150%, `pulley-crane-01/exp-pulley`: 39 at 150%). Finding #2. |
| R3 | Caption contrast ≥ 7:1, bg ≥ 90% opaque | **PASS** | `bg-surface/95` (95% alpha), `#14171c` on composited surface > 16:1. |
| R4 | Quiz question ≥ 48 px, weight 700 | **PASS** | `[data-testid="quiz-question"]` ≥ 48 px (`54 px` at 100%), weight 800. |
| R5 | Quiz choice tiles ≥ 28 px, height ≥ 56 px, ①②③④ | **PASS** | Tiles render at `32 px` (`text-[2rem]`), height > 70 px, numbered ①②③④ (or O/X for trueFalse). |
| R6 | Step title 48–56 px, weight 700 | **PASS** | `#step-title` renders `54 px` at 100% (`72 px` at 150% via `3rem`), weight 800. |
| R7 | Open panel body ≥ 28 px | **FAIL** | `HintCard` body `18.0 px`, counter `14.0 px`, button `24.0 px`; `HelpOverlay` (`ShortcutTable`) `18.0 px`; `TimerPanel` title `20.0 px`. Findings #1, #3. |
| R8 | UI labels & buttons ≥ 24 px | **FAIL** | `phase-chip` (32 px), `goal-progress` (24 px), `timer-badge` (24 px), `control-dock` pass; `LockBadge` is **18.0 px**, `TimerPanel h2` is **20.0 px**. Finding #3. |
| R9 | Minimum visible text anywhere ≥ 24 px | **FAIL** | Base steps without open panels pass; opening `HintCard` (14 px / 18 px), `TimerPanel` (20 px), `HelpOverlay` (18 px), `LockBadge` (18 px) breaks floor. `EnergyBar` (14/16 px), `ToastRow` (18 px), `ResumeBanner` (20 px) also lack presentation floors. Findings #1, #3. |
| R10 | Click targets ≥ 56×56 px | **PASS** | All buttons in `control-dock`, quiz, `camera-menu`, `parts-tray`, and `sim-controls` measure ≥ 56×56 px. |
| R11 | Gap between adjacent targets ≥ 12 px | **FAIL** | `control-dock` and quiz action row pass (≥ 12 px); `SimControls` trial `SegmentedControl` buttons have **4.0 px** gap at 100% (**6.0 px** at 150%), `SimControls` `"실행"` <-> `"처음으로"` has **8.0 px**, and `PartsTray` part buttons have **8.0 px**. Finding #4. |
| R12 | Non-caption contrast (text ≥ 4.5:1; UI borders/icons ≥ 3:1) | **FAIL** | All visible text and button icons pass; borders fail: `--color-border` (`#d8dde5`) measures **1.27:1** on `#f5f7fa` (`teacher-controls`, `quiz-tile`) and **1.14:1** on `#e7ebf1` (`parts-tray`, `sim-controls`); `--color-border-strong` (`#8a93a3`) measures **2.88:1** on `#f5f7fa` (`button("다음 문제")`). Finding #5. |
| R13 | High-contrast mode (text ≥ 7:1; borders 2 px) | **FAIL** | Text contrast passes ≥ 7:1 on all sampled steps; `1px` borders remain **1 px** (`teacher-controls`, `parts-tray`, `sim-controls`, `timer-panel`, `camera-menu`). Finding #5. |
| R14 | State not by colour alone | **PASS** | After `S` reveal on `gear-car-01/quiz`, correct tile shows check icon + `"정답"` + solid green border; wrong tiles show cross icon + `"오답"` + dashed border (`quiz-revealed-r14.png`). |
| R15 | Focus ring: 3 px solid, 2 px offset | **PASS** | Verified on `Tab` (`:focus-visible`): `outlineWidth: 3px`, `outlineStyle: solid`, `outlineOffset: 2px`. |
| R16 | 150% scale (`data-scale="150"`) | **FAIL** | No container text clipping/viewport overflow on sampled steps, but R2 (39–42 chars/line), R11 (6 px `SimControls` gap), and R12 (2.88:1 border) still fail at 150%. Also see minor #11 (`SimControls` overlaps 3D car in `gear-car-01-g5-6-experiment-150.png`). |
| R17 | Overlays (Blank ≥ 48 px; Timer at 0 centred & ≥ 96 px) | **PASS** | `[data-testid="blank-screen"]` (`"잠깐! 선생님을 봐요"`) renders ≥ 48 px (`overlay-blank-screen-100.png`); `[data-testid="time-up"]` renders `00:00` centred within ±20 px of (960, 540) at ≥ 96 px (`overlay-time-up-100.png`). |
| H1–H4 | Real 65" display @ 6 m, 3D parts @ 6 m, projector washout, real remote clicker | **not verified** | Requires physical classroom hardware and human inspection. |

## Findings (most severe first)

### [major] Presentation `HintCard` is positioned off-screen at the bottom, overlaps `CaptionBar`/`ControlDock`, blocks clicks, and violates R7/R9 font floors
- Where: `src/features/lesson-player/PlayerPage.tsx:372-377`, `src/features/lesson-player/HintPanel.tsx:16,19`
- Evidence: `tests/e2e/stage4-readability.spec.ts` (`Open panels in presentation`) and screenshot `docs/qa/stage4-screenshots/panel-hint-card-100.png`:
  - `[data-testid="hint-card"]` bounding rect at 1920×1080 is `top=892, bottom=1088` (8 px clipped below viewport), visually overlapping the right side of `[data-testid="caption"]` and the Next (`>`) button in `[data-testid="control-dock"]`.
  - Root cause: `hint-card` (`absolute top-20 right-4`) is mistakenly nested inside the bottom stack `<div className="pointer-events-none absolute inset-x-0 bottom-4 ...">` instead of the full-viewport `PresentationLayout` wrapper, and lacks `pointer-events-auto` (so its `"힌트 2/2"` button cannot receive pointer clicks).
  - Inside `HintList`, `span("힌트 1/2")` (`text-sm`) measures **14.0 px** and hint text `span("톱니바퀴는 두 빔 사이에 와야 해요.")` (`text-lg`) measures **18.0 px**; button `"힌트 2/2"` measures `24.0 px`.
- Expected vs actual: Hint card slides in from the right near `top-20 right-4` of the viewport, is clickable, does not clip or overlap caption/dock, and renders panel body text ≥ 28 px (R7) with no text < 24 px (R9).
- Suggested owner: A02

### [major] Presentation `CaptionBar` wraps at 39–47 characters per line instead of ≤ 32 (R2)
- Where: `src/features/lesson-player/PlayerPage.tsx:381`
- Evidence: `tests/e2e/stage4-readability.spec.ts` (`Range.getClientRects()` per rendered line):
  - `gear-car-01/build-01` (g5-6, 100% & 150%): **40 chars** on line 1 (`"구멍 11개짜리 긴 빔 2개를 구멍이 옆을 보도록 세워서 나란히 놓아요."`, `docs/qa/stage4-screenshots/gear-car-01-g5-6-assemble-100.png`)
  - `seesaw-01/build-01` (g3-4, 100% & 150%): **42 chars** on line 1 (`"바닥판 앞뒤 레일에 짧은 막대를 하나씩 세워요. 막대마다 핀 2개로 꽂아요."`)
  - `seesaw-01/exp-balance` (g3-4, 100% & 150%): **42 chars** on line 1 (`"오른쪽에 추 2개가 있을 때, 왼쪽 추 1개를 어디에 놓아야 수평이 될까요?"`, `docs/qa/stage4-screenshots/seesaw-01-g3-4-experiment-100.png`)
  - `pulley-crane-01/build-01` (g5-6): **47 chars** on line 1 at 100% (`"앞뒤 레일에 짧은 빔을 하나씩 세워요. 빔마다 핀 2개로 레일의 3번 구멍에 꽂아요."`, `docs/qa/stage4-screenshots/pulley-crane-01-g5-6-assemble-100.png`), **42 chars** at 150%
  - `pulley-crane-01/exp-pulley` (g5-6, 150%): **39 chars** on line 1
  - Content strings themselves are already short (all 10 lessons: 0 captions > 3 lines at 24 chars). Because Pretendard glyphs, digits, and spaces average < 1 em wide, `max-w-[32em]` allows 40–47 characters per line; narrowing the CSS max-width (e.g. `max-w-[22em]`–`max-w-[24em]`) enforces ≤ 32 rendered characters while staying ≤ 3 lines.
- Expected vs actual: ≤ 32 characters per rendered caption line (R2); actual 39–47 characters.
- Suggested owner: A02

### [major] Presentation overlays, panels, and chrome violate R7 (≥ 28 px) and R8/R9 (≥ 24 px) text floors
- Where: `src/features/presentation/overlays.tsx:112,205,222`, `src/features/presentation/ShortcutTable.tsx:6`, `src/features/lesson-player/EnergyBar.tsx:17,23`, `src/ui/toast.tsx:11`, `src/features/lesson-player/ResumeBanner.tsx:24`
- Evidence: `tests/e2e/stage4-readability.spec.ts` (`Open panels in presentation`, 1920×1080 100% scale):
  - `[data-testid="timer-panel"] h2("타이머")` (`text-xl`): **20.0 px** (< 24 px). Also visible in `docs/qa/stage4-screenshots/panel-timer-100.png`: `w-[22rem]` wraps `"5분"` and `"10분"` onto two lines in the 4-column preset grid.
  - `[data-testid="shortcut-table"]` (`?` HelpOverlay, `text-lg`): **22 text nodes at 18.0 px** (< 24 px / 28 px).
  - `[data-testid="lock-badge"]` (`text-lg`): **18.0 px** (< 24 px).
  - Code audit also identifies presentation-visible text missing `present:text-2xl`: `EnergyBar` (`text-base` 16 px, `text-sm` 14 px on `rubber-car-01`), `ToastRow` (`text-lg` 18 px), `ResumeBanner` (`text-xl` 20 px).
- Expected vs actual: No visible text < 24 px anywhere in presentation (R8/R9), panel body ≥ 28 px (R7); actual 14–20 px.
- Suggested owner: A02

### [major] Adjacent target gaps below 12 px in presentation `SimControls`, `PartsTray`, `PartToolbar`, and `TimerPanel` (R11)
- Where: `src/ui/segmented-control.tsx:21`, `src/features/lesson-player/experiment.tsx:54`, `src/features/lesson-player/assembly-tools.tsx:61,106`, `src/features/presentation/overlays.tsx:119,126`
- Evidence: `tests/e2e/stage4-readability.spec.ts` box-geometry measurements at 1920×1080:
  - `SimControls` trial `SegmentedControl` (`gap-1`): **4.0 px** gap at 100% scale and **6.0 px** at 150% scale across all 4 sampled experiment steps (e.g. `stable-tower-01/exp-push`, `gear-car-01/exp-gear-pair`, `seesaw-01/exp-balance`, `pulley-crane-01/exp-pulley`).
  - `SimControls` `"실행"` <-> `"처음으로"` (`gap-2`): **8.0 px** gap at 100%.
  - `PartsTray` part buttons (`gap-2`): **8.0 px** gap at 100% (`seesaw-01/build-01`, `pulley-crane-01/build-01`).
  - `PartToolbar` and `TimerPanel` button rows also use `gap-2` (8 px at 100%).
- Expected vs actual: ≥ 12 px gap between adjacent interactive targets in presentation (`present:gap-3`); actual 4.0–8.0 px.
- Suggested owner: A02

### [major] Non-text UI border contrast < 3:1 in normal mode (R12) and borders stay 1 px in high-contrast mode (R13)
- Where: `src/styles/index.css:14-15,26-27,93-108`, `src/features/lesson-player/TeacherControlBar.tsx:19`, `src/features/lesson-player/assembly-tools.tsx:59,106`, `src/features/lesson-player/experiment.tsx:50`, `src/features/lesson-player/steps/QuizStepView.tsx:76`, `src/features/presentation/overlays.tsx:110`, `src/features/lesson-player/CameraMenu.tsx:33`
- Evidence: `tests/e2e/stage4-readability.spec.ts` (R12 & R13):
  - Normal mode R12: `--color-border: #d8dde5` (`rgb(216, 221, 229)`) measures **1.27:1** on `#f5f7fa` (`[data-testid="teacher-controls"]`, `[data-testid="quiz-tile"]`) and **1.14:1** on `#e7ebf1` (`[data-testid="parts-tray"]`, `[data-testid="sim-controls"]`). `--color-border-strong: #8a93a3` (`rgb(138, 147, 163)`) measures **2.88:1** on `#f5f7fa` (`[data-testid="player"] button("다음 문제")`).
  - High-contrast mode R13 (`html[data-contrast="high"]`): `index.css:93-108` changes colour tokens only; computed `borderTopWidth` remains **1 px** on `[data-testid="teacher-controls"]`, `[data-testid="parts-tray"]`, `[data-testid="sim-controls"]`, `[data-testid="timer-panel"]`, and `[data-testid="camera-menu"]`.
- Expected vs actual: UI borders ≥ 3:1 contrast (R12) and 2 px width in high-contrast mode (R13); actual 1.14–2.88:1 and 1 px.
- Suggested owner: A02

### [major] Camera zoom-in shortcut `+` (`Shift+=`) does nothing on standard keyboards
- Where: `src/scene/scene-keys.ts:17-19`, `src/features/lesson-player/keyboard.ts:26`
- Evidence: `tests/e2e/stage4-presentation.spec.ts` (`camera keys in presentation: Q/E orbit, +/- zoom, 0/C reset`): `page.keyboard.press('Shift+Equal')` produces `Buffer.compare(afterMinus, afterShiftPlus) === 0` (no zoom), while `NumpadAdd` and `Minus` zoom as expected. `keyboard.ts:26` maps `code: 'Equal'` → `'='`, so `Shift+=` arrives as `{ key: '=', shiftKey: true }`, which matches none of `scene-keys.ts:17-19` (`'+'`, `Shift+'+'`, unshifted `'='`).
- Expected vs actual: Pressing `+` (`Shift+=`) zooms in on standard keyboards without a numpad; actual is ignored.
- Suggested owner: A01

### [major] With reduced motion enabled, camera keys (`Q/E`, `+/-`, `0/C`), presets, and focus-on-part do not re-render the 3D canvas under `frameloop="demand"`
- Where: `src/scene/Workspace.tsx:53,152,218-232,340`
- Evidence: `tests/e2e/stage4-presentation.spec.ts` (`camera keys still re-render canvas with reducedMotion enabled`): with `motion: 'reduced'` (`animate = false`), pressing `KeyQ` yields `Buffer.compare(initial, afterQ) === 0` on the 3D scene viewport (`SCENE_CLIP`). Calling `controls.current.rotate/dolly/setLookAt/fitToSphere(..., false)` sets `camera-controls`'s `_needsUpdate = true` without dispatching `transitionstart`, so Drei's `<CameraControls>` never triggers `invalidate()` and `useFrame` never runs under `frameloop="demand"`.
- Expected vs actual: Camera keys, presets, and focus immediately cut to the new framing when reduced motion is enabled (`ui-design-guide.md` §10 req 4); actual leaves the frame stale until another event invalidates the canvas.
- Suggested owner: A01

### [major] `Esc` closes `TimerPanel` behind `BlankScreen` instead of closing the visually topmost overlay first
- Where: `src/features/lesson-player/ui-store.ts:35`, `src/features/lesson-player/PlayerPage.tsx:229-234`
- Evidence: `tests/e2e/stage4-presentation.spec.ts` (`overlay, mode, action, and side-panel keys`): opening `TimerPanel` (`T`) then `BlankScreen` (`B`) renders `<BlankScreen />` visually on top (last `z-40` sibling at `PlayerPage.tsx:234`). Pressing `Esc` closes `timerOpen` behind the black screen while `[data-testid="blank-screen"]` stays visible (`Expected: hidden, Received: visible`). `closeTop()` iterates `['timeUp', 'help', 'confirmReset', 'timerOpen', 'spotlight', 'blank']`, inverting the `z-40` stacking order (`blank` > `spotlight` > `timerOpen`).
- Expected vs actual: `Esc` closes the visually topmost overlay (`BlankScreen`) first (`ui-design-guide.md` §4); actual closes hidden `TimerPanel` first.
- Suggested owner: A02

### [minor] Auto quality FPS sampler ignores frames slower than 10 fps (`AUTO_CONTINUOUS_GAP = 0.1 s`)
- Where: `src/scene/quality.ts:34,51`
- Evidence: On `#/dev/workspace?perf=60` under SwiftShader, the badge stayed `parts 60 · 9 fps · high` for > 3.5 s because 9 fps frames (`dt ≈ 0.111 s > 0.1 s`) are discarded as idle gaps by `if (dt > gap || dt <= 0) return null`; it only resolved to `low @14` once frame rate briefly reached ~14 fps (`dt ≈ 0.071 s`).
- Expected vs actual: Continuous animating frames slower than 10 fps should still count toward dropping auto quality to `low` instead of leaving very slow devices stuck at `high`.
- Suggested owner: A01

### [minor] `WorkspaceDemo` reads `?quality=` only once in `useState` initializer
- Where: `src/scene/WorkspaceDemo.tsx:61-64`
- Evidence: Hash-navigating from `#/dev/workspace?perf=60` directly to `#/dev/workspace?perf=60&quality=high` keeps the previous quality (`low @14`) because React Router reuses the mounted component and `useState` does not re-read `window.location.hash`. Fresh navigation / reload works.
- Expected vs actual: Changing `?quality=` in the hash query updates the quality setting without requiring an unmount/reload.
- Suggested owner: A01

### [minor] `SimControls` at 150% font scale occludes the upper half of the 3D assembly on multi-trial experiment steps
- Where: `src/features/lesson-player/WorkspaceHost.tsx:166`, `src/features/lesson-player/experiment.tsx:50`
- Evidence: Screenshot `docs/qa/stage4-screenshots/gear-car-01-g5-6-experiment-150.png`: at 150% scale on 1920×1080, the 4-trial `SimControls` overlay expands vertically from `top-20` over the top half of the 3D gear car.
- Expected vs actual: Keep the 3D workspace clearly visible at 150% scale (e.g. more compact horizontal layout or collapsible experiment bar).
- Suggested owner: A02

### [minor] `src/app/presentation.test.tsx:32` flaked once at 5000 ms under `pnpm test:coverage`
- Where: `src/app/presentation.test.tsx:19,32`
- Evidence: First `pnpm test:coverage` run failed with `TestTimeoutError: Test timed out in 5000ms` on `1…7 jump to the first step of a phase`; immediate retry passed (325/325 in 11.32s). `LOAD = { timeout: 10_000 }` exceeds Vitest's default 5000 ms test timeout.
- Expected vs actual: Pass an explicit timeout (e.g. `15_000`) to lazy-chunk `it(...)` blocks so `test:coverage` does not flake under v8 instrumentation.
- Suggested owner: A02

## Not verified
- **Readability human checks H1–H4 (`docs/qa/readability-checklist.md`):**
  - **H1:** Caption and quiz text readable from 6 m on a real 65" display — **not verified** (requires real display and human viewer).
  - **H2:** 3D parts distinguishable and focus-on-part framing clear from 6 m — **not verified**.
  - **H3:** Classroom projector washout with high contrast on/off — **not verified**.
  - **H4:** Real hardware presenter remote clicker (next, prev, blank, F5 without double-steps) — **not verified** (tested as Playwright keyboard events only).
- **Real Fullscreen API visual presentation:** Headless Chromium does not enter OS fullscreen without a native gesture; `?present=1` layout and `F`/`F5`/`Shift+F5`/`Esc` toggles were verified instead.
- **Reference-hardware 60-part FPS gate (carried from Stage 2):** SwiftShader software WebGL under Playwright measured **9–17 fps** (`low @14`, info only); real laptop/tablet GPU measurement via `#/dev/workspace?perf=60` remains pending.
