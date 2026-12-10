# QA Report — stage4-recheck
Verdict: PASS
Scope: Independent re-verification of all 12 findings (8 major, 4 minor) from `docs/qa/stage4-review.md`, updated WCAG 1.4.11 R12 readability checks (R1–R17 at 100% and 150% scale on 1920×1080 `?present=1`), visual inspection of retaken screenshots in `docs/qa/stage4-screenshots/`, investigation of the Leader's `stage2-engine.spec.ts:263` flake, and two full Stage 1–4 Playwright regression passes.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — initial and re-run after E2E spec edits) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — initial and re-run after E2E spec edits) |
| `pnpm validate:content` | PASS (`content: 14 files, 1 labs, 10 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (39 test files, 336 tests passed in 7.48 s) |
| `pnpm test:coverage` | PASS on first run (39 test files, 336 tests passed in 10.85 s, 0 flakes; overall Lines 88.26%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97%; `src/scene/camera-api.ts` 100%, `src/scene/quality.ts` 100%) |
| `pnpm build` | PASS (`vite build`, 3099 modules in 796 ms; initial core JS `index` 48.10 + `vendor-react` 101.57 + `vendor-zod` 26.99 + `rolldown-runtime` 0.44 = **177.10 kB gz**, excluding lazy 3D/route chunks, within 600 kB budget) |
| `pnpm exec playwright test tests/e2e/stage4-readability.spec.ts tests/e2e/stage4-presentation.spec.ts --reporter=list` | PASS (**29 passed / 29** in 37.0 s) |
| `pnpm test:e2e` (Run 1 of 2) | PASS (**96 passed / 96** in 2.3 m — Stage 1–4 full suite, 0 failures) |
| `pnpm test:e2e` (Run 2 of 2) | PASS (**96 passed / 96** in 2.3 m — Stage 1–4 full suite, 0 failures) |
| `pnpm exec playwright test tests/e2e/stage2-engine.spec.ts -g "student lock \(L\) blocks assembly" --repeat-each=10 --workers=6 --reporter=list` | PASS (**10 passed / 10** in 22.0 s under 6-worker parallel stress) |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Fullscreen presentation with teacher control bar, presenter-remote keys, hint/solution reveal, interaction lock, timer, camera preset views, focus-on-part | **met** | `tests/e2e/stage4-presentation.spec.ts` (14/14 pass) and `tests/e2e/stage4-readability.spec.ts` (15/15 pass): full 13-step `gear-car-01` presentation flow (0 `pageerror`s), ControlDock auto-hide/reappear, remote nav/debounce/`e.repeat`, `HintCard` top-right & clickable, `Shift+=`/`Shift+-`/`NumpadAdd`/`NumpadSubtract` zoom, reduced-motion camera repaint (`Q`, `-`, `0`, preset `"위"`, focus `"이 부품 보기"`), `OVERLAY_STACK` topmost-first `Esc` order (`blank-screen` → `spotlight` → `timer-panel`), compact `SimControls` A/B/C/D trial buttons with visible selected name and full accessible names, student lock/long-press/PIN/Back/`beforeunload`, and timer countdown to `00:00`. |
| Readable from 6 m on a 65" display (min type sizes in `ui-design-guide.md`), verified by checklist | **met** (measured R1–R17); **not verified** (human H1–H4) | Every measured check **R1–R17** passes at both 100% and 150% scale in `tests/e2e/stage4-readability.spec.ts` across all 4 sampled lessons × 7 step kinds plus all open panels/overlays (`HintCard`, `TimerPanel`, `CameraMenu`, `HelpOverlay`, `PartToolbar`, `LockBadge`, `Toast`, `EnergyBar`, `ResumeBanner`, `PinDialog`) and exhaustive 77-caption R2 audit. Human checks H1–H4 remain **not verified**. |
| Teacher preferences and last position persist in localStorage | **met** | Verified in `tests/e2e/stage4-presentation.spec.ts`: font scale (150%) & high contrast survive reload; `seesaw-01` g3-4 step 6 + trial selection triggers `"이어서 하기"` banner (no auto-jump) and restores step/band/trial; corrupt JSON & mixed invalid fields hydrate safely; Settings `"저장된 위치와 설정 지우기"` clears all. |
| 3D Quality badge & overrides (`#/dev/workspace?perf=60`) | **met** | `auto` resolves to `low @13` (`parts 60 · 11 fps · low @13` under SwiftShader, info only) using `AUTO_ANIMATING_GAP = 0.5`; direct `hashchange` updates `?quality=high` → `high @13` and `?quality=low` → `low @13` without unmounting (`tests/e2e/stage4-presentation.spec.ts`). |
| Stage 1–3 regression | **met** | All Stage 1–3 tests (67/67) passed in both full `pnpm test:e2e` runs (96/96 twice); `stage2-engine.spec.ts:263` passed 12/12 runs (2 full runs + 10× parallel stress). |

### Verification of previous stage4-review findings (12 / 12 fixed)
| # | Original finding | Owner | Status | Verification evidence |
|---|---|---|---|---|
| 1 | [major] `HintCard` off-screen / overlapping dock / unclickable / 14–18 px | A02 | **FIXED** | `src/features/lesson-player/PlayerPage.tsx:390-394`, `src/features/lesson-player/HintPanel.tsx:11-30`. Sits in full-viewport layer (`top-24 right-4`), `pointer-events-auto`, does not reach caption or dock, all text ≥ 28 px (`present:text-[1.75rem]`), clicking `"힌트 2/2"` reveals 2nd hint (`stage4-readability.spec.ts`, `docs/qa/stage4-screenshots/panel-hint-card-100.png`). |
| 2 | [major] `CaptionBar` wraps at 39–47 chars/line (R2) | A02 | **FIXED** | `src/features/lesson-player/PlayerPage.tsx:400` (`max-w-[22em] ... text-balance break-keep`). All 4 sampled lessons pass at 100% & 150%; exhaustive Playwright `Range.getClientRects()` audit across all 77 `(lesson, gradeBand, assemble|experiment step)` captions in all 10 lessons measured worst line = **32 chars**, max **3 lines** at both 100% and 150% (`making/pulley-crane-01/g5-6/build-03`: `"짧은 축에 도르래를 끼우고, 짧은 빔(구멍 7개)의 1번"` (31) / `"구멍을 같은 축에 꿰어요. 빔의 7번 구멍에 추를 꽂아요."` (32)). Retaken captions visually confirmed. |
| 3 | [major] Presentation overlays/panels/chrome violate R7/R8/R9 text floors | A02 | **FIXED** | `overlays.tsx:110,112,205,222,280,298`, `ShortcutTable.tsx:6`, `misc.tsx:6`, `ResumeBanner.tsx:24`, `EnergyBar.tsx:17,23`, `toast.tsx:11`, `index.css:7`. Verified in `stage4-readability.spec.ts`: `TimerPanel` heading 28 px & presets `"1분"`/`"3분"`/`"5분"`/`"10분"` single-line (`present:w-[32rem]`, `panel-timer-100.png`); `ShortcutTable` body `td` 28 px & `<kbd>` 24 px (`panel-help-overlay-100.png`); `ResumeBanner` 28 px; `LockBadge`, `PinDialog`, `EnergyBar` (`rubber-car-01/exp-winds`), and `Toast` outside player root (`"선생님께 말씀하세요"`) all ≥ 24 px. |
| 4 | [major] Adjacent target gaps < 12 px (R11) | A02 | **FIXED** | `present:gap-3` added in `segmented-control.tsx:23`, `experiment.tsx:70`, `assembly-tools.tsx:61,106`, `overlays.tsx:119,126`. Verified ≥ 12 px across `control-dock`, `quiz`, `parts-tray`, `part-toolbar`, `sim-controls`, and `timer-panel` at 100% and 150%. |
| 5 | [major] Border contrast < 3:1 (R12) & 1 px high-contrast borders (R13) | A02 | **FIXED** | `--color-border-strong: #737c8b` (`src/styles/index.css:28`, ≥ 3.52:1 on `#e7ebf1` through 4.21:1 on `#ffffff`); `:root[data-contrast='high'] .border*` sets `2px` (`src/styles/index.css:112-116`). All checked R12 control borders pass ≥ 3:1 and all R13 high-contrast borders measure ≥ 2 px (`high-contrast-gear-car-01-assemble-100.png`, `high-contrast-gear-car-01-quiz-100.png`). |
| 6 | [major] Camera zoom-in `+` (`Shift+=`) unbound | A01 | **FIXED** | `src/scene/scene-keys.ts:21-24` adds `shift: true` bindings for `=` and `-`. Verified in `src/scene/scene-keys.test.ts` and `stage4-presentation.spec.ts` (`Minus`, `Shift+Minus`, `Shift+Equal`, `NumpadAdd`, `NumpadSubtract` all zoom and re-render canvas). |
| 7 | [major] Reduced-motion camera ops stale under `frameloop="demand"` | A01 | **FIXED** | New `src/scene/camera-api.ts:34-39` calls `d.invalidate()` after every operation (100% coverage in `camera-api.test.ts`). Verified in `stage4-presentation.spec.ts` with `motion: 'reduced'`: `KeyQ`, `Minus`, `Digit0`, camera preset `"위"`, and focus `"이 부품 보기"` all re-render canvas. |
| 8 | [major] `Esc` closes `TimerPanel` behind `BlankScreen` | A02 | **FIXED** | Single `OVERLAY_STACK` (`src/features/lesson-player/ui-store.ts:11`) drives both Esc `closeTop()` (top-down) and `PlayerPage.tsx:250` render order (reversed bottom-up). Verified in `stage4-presentation.spec.ts`: opening `T` → `Z` → `B`, consecutive `Esc` presses close `blank-screen` → `spotlight` → `timer-panel`. |
| 9 | [minor] Auto quality sampler ignores frames < 10 fps | A01 | **FIXED** | `src/scene/quality.ts:40,54-63` (`AUTO_ANIMATING_GAP = 0.5`) paired with `Workspace.tsx:80-83` (`isAnimating()`). 100% coverage; resolves reliably to `low @13` under SwiftShader. |
| 10 | [minor] `WorkspaceDemo` reads `?quality=` only once | A01 | **FIXED** | `src/scene/WorkspaceDemo.tsx:69-77` listens on `hashchange` and `popstate`. Verified via direct `window.location.hash` updates (`auto` → `high` → `low`) without unmount. |
| 11 | [minor] `SimControls` occludes 3D car at 150% on multi-trial steps | A02 | **FIXED** | `src/features/lesson-player/experiment.tsx:49-66` (compact `A`/`B`/`C`/`D` buttons + `ariaLabel` + visible `[data-testid="trial-name"]` for 3+ trials) and `WorkspaceHost.tsx:168-171` (full-width row `inset-x-4 top-20`). Verified in `stage4-presentation.spec.ts` (`simBox` bottom < 360 px at 150%, accessible names & live trial-name updates) and screenshots `gear-car-01-g5-6-experiment-100.png` & `gear-car-01-g5-6-experiment-150.png` (3D gear car clearly visible). |
| 12 | [minor] `src/app/presentation.test.tsx` flaked at 5000 ms under coverage | A02 | **FIXED** | `src/app/presentation.test.tsx:21,33,92,142,188` sets `SLOW = 20_000` on lazy-chunk describe blocks. `pnpm test:coverage` passed 336/336 on first try in 10.85 s. |

### Readability checklist matrix (R1–R17, H1–H4)
| # | Rule | Status | Measured evidence (1920×1080, `?present=1`) |
|---|---|---|---|
| R1 | Caption ≥ 40 px, weight ≥ 500 | **PASS** | `[data-testid="caption"] p` ≥ 40 px, weight 700 across all sampled 3D steps (100% & 150%). |
| R2 | Caption ≤ 32 chars/line, ≤ 3 lines | **PASS** | Sampled 4 lessons + exhaustive 77-caption audit: worst rendered line **32 chars**, max **3 lines** at both 100% and 150%. |
| R3 | Caption contrast ≥ 7:1, bg ≥ 90% opaque | **PASS** | `bg-surface/95` (95% alpha), `#14171c` on composited surface > 16:1. |
| R4 | Quiz question ≥ 48 px, weight 700 | **PASS** | `[data-testid="quiz-question"]` ≥ 48 px, weight 800. |
| R5 | Quiz choice tiles ≥ 28 px, height ≥ 56 px, ①②③④ | **PASS** | Tiles ≥ 28 px (`32 px`), height > 70 px, numbered ①②③④ (O/X for trueFalse). |
| R6 | Step title 48–56 px, weight 700 | **PASS** | `#step-title` 54 px at 100% (72 px at 150%), weight 800. |
| R7 | Open panel body ≥ 28 px | **PASS** | `HintCard` (28 px), `TimerPanel` heading (28 px), `ShortcutTable` body cells (28 px), `ResumeBanner` prompt (28 px). |
| R8 | UI labels & buttons ≥ 24 px | **PASS** | `phase-chip`, `goal-progress`, `timer-badge`, `control-dock`, `camera-menu`, `part-toolbar`, `lock-badge`, `sim-controls` all ≥ 24 px. |
| R9 | Minimum visible text anywhere ≥ 24 px | **PASS** | Full visible text-node walk passes across all 4 sampled lessons × 7 step kinds (100% & 150%), plus `HintCard`, `TimerPanel`, `CameraMenu`, `HelpOverlay`, `PartToolbar`, `LockBadge`, `Toast`, `EnergyBar`, `ResumeBanner`, and `PinDialog`. |
| R10 | Click targets ≥ 56×56 px | **PASS** | All buttons in `control-dock`, `quiz`, `camera-menu`, `parts-tray`, `part-toolbar`, and `sim-controls` ≥ 56×56 px. |
| R11 | Gap between adjacent targets ≥ 12 px | **PASS** | All adjacent button gaps ≥ 12 px (`present:gap-3`) in `control-dock`, `quiz`, `parts-tray`, `part-toolbar`, `sim-controls`, and `timer-panel` at 100% and 150%. |
| R12 | Non-caption contrast (text ≥ 4.5:1; icons & control borders ≥ 3:1, WCAG 1.4.11) | **PASS** | Text ≥ 4.5:1, enabled button icons ≥ 3:1. **Exact R12 bordered elements checked** in `tests/e2e/stage4-readability.spec.ts:464-482`: `button`, `input`, `select`, `textarea`, `[data-testid="quiz-tile"]`, `[role="group"]`, `[data-testid="parts-tray"] button`, `[data-testid="part-toolbar"] button`, and floating interactive control containers `[data-testid="teacher-controls"]`, `[data-testid="parts-tray"]`, `[data-testid="sim-controls"]`, `[data-testid="part-toolbar"]`, `[data-testid="timer-panel"]`, `[data-testid="camera-menu"]`, `[data-testid="hint-card"]` (all use `#737c8b` `--color-border-strong` ≥ 3.5:1 or semantic border tokens). Purely decorative dividers (e.g. `ShortcutTable` `tr.border-b` row dividers, non-control `Card` containers) are exempt per WCAG 1.4.11. |
| R13 | High-contrast mode (text ≥ 7:1; borders 2 px) | **PASS** | Verified on `gear-car-01` (intro, assemble, experiment, explain, quiz) under `data-contrast="high"`: all visible text ≥ 7:1 and all bordered elements measure ≥ 2 px. |
| R14 | State not by colour alone | **PASS** | Revealed quiz shows check + `"정답"` (solid border) and cross + `"오답"` (dashed border). |
| R15 | Focus ring: 3 px solid, 2 px offset | **PASS** | `:focus-visible` computes `3px solid` with `2px` offset on `Tab`. |
| R16 | 150% scale (`data-scale="150"`) | **PASS** | R1–R12 hold at 150% across all 4 sampled lessons × 7 step kinds; no container text clipping or unexpected viewport overflow; `SimControls` stays compact (`bottom < 360 px`) with 3D car clearly visible. |
| R17 | Overlays (Blank ≥ 48 px; Timer at 0 centred & ≥ 96 px) | **PASS** | `blank-screen` (`"잠깐! 선생님을 봐요"`) ≥ 48 px; `time-up` `00:00` centred within ±20 px at ≥ 96 px. |
| H1–H4 | Real 65" display @ 6 m, 3D parts @ 6 m, projector washout, real remote clicker | **not verified** | Requires physical classroom hardware and human inspection. |

### `stage2-engine.spec.ts:263` flake check
- **Observed:** Passed in both full `pnpm test:e2e` runs (2/2) and in a 10× 6-worker parallel stress run (10/10, 22.0 s) — **12/12 consecutive passes, 0 failures**.
- **Analysis:** No product race was introduced by Stage 4 in selection or `PartToolbar` (`src/scene/Interaction.tsx` and `WorkspaceHost.tsx` selection wiring are unchanged). Under extreme host CPU saturation, `stage2-engine.spec.ts:272-277` clicks `firstTile` and `(0.35, 0.35)` immediately once `Canvas.onCreated` enables the tray button, before the initial `overview → front` camera preset animation settles or R3F commits `<Interaction>`'s listeners; because it did not reproduce in 12/12 runs, `stage2-engine.spec.ts` was left unchanged.

### Visual inspection of retaken screenshots (`docs/qa/stage4-screenshots/`)
- `panel-hint-card-100.png`: `HintCard` sits cleanly top-right (`top-24 right-4`), well above `CaptionBar` and `ControlDock`, with crisp 28 px text and clickable `"힌트 2/2"` button.
- `panel-timer-100.png`: `TimerPanel` displays 28 px `"타이머"` heading, `3:00`, single-line `"1분"`/`"3분"`/`"5분"`/`"10분"` presets with 12 px gaps, and `"시작"`/`"초기화"`.
- `panel-help-overlay-100.png`: `ShortcutTable` text is 28 px and `<kbd>` badges are 24 px with crisp contrast; see minor note below about initial scroll position.
- `gear-car-01-g5-6-experiment-100.png` & `gear-car-01-g5-6-experiment-150.png`: Compact `A`/`B`/`C`/`D` selector shows `"A: 24톱니 → 24톱니"` beside the letters; the 3D gear car (beams, gears, yellow crank, 4 wheels) is clearly visible at both 100% and 150%.
- Sampled captions (`stable-tower-01-g1-2-assemble-100.png`, `gear-car-01-g5-6-assemble-100.png`, `seesaw-01-g3-4-assemble-100.png`, `pulley-crane-01-g5-6-assemble-100.png`): Balanced 1–2 line captions with natural Korean word breaks (`break-keep`) and high-contrast borders (`#737c8b`).
- High contrast (`high-contrast-gear-car-01-assemble-100.png`, `high-contrast-gear-car-01-quiz-100.png`): Thick 2 px dark borders on all controls, toolbars, and quiz tiles.

## Findings (most severe first)

### [minor] `HelpOverlay` (`?`) opens scrolled to the bottom in presentation mode, hiding the dialog title and top shortcuts until scrolled
- Where: `src/features/presentation/overlays.tsx:39-47`, `src/features/presentation/ShortcutTable.tsx:6`, `src/ui/dialog.tsx:37-46`
- Evidence: Retaken screenshot `docs/qa/stage4-screenshots/panel-help-overlay-100.png` (1920×1080, 100% scale, `?present=1`). With `ShortcutTable` at 28 px (`present:text-[1.75rem]`), the single-column 19-row table exceeds 1080 px tall; `<dialog>.showModal()` focuses the sole focusable button (`"닫기"`) at the bottom, scrolling the dialog to the bottom and hiding `"단축키"` and the first ~8 shortcut rows (navigation, `H`, `S`, `R`, `Ctrl+Z`) until the teacher scrolls up.
- Expected vs actual: Opening `?` in presentation mode should show the title and primary shortcuts immediately (e.g. a 2-column layout in presentation mode or `max-h` scrollable body with sticky header/footer); actual opens scrolled to the bottom. (Non-blocking: all text sizes R7/R8/R9, focus ring R15, and Esc dismissal pass.)
- Suggested owner: A02

## Not verified
- **Readability human checks H1–H4 (`docs/qa/readability-checklist.md`):**
  - **H1:** Caption and quiz text readable from 6 m on a real 65" display — **not verified**.
  - **H2:** 3D parts distinguishable and focus-on-part framing clear from 6 m — **not verified**.
  - **H3:** Classroom projector washout with high contrast on/off — **not verified**.
  - **H4:** Real hardware presenter remote clicker (next, prev, blank, F5 without double-steps) — **not verified** (verified as Playwright keyboard events only).
- **Real Fullscreen API visual presentation:** Headless Chromium does not enter OS fullscreen without a native gesture; `?present=1` layout and `F`/`F5`/`Shift+F5`/`Esc` toggles were verified instead.
- **Reference-hardware 60-part FPS gate (carried from Stage 2):** SwiftShader software WebGL under Playwright measured `parts 60 · 11 fps · low @13` (info only); real integrated-GPU laptop and tablet measurement via `#/dev/workspace?perf=60` remains pending.
