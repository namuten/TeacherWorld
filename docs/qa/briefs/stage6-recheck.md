# Brief: stage6-recheck — verify the stage6-review findings are fixed

`docs/qa/stage6-review.md` found 1 major and 5 minor issues, and the owners report all of them fixed. Verify each one independently, then run a full 3-browser regression.
- Write the report to `docs/qa/stage6-recheck.md` in the GEMINI.md format.
- Put updated screenshots in `docs/qa/stage6-screenshots/`.
- Don't deploy, push, tag, or call external services.

## What the owners say changed (verify it; don't trust it)
1. **[major] Draft leak (Leader).** `publishedOnly(index)` in `src/content-loader/queries.ts` is applied by `loadBundledContent()` when the build is neither DEV nor `VITE_INCLUDE_DRAFTS=true`. It removes unpublished labs, and unpublished lessons or lessons of unpublished labs, from the index.
   - Expected result: in `dist/`, a direct URL to a draft lesson's overview or player shows "not found", and the home resume card doesn't offer a draft lesson saved in localStorage.
   - Draft JSON stays inside the JS bundle. This is documented in `docs/deployment.md` §1 as hidden, not secret.
2. **[minor] Package version (Leader).** `docs/deployment.md` §6 now bumps `package.json` `version` before tagging.
3. **[minor] Asset caching (Leader).** In `vercel.json`, `immutable` applies only to `/assets/<file>` at the top level. `/assets/content/**` and `/assets/models/**` revalidate.
4. **[minor] Build command (Leader).** The `vercel.json` buildCommand now starts with `pnpm typecheck`.
5. **[minor] Teacher guide labels (A03).** `docs/teacher-guide.ko.md` labels now match `src/ui/strings/ko.ts`, with extra alignment for `?`, Esc and the long-press unlock.
6. **[minor] Touch pinch (A01).** A two-finger pinch now works when the first finger lands on a part.
   - A part press suspends only single-pointer orbit; the camera controls stay enabled.
   - A second pointer cancels the part drag without dispatching anything.
   - Code: `src/scene/Interaction.tsx`, `Workspace.tsx`.

## Leader pre-check (frozen tree)
`pnpm verify`: 416 unit tests; content 0/0; initial JS 234.0 KB; Chromium e2e 121/121.

## Do
1. Run typecheck, lint, test, test:coverage, validate:content, build and check:size.
2. **Finding 1:** extend `tests/e2e/stage6-qa.spec.ts` with a production-build smoke on `dist/`:
   - direct overview and player URLs for a draft lesson both show "not found";
   - a seeded localStorage resume entry for a draft lesson doesn't appear on home;
   - 0 console errors.
   Also confirm that the drafts build (`dist-e2e`) still serves everything.
3. **Finding 6:** in WebKit with `hasTouch`, start a pinch with finger 1 on a part mesh. The camera must zoom, no part may move, and the engine state must stay unchanged. A single-finger tap-select and a one-finger part drag must still work.
4. **Findings 2–5:** review the files.
   - `vercel.json` is valid JSON with correct path patterns. Check how Vercel `source` patterns match `/assets/<hash>.js` against `/assets/content/x.webp`.
   - The runbook steps are correct.
   - The guide labels match `ko.ts`.
5. **Regression:** run `pnpm test:e2e:all` **twice** and report any failure.
6. **LCP spot check:** re-measure `#/` and the player intro on `dist-e2e` using the same throttle profile, median of 3.

## Verdict
PASS only if:
- all 6 findings are fixed, with evidence;
- every Stage 6 criterion that can be verified in this environment is met;
- the 3-browser regression is green;
- there is no new blocker or major issue.

Steps only the owner can do stay not verified.

## Do not
- Edit anything outside `docs/qa/**` and `tests/e2e/**`.
- Deploy, push or tag.
