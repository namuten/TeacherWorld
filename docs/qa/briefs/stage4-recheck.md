# Brief: stage4-recheck — confirm the stage4-review findings are fixed

`docs/qa/stage4-review.md` found 8 major and 4 minor issues. The owners say all 12 are fixed. Confirm each one independently, then run a regression pass. Write the report to `docs/qa/stage4-recheck.md` using the format in GEMINI.md. Retake the screenshots that are affected into `docs/qa/stage4-screenshots/`.

## Checklist clarification (Leader)
`docs/qa/readability-checklist.md` R12 now follows WCAG 1.4.11. The ≥ 3:1 rule applies to **borders that identify a control**: buttons, inputs, quiz tiles, segmented controls and tray items. Purely decorative container dividers are exempt when the container can be identified without them. Update your R12 assertion to match, and say in the report exactly which elements you checked.

## What the owners say changed (verify it; don't trust it)
**A02**
1. HintCard:
   - It sits in the full-viewport layer at top-right and is clickable.
   - It never reaches the caption or the dock.
   - Its text is 28px in presentation.
2. Caption:
   - `max-w-[22em]` with `text-balance` and `break-keep`.
   - A02 reports the worst rendered line across all 108 assemble and experiment captions as 32 chars, at both 100% and 150%.
3. Text floors:
   - TimerPanel title is 28px, and the panel is wider so the 5분/10분 presets don't wrap.
   - ShortcutTable and ResumeBanner are 28px.
   - LockBadge, EnergyBar, Toast and PinDialog are 24px.
   - The `present:` variant also covers toasts outside the player root.
4. Gaps: `present:gap-3` on SegmentedControl, SimControls, PartsTray, PartToolbar and the TimerPanel rows.
5. Borders:
   - `--color-border-strong` is now #737c8b, at or above 3.5:1.
   - Control borders use it.
   - In high contrast, borders are 2px.
6. Esc: one `OVERLAY_STACK` list sets both the render order and the Esc order. Esc closes the topmost overlay first.
7. SimControls in presentation:
   - With 3 or more trials, they compact to A/B/C/D letters, and the selected trial's name is shown.
   - They are a full-width row, which fixes the 3D occlusion at 150%.
8. Unit-test timeouts are set explicitly, which fixes the coverage flake.

**A01**
1. `Shift+=` and `Shift+-` zoom. NumpadAdd and NumpadSubtract still work.
2. Reduced motion: every camera operation invalidates the frame. The new module is `camera-api.ts`.
3. The auto-quality sampler counts slow frames (up to a 0.5 s gap) while an animation is known to be running, so devices below 10 fps resolve to low.
4. WorkspaceDemo re-reads `?quality=` on `hashchange`.

## Leader pre-check (frozen tree)
- `pnpm verify` ran with 336 unit tests and content at 0/0.
- e2e: the first full run gave 92 passed and 1 failed: `stage2-engine.spec.ts:263`, where `part-toolbar` was not visible within 10 s. That test passed alone, and a second full run gave 93/93. Treat it as a possible flake under load.

## Do
1. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage` and `pnpm validate:content`, and record the results.
2. Run `pnpm test:e2e` **twice**. Report any test that fails in either run.
   - For `stage2-engine.spec.ts:263`, find the cause if it flakes: is it timing, or a real race in the selection/toolbar after the Stage 4 changes?
   - Fixing timing in the spec is allowed (`tests/e2e`). If it is a product race, report it.
3. Re-run `stage4-readability.spec.ts` with the R12 clarification, and `stage4-presentation.spec.ts`. Every R1–R17 must pass at 100% and 150%.
4. Retake and visually check these screenshots:
   - the open HintCard;
   - the TimerPanel;
   - the help overlay;
   - a compact SimControls at 100% and 150% for gear-car-01, confirming the 3D car is visible;
   - one caption per sampled lesson.
5. Check that the compact A/B/C/D trial buttons still tell the teacher which trial is selected (the visible name) and keep accessible names.
6. Regression: all Stage 1–3 tests pass.

## Verdict
PASS only if:
- all 12 findings are fixed with evidence;
- every measured readability rule passes;
- no new blocker or major has appeared.

H1–H4 stay not verified.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
