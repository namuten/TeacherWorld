# Brief: stage2-final — confirm the stage2-recheck findings are fixed

Your recheck (`docs/qa/stage2-recheck.md`) found one major issue and one minor issue. Both have been fixed. Confirm each fix independently, then run a short regression pass. Write the report to `docs/qa/stage2-final.md` (format: see GEMINI.md).

## What the owners say changed (verify it; don't trust it)
**Major: steps complete at start.**
- `compileLessonAssembly` now returns `goals` as the step's own goals followed by the structural goals carried over from earlier steps. It also adds a new `stepGoalCount` field.
- In `src/engine/validate.ts`, a bind whose name equals an existing instance id now binds only to that instance, and that instance is reserved for it.
- Goal progress is now computed over `results.slice(0, stepGoalCount)`. Completion is still decided by `satisfied`.
- The new golden test "assemble steps start unsatisfied and end satisfied" checks this for every assemble step in both lessons and all bands.

**Minor: trial camera.** `workspace-view.ts` now uses the active trial's `setupGoal.camera`, falling back to overview.

## Do
1. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage` and `pnpm validate:content`, and record the results. For coverage, quote the `src/engine` lines.
2. Run `pnpm test:e2e`. Every test must pass, including `stage2-engine.spec.ts:49` (assemble steps that add parts start unsatisfied).
3. Extend that e2e test with three checks:
   - On `stable-tower-01/build-04` (g1-2) and `gear-car-01/build-03`, the progress shows **0 / n**, where n is the step's own goal count, and no completion message is shown at start.
   - After "조립 시연" finishes, the step shows complete.
   - After "처음부터", the step is back to 0 / n.
4. Check that a student-style build still completes:
   - On `stable-tower-01/build-02` (g1-2), add the step's parts from the tray and connect them by tapping or dragging in a touch context.
   - If driving the 3D snap from Playwright is impractical, say so under "Not verified".
   - Then check that `validate-snap.test.ts` covers builds that use engine-generated ids.
5. Confirm the trial camera: switching stable-tower `exp-push` to trial b or c changes the camera to `front`. Take a screenshot as evidence.
6. Retake `docs/qa/stage2-screenshots/` and give them a quick look. Nothing should be clipped or sunk.

## Verdict
PASS only if both findings are fixed with evidence and no new blocker or major issue has appeared. Record FPS as not verifiable (SwiftShader), as before.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
