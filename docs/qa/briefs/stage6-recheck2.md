# Brief: stage6-recheck2 — verify the blocker and the Esc race are fixed

`docs/qa/stage6-recheck.md` found one blocker: dragging a placed part crashed in `commitDrag()`. The other 5 findings were verified FIXED there; don't re-audit them beyond the regression. During the fix, a Chromium-only intermittent failure turned up in `stage6-qa.spec.ts:530`.

Verify both fixes independently and run a full 3-browser regression. Write the report to `docs/qa/stage6-recheck2.md` in the GEMINI.md format. Don't deploy, push, tag or call external services.

## What the owners say changed (verify it; don't trust it)
1. **[blocker] Part drag crash (A01)**, in `src/scene/Interaction.tsx`:
   - `commitDrag(d)` and `updateDrag(d, …)` now take the captured `PartDrag` record, so no `c.drag!` reads remain;
   - `c.snap` is cleared before dispatch;
   - unmount, lock or cleanup also clears the preview and `dragging`.

   New unit tests in `Interaction.test.tsx` cover mouse and touch commit (`movePart` and Undo), a blocked drop, and unmount mid-drag.
2. **[race] One Esc, one layer around fullscreen (A02):**
   - Our own `exitFullscreen()` is tagged in `presentation/use-fullscreen.ts` and ignored by `usePresentationSync`. In Chromium it can land about 300 ms late, after F has re-entered presentation; before the fix it counted as a user Esc and closed Help or left presentation.
   - Teacher key bindings refresh in `useLayoutEffect`, so F can no longer run a stale toggle.
   - An Esc keydown delivered in fullscreen, followed within 500 ms by a fullscreen exit, counts as one press (`ui-store.ts`).

   Unit tests are in `app/presentation.test.tsx`.

## Leader pre-check (frozen tree)
`pnpm verify`: 425 unit tests pass, content is 0/0, initial JS is 234.2 KB, and Chromium e2e is 124/124.

## Do
1. Run typecheck, lint, test, test:coverage, validate:content, build and check:size.
2. **Blocker:**
   - Confirm `stage6-qa.spec.ts:195` and `:335` pass in all 3 browsers: placed-part drag commits, Undo is enabled, and there are 0 page errors.
   - Add a check that a drag dropped onto a colliding spot shows the collision feedback and doesn't move the part.
   - Read `Interaction.tsx` for any other path that reads the drag record after clearing it.
3. **Esc race:**
   - Run `stage6-qa.spec.ts:530` and `stage4-presentation.spec.ts` on Chromium with `--repeat-each=5 --workers=4`, and once each on WebKit and Firefox. Report every failure.
   - Review the classifier logic for real-browser cases the tests can't reach. Can a real user's Esc ever be swallowed? Consider Chrome or Edge on Windows, where Esc leaves fullscreen natively, and Safari.
4. **Regression:** run `pnpm test:e2e:all` twice and report any failure.

## Verdict
PASS only if:
- the blocker is fixed with evidence;
- the Esc race doesn't reproduce;
- the 3-browser regression is green twice;
- there is no new blocker or major issue.

Steps that only the owner can do stay not verified.

## Do not
- Edit anything outside `docs/qa/**` and `tests/e2e/**`.
- Deploy, push or tag.
