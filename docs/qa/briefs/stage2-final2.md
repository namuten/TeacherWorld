# Brief: stage2-final2 — confirm the stage2-final findings are fixed

Your final check (`docs/qa/stage2-final.md`) found one major issue and one minor issue. Both have been fixed. Confirm each fix independently, then run a short regression pass. Write the report to `docs/qa/stage2-final2.md` (format: see GEMINI.md).

## What the owner (A01) says changed (verify it; don't trust it)
**Major: tap-to-attach marker on an occupied shaft.**
- `attachMarkers()` in `src/scene/interaction-utils.ts` now places a male-shaft marker at the first free axial slot, using a new helper `firstFreeOffset()`.
- Each marker now carries its `PortRef`.
- `SnapQuery.target?: PortRef` is new (`src/engine/types.ts`, `src/engine/snap.ts`). When it is set, only that stationary port is considered, and the reach and radius checks are skipped.
- `Interaction.tsx` passes the marker's port as `target` when the pointer hits a marker.
- New unit tests are in `src/scene/scene-utils.test.ts`.

**Minor: stale PartToolbar.** `beginPlacement()` now emits `selectionChanged { instanceId: null }` when it clears a selection. The test is in `src/scene/WorkspaceScene.test.tsx`.

## Do
1. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage`, `pnpm validate:content` and `pnpm build`, and record the results. For coverage, quote the `src/engine` lines.
2. Run `pnpm test:e2e`. Every test must pass.
3. Add a touch e2e test on `stable-tower-01/build-02?band=g1-2` at 1180×820 that **taps the blue attach marker**, not empty space:
   - Place `pin-long` into the bottom beam.
   - Select `beam-7` from the tray and tap the marker on the pin.
   - Expect the snap to commit and progress to advance.
   - Continue until the step shows complete.
   - Take a screenshot showing the marker at the free slot before the tap.
   - If hitting the marker from Playwright is impractical, say so under "Not verified", and explain why.
4. Check that the marker is still correct on an empty shaft: for a pin with no beam yet, the marker sits at the port origin.
5. Check the toolbar: select a placed part, so the toolbar shows. Then tap a tray part. The toolbar must hide while placing.
6. Run a regression pass:
   - Assemble steps start at 0/n, then "조립 시연" completes them, then "처음부터" resets them.
   - The trial camera switches to `front`.
   - Student lock still blocks interaction.
   - Retake `docs/qa/stage2-screenshots/` and give them a quick look.

## Verdict
PASS only if both findings are fixed with evidence and no new blocker or major issue has appeared. Record FPS as not verifiable (SwiftShader), as before.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
