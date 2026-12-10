# QA Report — stage6-recheck2
Verdict: FAIL
Scope: Independent verification of the `stage6-recheck` part-drag blocker fix (A01, `src/scene/Interaction.tsx` + `src/scene/Interaction.test.tsx`) and the Esc/fullscreen race fix (A02, `src/features/presentation/use-fullscreen.ts` + `src/features/lesson-player/ui-store.ts` + `src/features/lesson-player/PlayerPage.tsx` + `src/app/presentation.test.tsx`), new cross-browser collision-drop E2E test in `tests/e2e/stage6-qa.spec.ts`, Chromium 5× repeat stress test (`--repeat-each=5 --workers=4`) + WebKit/Firefox runs on the Esc/presentation specs, real-browser Esc classifier audit (Chrome/Edge on Windows & Safari), full static/unit/coverage/content/build/size checks, and 2× full 3-browser Playwright regression (`pnpm test:e2e:all`). No deploy, push, tag, or external network calls performed.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — initial and after `tests/e2e/stage6-qa.spec.ts` edit) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — 0 errors, 0 warnings — initial and after `tests/e2e/stage6-qa.spec.ts` edit) |
| `pnpm validate:content` | PASS (`content: 16 files, 2 labs, 11 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (47 test files, 425 tests passed in 16.29s) |
| `pnpm test:coverage` | PASS (47 test files, 425 tests passed in 13s; overall Statements 85.43%, Branches 77.2%, Functions 82.82%, Lines 87.47%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97% lines — all ≥ 90%; `Interaction.tsx` 92.57% lines, `use-fullscreen.ts` 100% lines) |
| `pnpm build` | PASS (`vite build`, 3111 modules in 866ms; `dist/` generated) |
| `pnpm check:size` | PASS (**234.2 KB** initial JS gzip vs 600 KB budget; largest lazy chunks excluded: `vendor-three` 182.0 KB, `vendor-r3f` 85.0 KB, `Workspace` 36.3 KB, `SpecimenWorkspace` 6.5 KB, `WorkspaceScene` 2.5 KB) |
| `pnpm exec playwright test tests/e2e/stage6-qa.spec.ts:195 tests/e2e/stage6-qa.spec.ts:335` | PASS (**4 passed**, 2 skipped in 9.5s — WebKit touch pinch/tap/1-finger drag + Chromium/WebKit/Firefox mouse drag commit `movePart`, enable Undo, 0 page errors) |
| `pnpm exec playwright test tests/e2e/stage6-qa.spec.ts:362` (new collision-drop test) | PASS (**3 passed** in 10.4s across Chromium, WebKit, Firefox — toast `"다른 부품과 부딪혀요."` visible, 0 page errors, single Undo disables Undo) |
| `pnpm exec playwright test tests/e2e/stage6-qa.spec.ts:585 tests/e2e/stage4-presentation.spec.ts --project=chromium --repeat-each=5 --workers=4` (`:585` was `:530` pre-edit) | PASS (**75 passed / 75** in 2.4m — 0 failures) |
| `pnpm exec playwright test tests/e2e/stage6-qa.spec.ts:585 tests/e2e/stage4-presentation.spec.ts --project=webkit --project=firefox` | PASS (**30 passed / 30** in 41.4s — 0 failures) |
| `pnpm test:e2e:all` (Run 1 of 2) | PASS (**376 passed**, 2 skipped, **0 failed** in 6.5m across Chromium, WebKit, Firefox) |
| `pnpm test:e2e:all` (Run 2 of 2) | **FAIL** (**375 passed**, 2 skipped, **1 failed** in 6.6m — `[webkit] tests/e2e/stage4-presentation.spec.ts:170` failed at line 274: `Escape` after `KeyF → KeyF → F5` left `data-present="true"`) |
| `pnpm exec playwright test tests/e2e/stage4-presentation.spec.ts:170 --project=webkit --repeat-each=10 --workers=4` | **FAIL** (**7 passed, 3 failed** in 25.3s — reproduces the identical WebKit `data-present="true"` failure at line 274 at ~30% rate; root-caused via instrumented WebKit probe below) |

## Verification of claimed fixes
| Fix | Status | Evidence |
|---|---|---|
| **[blocker] Part drag crash (A01)** (`src/scene/Interaction.tsx`, `src/scene/Interaction.test.tsx`) | **FIXED** | Audited `src/scene/Interaction.tsx` end-to-end: `updateDrag(d, touch)` (line 120) and `commitDrag(d)` (line 159) both take the captured `PartDrag` record explicitly; zero `c.drag!` or post-clear reads of `c.drag` remain; `c.snap` is captured and cleared to `null` before `dispatch` (lines 160-161); effect cleanup on unmount/lock clears `c.drag`, `c.snap`, `preview`, `dragging`, and calls `setOrbitSuspended(false)` (lines 295-300). `Interaction.test.tsx:157-213` covers mouse and touch commit (`movePart` + Undo), blocked drop (`invalidAction(collision)`), and mid-drag unmount. E2E `stage6-qa.spec.ts:195`, `:335`, and new `:362` (collision drop showing `"다른 부품과 부딪혀요."` without pushing a `movePart` undo entry) all passed across all 3 browsers in both full runs with 0 page errors. |
| **[race] One Esc, one layer around fullscreen (A02)** (`use-fullscreen.ts`, `ui-store.ts`, `PlayerPage.tsx`, `presentation.test.tsx`) | **PARTIAL — REGRESSED ON WEBKIT (see Major #1)** | Chromium stress test (`stage6-qa.spec.ts:585` + `stage4-presentation.spec.ts`, `--repeat-each=5 --workers=4`) passed 75/75 with 0 failures (`useLayoutEffect` binding refresh in `PlayerPage.tsx:100-102` and `escKeyJustHandled()` resolved the Chromium `:530` race). **However**, the new `ownExitPending` classifier in `use-fullscreen.ts` introduced a real WebKit/Safari bug: `stage4-presentation.spec.ts:170` (line 274) failed in Run 2 of `pnpm test:e2e:all` and reproduced 3/10 times on WebKit because `ownExitPending` stays stranded at `true` when `enter()` runs before the prior `exit()`'s animation-frame `fullscreenchange` fires, causing a subsequent real user `Esc` to be swallowed indefinitely (see Major #1). Code review + Chromium probe also found a secondary `<dialog>` fast-double-Esc swallow case in real Chrome/Edge (Minor #2). |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Blocker (`Interaction.tsx` part-drag crash) fixed with evidence | **met** | Code audit confirms no post-clear `c.drag` reads; `Interaction.test.tsx` unit tests + `stage6-qa.spec.ts:195`, `:335`, `:362` pass across all 3 browsers with 0 page errors in both full regression runs. |
| Esc race does not reproduce & classifier safe for real browsers | **unmet** | Chromium 5× repeat passed 75/75, but the new `use-fullscreen.ts` `ownExitPending` classifier caused `[webkit] stage4-presentation.spec.ts:170` (line 274) to fail in Run 2 of `pnpm test:e2e:all` and 3/10 times in WebKit stress testing (Major #1). |
| Full 3-browser Playwright regression green twice (`pnpm test:e2e:all`) | **unmet** | Run 1 passed (376 passed, 2 skipped, 0 failed, 6.5m); Run 2 failed 1 test (375 passed, 2 skipped, 1 failed, 6.6m) on `[webkit] stage4-presentation.spec.ts:170`. |
| Manual check on Chrome/Edge (Windows), Safari (iPad), Chrome (Android tablet) | **not verifiable** | Owner-only real-device checks (`docs/deployment.md` §7). |
| Performance budget: initial JS ≤ 600 KB gz (excluding lazy 3D chunk) | **met** | `pnpm check:size`: **234.2 KB** gz total vs 600 KB budget. |
| Performance budget: LCP ≤ 2.5 s on school-grade network profile | **met** (prior `stage6-recheck`) | Verified in `docs/qa/stage6-recheck.md` (1908 ms / 1944 ms); bundle delta here is +0.2 KB gz. |
| Static deployment & release tag `v1.0.0` | **not verifiable** | Owner-only (`vercel.json` and `docs/deployment.md` verified in `stage6-recheck`). |

## Findings (most severe first)

### [major] `ownExitPending` gets stranded `true` in `use-fullscreen.ts`, swallowing a real user's `Esc` in WebKit/Safari (and Chrome/Edge)
- Where: `src/features/presentation/use-fullscreen.ts:4-19`, `src/features/presentation/use-fullscreen.ts:31-48`
- Evidence:
  - Failed Run 2 of `pnpm test:e2e:all` at `[webkit] tests/e2e/stage4-presentation.spec.ts:170` (line 274): after `KeyF` (enter) → `KeyF` (exit) → `F5` (enter) → `Escape`, `data-present` remained `"true"` for the full 5 s timeout (`14 × locator resolved to <div data-present="true">`).
  - Reproduced 3/10 times via `pnpm exec playwright test tests/e2e/stage4-presentation.spec.ts:170 --project=webkit --repeat-each=10 --workers=4`.
  - Reproduced on attempt 1 in an instrumented WebKit probe wrapping `requestFullscreen`, `exitFullscreen`, `fullscreenchange`, and `keydown`. Exact event trace (ms):
    - `t=576`: `keydown KeyF` → `exit()` sets `ownExitPending = true` and calls `document.exitFullscreen()`.
    - `t=584`: `exitFullscreen()` resolves with `document.fullscreenElement === null`, queuing `fullscreenchange` for the next animation frame.
    - `t=588`: `keydown F5` → `enter()` sees `!document.fullscreenElement` and calls `requestFullscreen()`.
    - `t=592`: `requestFullscreen()` resolves with `document.fullscreenElement !== null`.
    - `t=594`: **Both** queued `fullscreenchange` events fire in the same frame, both seeing `document.fullscreenElement !== null`. The classifier (`use-fullscreen.ts:16`: `if (document.fullscreenElement) return;`) returns early without clearing `ownExitPending`, and `enter()` never clears `ownExitPending` either. `ownExitPending` stays stranded at `true` indefinitely while in fullscreen.
    - `t=602`: `Escape` exits fullscreen natively in WebKit (no `keydown`, only `fullscreenchange` with `fullscreenElement === null`). Classifier computes `lastExitWasOwn = ownExitPending` (`true`), and `usePresentationSync` (`PlayerPage.tsx:156`) ignores the exit — swallowing the user's real `Esc` even if pressed minutes later.
  - Same stranding also happens if `document.exitFullscreen()` rejects (`use-fullscreen.ts:42-47`): `ownExitPending = true` is set before `await document.exitFullscreen()`, and the empty `catch` never resets it to `false`.
- Expected vs actual: Entering a new fullscreen session (when `!document.fullscreenElement` and `enter()` invokes `requestFullscreen()`) or receiving `fullscreenchange` with a non-null `document.fullscreenElement` must clear `ownExitPending = false` and `lastExitWasOwn = false` (while preserving `ownExitPending` when `enter()` returns early because `document.fullscreenElement` is still truthy from a pending Chromium late exit); and `exit()`'s `catch` must reset `ownExitPending = false`. Currently `ownExitPending` remains stuck `true` and permanently swallows the next native `Esc` exit from fullscreen.
- Suggested owner: A02 (fix `use-fullscreen.ts` + add unit test in `presentation.test.tsx` for `exit()` → `enter()` before `fullscreenchange` → `browserEsc()`, and rejected `exitFullscreen()` → `browserEsc()`)

### [minor] Fast second `Esc` (< 500 ms) after closing a modal `<dialog>` in fullscreen is swallowed on real Chrome/Edge
- Where: `src/features/lesson-player/PlayerPage.tsx:144-156`, `src/features/lesson-player/ui-store.ts:66-73`
- Evidence:
  - Empirical Chromium probe verified that when a native modal `<dialog>` (`HelpOverlay` `?`, `ConfirmDialog` `R`, `PinDialog` `L`) is open in fullscreen, pressing `Esc` #1 closes the `<dialog>` via native CloseWatcher **while keeping fullscreen active** (`document.fullscreenElement !== null` even 600 ms later) and delivers `keydown('Escape')` to `window`.
  - Capture listener `PlayerPage.tsx:145` (`if ((e.code === 'Escape' || e.key === 'Escape') && document.fullscreenElement) noteEscKey();`) records `lastEscKey` on that `Esc` #1.
  - When a real Chrome/Edge user (where bare `Esc` leaves fullscreen natively without sending `keydown`) presses `Esc` #2 within `ESC_PAIR_MS` (500 ms) to exit presentation or close an underlying overlay (Blank/Spotlight/Timer), `usePresentationSync` (`PlayerPage.tsx:156`) sees `escKeyJustHandled() === true` and returns early — fullscreen exits while `data-present` stays `"true"` (confirmed in probe: `dialogOpen: false, present: "true"` after simulated native `fullscreenchange` 150 ms after `Esc` #1).
  - The same capture listener also calls `noteEscKey()` on modified/repeated Escape (`Shift+Esc` Chrome Task Manager, `Ctrl+Esc`, `Alt+Esc`, `e.repeat`) and in Student Mode (`locked === true`, where `escape` is unbound in `use-player-controls.ts:250-251`), even though `keyboard.ts` ignores those keydowns; and `escKeyJustHandled()` never consumes/clears `lastEscKey` on use or fullscreen re-entry.
  - Note: Safari (macOS/iPadOS) is not hit by the `<dialog>` case because Safari exits fullscreen on `Esc` before `<dialog>` without dispatching `keydown('Escape')`, and `ownExitPending` has no fixed timeout so macOS Spaces exit animations (~500 ms) remain safe once Major #1 is fixed.
- Expected vs actual: Only an unmodified, non-repeat `Escape` keydown that was actually handled outside a modal `<dialog>` (e.g., inside `controls.escape()` when `document.fullscreenElement` is truthy) should call `noteEscKey()`, and `escKeyJustHandled()` should consume `lastEscKey` (plus reset on fullscreen entry). Currently a quick double-Esc from Help/Reset/PIN in real Chrome/Edge fullscreen swallows the second Esc.
- Suggested owner: A02

### [minor] `Interaction.tsx` does not handle `pointercancel` mid-drag
- Where: `src/scene/Interaction.tsx:281-293`
- Evidence: Window/canvas listeners bind `pointerdown`, `pointermove`, and `pointerup`, but not `pointercancel`. If a touch browser (iPad Safari / Android Chrome) cancels an active part drag via `pointercancel` (e.g., palm rejection or OS swipe gesture) without firing `pointerup`, `c.drag`, `preview`, `dragging`, and `setOrbitSuspended(true)` remain active until another `pointerdown` triggers `cancelDrag()` or the component unmounts.
- Expected vs actual: Listening to `window` `pointercancel` and calling `cancelDrag()` when `c.drag?.pointerId === e.pointerId` (and clearing hand-off placement on its pointer) prevents stuck drag/orbit state on touch interruptions.
- Suggested owner: A01

## Not verified
- **Manual real-device checks (`docs/deployment.md` §7):** Windows laptop (Chrome, Edge), iPad (Safari), Android tablet (Chrome).
- **Actual Vercel deployment:** Creating the Vercel project, Preview deployment (`VITE_INCLUDE_DRAFTS=true`), and Production deployment (owner-only).
- **Release tag `v1.0.0`:** Signed tag and push to `origin` (owner-only).
- **Human readability checks H1–H4 (`docs/qa/readability-checklist.md`):** Real 65" classroom display at 6 m, 3D parts at 6 m, classroom projector washout, and physical wireless presenter remote clicker.
- **Stage 2 FPS gate on reference hardware:** ≥ 50 fps with 60 parts on an integrated-GPU laptop and ≥ 30 fps on a reference tablet (only software GL available in headless Playwright).
- **Pending owner/teacher content verifications:** Official NCIC 2022 개정 교육과정 `standardCode` confirmation, physical kit-measured 🧪 values and 1 U scale (kit Q1/Q2), and optional lesson photos.
