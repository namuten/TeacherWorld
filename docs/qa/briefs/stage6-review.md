# Brief: stage6-review — Stage 6 QA & Deployment readiness

Review Stage 6 against `docs/development-roadmap.md` (Stage 6) and `docs/stage6-brief.md`. Write the report to `docs/qa/stage6-review.md` in the GEMINI.md format, and save screenshots to `docs/qa/stage6-screenshots/`.

**Important:** don't deploy, push, tag, or contact any external service. The deployment criteria are checked against the config and the runbook only. The owner deploys.

## What's new in Stage 6
- **Playwright projects** `chromium`, `webkit` and `firefox`.
  - `pnpm test:e2e` runs Chromium only, and `pnpm verify` uses it.
  - `pnpm test:e2e:all` runs all three.
- **`pnpm check:size`** (`scripts/check-bundle-size.ts`) checks the initial JS budget: entry + modulepreloads, gzip, ≤ 600 KB. `pnpm verify` runs it.
- **Hosting:** `vercel.json` (build, output, cache and security headers), the runbook `docs/deployment.md`, and `CHANGELOG.md` (1.0.0, Unreleased).
- **Content docs:** the release-readiness table `docs/making-lab-curriculum.md` §13 and the teacher guide `docs/teacher-guide.ko.md`.
- **A01:**
  - WebGL context loss: an overlay while lost; on restore it calls invalidate; if not restored in 5 s it falls back to `webglUnavailable`.
  - WebGL2 is required.
  - Spec: `docs/simulation-contract.md` §13.9.
- **A02:**
  - Leaving fullscreen during presentation is treated as Esc: it closes the top overlay, and presentation exits only when nothing is open. Fullscreen is requested only right after an in-app click into presentation.
  - SimControls fits at 1366×768 and 150%.
  - Callouts: no crossing leaders, no leader over another dot, a marker never covers its own dot, hysteresis, and positioning by transform.
  - Home and player are moved into the entry graph for LCP.
  - A friendly 404 and a route error page.
  - Reduced motion uses `transition: none`.
  - The specimen shows a context-loss overlay.

## Leader pre-check (frozen tree)
- `pnpm verify`: 413 unit tests pass; content 0/0; initial JS **234.0 KB** gz (OK); Chromium e2e 117/117.
- WebKit + Firefox: 232 passed, 2 failed. Both failures are `stage4-presentation.spec.ts:881`, which expects `low @N` in auto quality.
  - Headless WebKit and Firefox GL run at about 60 and 110 fps, so auto correctly stays `high`. The spec assumed Chromium SwiftShader.
  - Scope the `low` assertion to Chromium. For other browsers, assert that auto resolves to some level (`high|low @N`). The `?quality=` overrides must still hold in every browser.

## Do
1. Run typecheck, lint, test, test:coverage, validate:content, build and check:size, and record the results.
2. **3-browser regression.** Run `pnpm test:e2e:all` **twice** and report every failure. Apply the :881 scoping above.
3. **New e2e for A01-12, in all 3 browsers.** Use `/private/tmp/claude-502/s/604427149671/scratchpad/ctxloss.mjs` as a reference for both.
   - **Context loss:** on an assemble step and on the insect observe step, call `WEBGL_lose_context.loseContext()`. The overlay (`specimen-context-lost`, or the workspace equivalent) must appear. Then call `restoreContext()`: the canvas must be non-blank again (pixel sample), and there must be 0 page errors.
   - **Touch (WebKit, `hasTouch`):** tap-select a part on an assemble step, and a two-finger pinch zoom changes the camera distance.
4. **Esc and fullscreen:** confirm the new behaviour through the unit tests and the code. In e2e, check that F or the overview "발표" click enters presentation, and that Esc closes the top overlay first in all 3 browsers.
5. **Performance:**
   - Confirm initial JS ≤ 600 KB with `check:size` on the production build, and that three/r3f are not in the initial chunks.
   - Measure LCP on the production build (`pnpm build && pnpm exec vite preview`) with Chromium CDP throttling: 150 ms RTT, 1.6 Mbps down, 750 kbps up, 4× CPU, cache disabled.
     - Pages: `#/`, `#/labs/making`, a lesson overview, and the player intro. Production has no published lessons, so also measure the same pages on the drafts build (`dist-e2e`).
     - Target ≤ 2.5 s; report the median of 3.
6. **Production-build smoke** (`dist/`):
   - Drafts are excluded, so the lab list shows no lessons.
   - `#/dev/workspace` is not available.
   - The 404 page renders for an unknown route.
   - There are 0 console errors.
7. **Deployment config review:**
   - `vercel.json` is valid. Its headers are correct for hashed assets and `index.html`.
   - The build command fails on content errors or a size-budget breach.
   - The runbook is complete: environments, the preview drafts env var, rollback, self-hosting, the tagging steps, and the owner manual-check sheet.
   - Flag anything missing or risky.
8. **Docs review:**
   - Check every key in `docs/teacher-guide.ko.md` against `src/features/presentation/shortcuts.ts`, with spot checks in the running app.
   - Check that the CHANGELOG claims match the code: the part count, the concept count, and the lessons.
9. **Not verified** (list these explicitly):
   - the manual real-device checks (Windows Chrome/Edge, iPad Safari, Android Chrome);
   - the actual Vercel deploy;
   - the `v1.0.0` tag;
   - H1–H4;
   - the FPS gate.

## Verdict
PASS only if:
- every criterion verifiable in this environment is met with evidence;
- the 3-browser regression is green, after the :881 scoping;
- there is no blocker or major issue.

The owner-only steps stay "not verified" and do not count as unmet.

## Do not
- Edit anything outside `docs/qa/**` and `tests/e2e/**`.
- Deploy, push, tag, or make network calls to external services.
