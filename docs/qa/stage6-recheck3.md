# QA Report — stage6-recheck3
Verdict: PASS
Scope: Independent verification of all three `docs/qa/stage6-recheck2.md` findings (1 major: Esc/fullscreen classifier redesign in `src/features/presentation/fullscreen-esc.ts`, `fullscreen-esc.test.ts`, `use-fullscreen.ts`, `use-player-controls.ts`, `PlayerPage.tsx`; 1 minor: fast second Esc after modal `<dialog>` in fullscreen; 1 minor: `pointercancel` handling in `src/scene/Interaction.tsx` + `Interaction.test.tsx`), adversarial event-order audit and instrumented multi-browser probes (WebKit, Chromium, Firefox), new WebKit `hasTouch` mid-drag `pointercancel` E2E test in `tests/e2e/stage6-qa.spec.ts`, WebKit 20× and Chromium 5× presentation stress tests, full static/unit/coverage/content/build/size checks, and 2× full 3-browser Playwright regression (`pnpm test:e2e:all`). No deploy, push, tag, or external network calls performed.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — initial and after `tests/e2e/stage6-qa.spec.ts` edit) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — 0 errors, 0 warnings — initial and after `tests/e2e/stage6-qa.spec.ts` edit) |
| `pnpm validate:content` | PASS (`content: 16 files, 2 labs, 11 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (48 test files, 448 tests passed in 16.54s; initial attempt under elevated host load `uptime: 30.47 65.05 110.43` hit 1 environmental 1000 ms `vi.waitFor` timeout in `src/scene/specimen/SpecimenWorkspace.test.tsx:21` while 48 workers lazy-imported Three/R3F; immediate re-run and `test:coverage` both passed 448/448) |
| `pnpm test:coverage` | PASS (48 test files, 448 tests passed in 18s; overall Statements 85.51%, Branches 77.26%, Functions 82.91%, Lines 87.56%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97% lines — all ≥ 90%; `Interaction.tsx` 92.97% lines, `use-fullscreen.ts` 100% lines, `fullscreen-esc.ts` 100% across all metrics) |
| `pnpm build` | PASS (`vite build`, 3112 modules in 950ms; `dist/` generated) |
| `pnpm check:size` | PASS (**234.4 KB** initial JS gzip vs 600 KB budget; largest lazy chunks excluded: `vendor-three` 182.0 KB, `vendor-r3f` 85.0 KB, `Workspace` 36.3 KB, `SpecimenWorkspace` 6.5 KB, `WorkspaceScene` 2.5 KB) |
| `pnpm exec playwright test tests/e2e/stage4-presentation.spec.ts:170 --project=webkit --repeat-each=20 --workers=4` | PASS (**20 passed / 20** in 33.7s — 0 failures; reproduced 3/10 failures in `stage6-recheck2`) |
| `pnpm exec playwright test tests/e2e/stage6-qa.spec.ts:335 --project=webkit` (new `pointercancel` E2E test) | PASS (**1 passed** in 2.4s — mid-drag `pointercancel` on WebKit `hasTouch` commits no `movePart`, keeps Undo disabled, ignores unrelated pointer cancel, and subsequent tap selects the unmoved part with 0 page errors) |
| `pnpm exec playwright test tests/e2e/stage4-presentation.spec.ts --project=chromium --repeat-each=5 --workers=4` | PASS (**70 passed / 70** in 2.4m — 0 failures; `uptime: 20.96 30.50 68.52`) |
| `pnpm test:e2e:all` (Run 1 of 2) | PASS (**377 passed**, 4 skipped, **0 failed** in 6.8m across Chromium, WebKit, Firefox; `uptime: 57.27 41.91 66.63`; 4 skips = 2 WebKit-only `hasTouch` tests on Chromium and Firefox) |
| `pnpm test:e2e:all` (Run 2 of 2) | PASS (**377 passed**, 4 skipped, **0 failed** in 6.8m across Chromium, WebKit, Firefox; `uptime: 40.50 53.18 64.84`) |
| Instrumented Playwright probes (WebKit / Chromium / Firefox vs `dist-e2e/`) | Confirmed WebKit `F → F → F5 → Esc` exits cleanly post-gap (5/5), Chromium `<dialog>` + fast native `Esc` #2 (~80–100 ms) is not swallowed across Help/Reset/PIN/Help-over-Blank/Shift+Esc/repeat, and surfaced 1 non-blocking minor issue on rapid cancel inside `REENTER_GAP_MS` (see Minor #1) |

## Verification of claimed fixes
| Fix | Status | Evidence |
|---|---|---|
| **[major] Esc classifier redesign (A02)** (`src/features/presentation/fullscreen-esc.ts`, `fullscreen-esc.test.ts`, `use-fullscreen.ts`, `PlayerPage.tsx`, `use-player-controls.ts`) | **FIXED** | Pure state machine in `fullscreen-esc.ts:40-70` tracks `session` (incremented on every `change(true)`), `ownExit` (set to `session` on `exitRequested()`, cleared on `exitFailed()` and on every `change(true)` / `change(false)`), and `escMark` (set only via `noteEscHandled()` inside `controls.escape()` when `!!document.fullscreenElement`, matched within `ESC_PAIR_MS` = 500 ms in the same session, consumed on use, cleared on `change(true)`). 17 unit tests in `fullscreen-esc.test.ts` (16 event-order rows + instance independence) and integration tests in `src/app/presentation.test.tsx:145-359` all pass. WebKit `stage4-presentation.spec.ts:170` passed **20/20** (33.7s). Instrumented WebKit `F → F → F5 → Esc` probe (post-gap rounds 1, 3, 5, 7, 9) passed **5/5** (`present=false, fs=false`), confirming `REENTER_GAP_MS` (200 ms) waits out WebKit's exit transition (`exit:ok` at `t=418` → `fschange(false)` at `t=425` → `F5` at `t=429` → `req:call` at `t=626` → `fschange(true)` at `t=630` → native `Esc` `fschange(false)` at `t=792` → `present=false`). Adversarial review confirms no event order strands `ownExit` or `escMark`, macOS Safari Spaces animations remain safe (`ownExit` has no timeout), Chrome/Edge/Firefox native exits classify as `'user'`, and one physical `Esc` closes at most one layer. (See Minor #1 for rapid cancel inside the 200 ms re-entry wait.) |
| **[minor] Fast second `Esc` (< 500 ms) after modal `<dialog>` in fullscreen (A02)** (`PlayerPage.tsx`, `use-player-controls.ts`, `use-fullscreen.ts`, `keyboard.ts`) | **FIXED** | Capture keydown listener, `noteEscKey`, `escKeyJustHandled`, and `isOwnFullscreenExit` are removed. `noteEscHandled()` (`use-fullscreen.ts:31-33`) is invoked only in `controls.escape()` (`use-player-controls.ts:205-214`), which `keyboard.ts:60-66,95-96` never reaches for `dialog[open]` descendants (including clicked dialog title text, where Chromium sets `activeElement` to `<dialog>`), editable inputs, modifiers (`Shift+Esc`, `Ctrl+Esc`, `Alt+Esc`), repeats, or Student Mode (`locked === true`). Empirical Chromium probes confirmed: Help (`?`) normal focus (5/5 runs) and clicked title, Reset (`R`) normal focus and clicked title, Help (`?`) over Blank (`B`) (Esc #1 closes Help only; native Esc #2 at +80 ms closes Blank while keeping presentation), PIN (`L` in Student Mode; Esc #1 closes PIN only; native Esc #2 triggers Student Mode guard `"선생님께 말씀하세요"`), `Shift+Esc`, and `repeat: true` Esc — none swallow the fast native Esc #2. |
| **[minor] `pointercancel` handling mid-drag (A01)** (`src/scene/Interaction.tsx`, `src/scene/Interaction.test.tsx`) | **FIXED** | `Interaction.tsx:285-299,309` registers and cleans up a `window` `pointercancel` listener. On matching `c.drag?.pointerId`, `cancelDrag()` clears `c.drag`, `c.snap`, `preview`, `dragging`, calls `setOrbitSuspended(false)`, and calls `invalidate()` without dispatching; on matching `c.placeDown`, voids the tap-to-place press; on matching `placement?.pointerId`, cancels drag hand-off placement and emits `placementChanged(null)`; unrelated pointers are ignored. Verified by `Interaction.test.tsx:215-259` and new WebKit `hasTouch` E2E test `tests/e2e/stage6-qa.spec.ts:335-415` (passed standalone and in both full regression runs). |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| All three `stage6-recheck2` fixes verified (Esc major, dialog Esc minor, `pointercancel` minor) | **met** | Verified independently by code audit, 448 unit tests, instrumented multi-browser probes, WebKit 20× stress test (20/20), Chromium 5× stress test (70/70), and new WebKit `hasTouch` `pointercancel` E2E test. |
| Full 3-browser Playwright regression green twice (`pnpm test:e2e:all`) | **met** | Run 1: **377 passed**, 4 skipped, 0 failed (6.8m). Run 2: **377 passed**, 4 skipped, 0 failed (6.8m). |
| No new blocker or major issue | **met** | 0 blockers, 0 majors (1 non-blocking minor found during rapid-key stress probing; see below). |
| Performance budget: initial JS ≤ 600 KB gz (excluding lazy 3D chunk) | **met** | `pnpm check:size`: **234.4 KB** gz total vs 600 KB budget. |
| Performance budget: LCP ≤ 2.5 s on school-grade network profile | **met** (prior `stage6-recheck`) | Verified in `docs/qa/stage6-recheck.md` (1908 ms / 1944 ms); bundle delta since then is +0.4 KB gz. |
| Manual check on Chrome/Edge (Windows), Safari (iPad), Chrome (Android tablet) | **not verifiable** | Owner-only real-device checks (`docs/deployment.md` §7). |
| Static deployment & release tag `v1.0.0` | **not verifiable** | Owner-only (`vercel.json` and `docs/deployment.md` verified in `stage6-recheck`). |

## Findings (most severe first)

### [minor] Stale delayed `enter()` in `use-fullscreen.ts` can re-enter OS fullscreen after presentation was already cancelled within `REENTER_GAP_MS` (200 ms)
- Where: `src/features/presentation/use-fullscreen.ts:44-71`
- Evidence:
  - In `enter()` (`lines 48-57`), when `wait = lastOutAt + REENTER_GAP_MS - performance.now() > 0`, execution suspends on `await new Promise((r) => setTimeout(r, wait))` and afterwards checks only `if (document.fullscreenElement) return;` before calling `el.requestFullscreen({ navigationUI: 'hide' })`.
  - In `exit()` (`line 60`), if `!document.fullscreenElement` (which is true while `enter()` is still sleeping in `setTimeout`), `exit()` returns immediately without cancelling the pending `enter()`.
  - Reproduced empirically across all three browsers in instrumented Playwright probes:
    - **WebKit (`F → F → F5 → Esc` with 50 ms before `Esc`, 5/5 rounds):** `KeyF` exits (`fschange(false)` at `t=430`), `F5` re-enters (`t=434`, `enter()` sleeps ~196 ms), `Escape` leaves presentation (`t=490`, `data-present="false"`), then at `t=630` the stale `enter()` wakes up and calls `requestFullscreen()` → ends with `data-present="false", fullscreenElement=<html>`. Same with rapid `F × 4` (`t=439` enter, `t=485` exit, `t=635` `req:call` → `present="false", fs=true`).
    - **Chromium (post-exit rapid `F → F` within 200 ms):** `fschange(false)` at `t=1667.3`, `KeyF` enter at `t=1692.0`, `KeyF` exit at `t=1736.4` (`present="false"`), stale `enter()` wakes at `t=1868.3` → `present="false", fs=true`.
    - **Firefox (rapid `F × 4` within 200 ms):** `fschange(false)` at `t=448`, `KeyF` enter at `t=472`, `KeyF` exit at `t=520`, stale `enter()` wakes at `t=649` → `present="false", fs=true`.
- Expected vs actual: Calling `exit()` (or starting a newer `enter()`) during the 200 ms `REENTER_GAP_MS` wait should invalidate the pending `enter()` (e.g., via a monotonic `enterToken` incremented by both `enter()` and `exit()` before the early return, checked after `await setTimeout`). Non-blocking: no `Esc` is swallowed, no crash or stuck state occurs (a single `Esc` exits OS fullscreen cleanly), and it requires a 3-key sequence (`F` exit → `F`/`F5` → `F`/`Esc`) inside 200 ms.
- Suggested owner: A02

## Not verified
- **Manual real-device checks (`docs/deployment.md` §7):** Windows laptop (Chrome, Edge), iPad (Safari), Android tablet (Chrome).
- **Actual Vercel deployment:** Creating the Vercel project, Preview deployment (`VITE_INCLUDE_DRAFTS=true`), and Production deployment (owner-only).
- **Release tag `v1.0.0`:** Signed tag and push to `origin` (owner-only).
- **Human readability checks H1–H4 (`docs/qa/readability-checklist.md`):** Real 65" classroom display at 6 m, 3D parts at 6 m, classroom projector washout, and physical wireless presenter remote clicker.
- **Stage 2 FPS gate on reference hardware:** ≥ 50 fps with 60 parts on an integrated-GPU laptop and ≥ 30 fps on a reference tablet (only software GL available in headless Playwright).
- **Pending owner/teacher content verifications:** Official NCIC 2022 개정 교육과정 `standardCode` confirmation, physical kit-measured 🧪 values and 1 U scale (kit Q1/Q2), and optional lesson photos.
