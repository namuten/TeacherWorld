# Brief: stage1-recheck — verify fixes for stage1-review findings

Your previous report is `docs/qa/stage1-review.md`. Since then the owners changed code and content. Verify each fix independently. Report file: `docs/qa/stage1-recheck.md` (same format; one row per previous finding: fixed / not fixed / partially, with evidence).

## Claimed fixes to verify
1. [major] PhaseStepper clipping at 1180×820 (A02): `src/features/lesson-player/TopBar.tsx` rewritten (inactive phases collapse to one dot below 1280px; active step auto-scrolls into view; edge fades).
2. [minor] Student mode TopBar (A02): while locked, TopBar hides back/band switcher/help/presentation/settings and disables stepper; side panel hides 교사용 tab and hint reveal.
3. [minor] features→app cycle (A02 + Leader): shared prefs/content hooks moved to `src/features/shared/`; `eslint.config.js` now forbids features → app.
4. [minor] gear-car q5 feedback (A03): `feedback.incorrect` split by band.
5. [minor] "대각선" in g1-2 (A03): kept as the part name "대각선 막대", introduced on first build, g1-2 keyTerm + teacher note added.
6. [minor] 비/비율 + chain direction (A03): keyTerm reworded with ":"; teacher notes on 비율 and chain-drive direction (misconception mc-gear-same-direction).
7. [minor] goalOverride not compiled (Leader): `compileAssembly` now appends `goalOverride`.
8. [minor] >500 kB chunk warning: deferred to Stage 2 (verify it is still only a warning, gz within budget).

## Also check (new since your last run)
- CR-4: camera presets are an enum in `src/contracts` (`CameraPresetId`); content is validated against it; the scene implements all 7 (`src/scene/camera-presets.ts`).
- 3D visuals (A01): background/plane #e7ebf1, stronger projector grid, `contrast` prop wired from the high-contrast setting, overview at 35° and top at ≈70°. Judge the assemble-step screenshots for readability.

## Do
- Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm validate:content`, `pnpm build`, `pnpm test:e2e`.
- Re-generate the screenshots (overwrite `docs/qa/stage1-screenshots/`). Add e2e assertions for fixes 1 and 2 in `tests/e2e/` (e.g. at 1180×820 the active step dot is fully inside the stepper's visible box; when locked, the settings link is not visible).
- Only edit `docs/qa/**` and `tests/e2e/**`.
