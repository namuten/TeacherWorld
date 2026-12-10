# Brief: stage6-recheck3 — verify the recheck2 findings are fixed

`docs/qa/stage6-recheck2.md` (Verdict: FAIL) found:
- 1 major: `ownExitPending` stranded, so a real Esc was swallowed on WebKit;
- 2 minors: a fast second Esc after a dialog on Chrome/Edge; no `pointercancel` handling in `Interaction.tsx`.

The part-drag blocker was verified FIXED there.

Verify all three fixes independently, then run a full 3-browser regression. Write the report to `docs/qa/stage6-recheck3.md` in the GEMINI.md format. Don't deploy, push, tag or call external services.

## What the owners say changed (verify; don't trust)
1. **Esc classifier redesign (A02).** The old flag logic is replaced by a pure state machine, `src/features/presentation/fullscreen-esc.ts`, with a 17-row event-order table test in `fullscreen-esc.test.ts`.
   - `session` increments on each change into fullscreen.
   - The `ownExit` token is the session in which `exit()` was requested. It is cleared by the next fullscreenchange of any kind and by a rejected `exitFullscreen()`. It is *not* cleared by an enter request, because WebKit can deliver the exit's change(out) after F5 has already re-requested.
   - `escMark` is set only when `controls.escape()` actually handled an Esc in fullscreen, not by dialog cancel, locked mode, modified Esc or repeats. It pairs within 500 ms in the same session only, is consumed on use, and is cleared on enter.
   - `use-fullscreen.ts` waits out a 200 ms re-entry gap after an exit, because WebKit drops a request made during the exit transition.
   - The capture keydown listener, `noteEscKey`, `escKeyJustHandled` and `isOwnFullscreenExit` were removed.
2. **pointercancel (A01).** `Interaction.tsx` listens for `pointercancel` on window. For the matching pointer it cancels the drag (preview, dragging and orbit restored, nothing dispatched), clears a hand-off placement, and voids a tap-to-place press. Cancels from other pointers are ignored.

## Leader / owner pre-checks
- `pnpm verify`: 448 unit tests, Chromium e2e 125/125.
- A02:
  - WebKit `stage4-presentation:170` ×20: 20/20
  - Chromium `stage6-qa:585` ×10: 10/10
  - Firefox presentation + stage6-qa: green

Note: earlier the machine had a very high load average; it is now normal. If you see mass timeouts or "browser closed" errors, record `uptime` and report them as environmental, not as product failures.

## Do
1. Run typecheck, lint, test, test:coverage, validate:content, build and check:size.
2. **Esc major:**
   - Re-run your recheck2 repro: `stage4-presentation.spec.ts:170 --project=webkit --repeat-each=20 --workers=4`.
   - Re-run the instrumented F→F5→Esc probe.
   - Read `fullscreen-esc.ts` adversarially. Can any event order strand the token or the mark, or swallow a real user Esc? Can one physical Esc close two layers? Consider:
     - Chrome or Edge on Windows, where native Esc leaves fullscreen;
     - Safari, including the macOS Spaces animation;
     - a rejected request or exit;
     - rapid F presses;
     - a dialog open in fullscreen.
3. **Esc minor:** check that a quick second Esc after closing Help, Reset or PIN in fullscreen is not swallowed, as far as headless browsers allow. Otherwise check by code review and unit tests.
4. **pointercancel:** read the code and tests. If feasible, add an e2e test that dispatches a `pointercancel` mid-drag on WebKit `hasTouch` and asserts that no move is committed and that a later tap selects.
5. **Regression:** `pnpm test:e2e:all` twice. Also run `stage4-presentation.spec.ts` on Chromium with `--repeat-each=5 --workers=4`.

## Verdict
PASS only if all three fixes are verified, the regression is green twice, and there is no new blocker or major issue. Owner-only steps stay not verified.

## Do not
- Edit anything outside `docs/qa/**` and `tests/e2e/**`.
- Deploy, push or tag.
