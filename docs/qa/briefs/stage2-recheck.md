# Brief: stage2-recheck: re-verify the Stage 2 QA findings

Your Stage 2 review (`docs/qa/stage2-review.md`) returned **FAIL**. Its findings have now been fixed. Re-verify every finding independently. Then do a short regression pass. Write the report to `docs/qa/stage2-recheck.md`, using the format in GEMINI.md.

For context, read `docs/qa/stage2-review.md` again, together with the Stage 2 sections of `docs/development-roadmap.md` and `docs/stage2-brief.md`.

## What changed (as claimed by the owners: verify each claim, don't trust it)

**Blocker 1: Trial A.**
- `compileLessonAssembly` now emits an entry for every trial visible in the band. A trial with no setupGoal gets the step start.
- The fallbacks in `features/lesson-player/lesson-runtime.ts` and `workspace-view.ts` now use `p.start`.
- The golden tests also replay each trial's simulation and compare the result to the authored `expected` values.

**Blocker 2: Student lock (`L`).**
- `<Workspace interaction="locked">` is set and `engine.setInteractionLock` is called.
- The tray and toolbar are hidden.
- Sim controls, record-table inputs and "조립 시연" are disabled.
- Scene keys are ignored.

**Major: Assembly sinking.** The root lift is applied on mount and whenever the engine changes (`scene/Workspace.tsx`). A fix to the drag-commit lift went into `Interaction.tsx`.

**Major: Tray tap.**
- On the tray side, a tap's pointerup no longer propagates.
- On the scene side, tap-to-place commits only on a second press that starts on the canvas.

**Major: Sim "처음으로".** It returns to idle ("준비"), releases the lock and repaints (shell `reset()` plus `stop()` in features).

**Major: Record table.** It is now laid out as stacked per-trial cards, with nothing clipped.

**Major: stable-tower camera.** The camera is set to `"front"` for build-01..04 and trial b. A teacher note was added.

**Minor fixes:**
- Engine tests were added in `src/engine/history-cr.test.ts`: per-command undo/redo, the 15.71 U fixture, CR-1 negatives, and orient 0–3.
- The perf harness uses a grid layout and the fog was extended.
- The dead demo chunks are gone from production `dist/`.

## Do
1. Run and record `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage` (quote the `src/engine` lines), `pnpm validate:content` and `pnpm build`.
2. Check production `dist/`:
   - No `WorkspaceDemo*` chunks.
   - No `dev/workspace`.
3. Update your specs in `tests/e2e/stage2-engine.spec.ts` and `tests/e2e/stage2-screenshots.spec.ts` where they need it. Keep the existing assertions, and **do not weaken** any check that failed before. Add tests for:
   - Trial A shows 24T→24T. "시뮬레이션 값 넣기" gives `1` / opposite. Trials B, C and D give 5, 0.2 and 1 / same.
   - stable-tower trial A gives "changes".
   - After `L`: `data-interaction="locked"`, the tray and toolbar are hidden, and the sim controls and record inputs are disabled. Pressing `]` or `Delete` changes nothing. After unlock, everything works again.
   - In a touch context, tapping a tray tile does **not** create a part. A second tap on the canvas does create one.
   - Run → pause → 처음으로 shows "준비".
   - At all 3 viewports: no record-table control clipped outside the side panel, and the trial labels have a horizontal layout (sensible width-to-height ratio).
4. Run `pnpm test:e2e`. All tests must pass. Retake the screenshots under `docs/qa/stage2-screenshots/` and look at every one:
   - The assemblies rest **on** the floor, with no wheel, gear or crank clipped.
   - stable-tower reads as a closed rectangle.
   - In the perf page, all of the cars are legible.
5. Check the new engine tests (`history-cr.test.ts`, `Interaction.test.tsx`, the shell reset tests) for real assertions against the minor gaps you reported.
6. Regression: the Stage 1 specs and the rest of the Stage 2 specs still pass.

## Verdict rules
- **PASS** only if every earlier blocker and major is fixed and backed by evidence, and no new blocker or major has appeared.
- FPS is still not verifiable. Record the SwiftShader readouts as before, with no pass or fail.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
