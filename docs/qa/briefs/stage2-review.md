# Brief: stage2-review — Stage 2 gate review (Reusable 3D Assembly Engine)

You are reviewing the integrated Stage 2 work. Be independent and base every finding on evidence. Write the report to `docs/qa/stage2-review.md`, in the format given in GEMINI.md.

## What to check against
- **Acceptance criteria:** every checkbox under "Stage 2 — Reusable 3D Assembly Engine" in `docs/development-roadmap.md`.
- **Tasks and kickoff decisions:** `docs/stage2-brief.md`.
- **Contract changes:** CR-1, CR-5 and CR-6 in `docs/change-requests.md`.
- **Architecture:** sections §4, §5 (including the Stage 2 amendment) and §6 of `docs/architecture.md`.

## Context
- **Draft lessons.** The two lessons are still `status: "draft"`. The e2e tests run against `dist-e2e/`, which is built with `VITE_INCLUDE_DRAFTS=true`.
- **Dev route.** That same build includes the dev route `#/dev/workspace`. Adding `?perf=60` loads about 60 parts and shows an FPS readout.
- **WebGL is software-rendered.** Headless Chromium draws WebGL with SwiftShader, so its FPS numbers are **not** evidence for the FPS criterion. Record the numbers anyway and label them "SwiftShader, not reference hardware". Do not mark that criterion passed or failed. The Leader measures it on real devices.
- **Stubs that are expected.** `lever-balance` and `pulley-lift` are stubs that return `noDriver` until Stage 3. They are not bugs.
- **Expected warnings.** The 10 content warnings point to lessons not written yet.
- **Coverage gate.** `pnpm test:coverage` enforces at least 90% line coverage on `src/engine/**`.

## Do
1. **Run and record** these commands: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage` (quote the `src/engine` line), `pnpm validate:content`, `pnpm build`. Note any warning about chunk size.
2. **Check the golden replay test.** In `src/content-loader/golden-replay.test.ts`, confirm the replay cases actually ran and were not skipped. Read `compile-lesson.ts` and say whether trials branch from the step start.
3. **Check engine behaviour from the unit tests.** Read the engine tests and find gaps against each criterion:
   - undo/redo for every mutating command
   - serialize → load round-trips exactly
   - `loadAssembly` resets history
   - snap honours `through` (CR-1)
   - `connect` honours `axialOffset` and `orient` (CR-5)
   - Simulation fixtures against A03's hand-computed values:
     - gear-car ratios 1, 5, 0.2 and 1
     - directions: opposite in trials A–C, same in trial D (with the idler gear)
     - wheel travel 15.71 U per turn
     - stable-tower: unbraced frame has DOF 1 and changes shape; braced frame stays
   - If a criterion has no test, file a finding.
4. **Write Playwright specs** in `tests/e2e/`. Keep the existing specs. Then run `pnpm test:e2e`. The new specs must cover:
   - Assemble step (stable-tower, g1-2):
     - The workspace mounts with no page errors and the part tray is visible.
     - "정답 보기"/ghost, "조립 시연" (`playSolution`) and "처음부터" run without errors.
     - Goal progress reaches complete after the solution plays.
   - Undo and redo through the buttons and `Ctrl+Z` / `Ctrl+Shift+Z`. Moving to the next step and pressing `Ctrl+Z` must **not** bring back the previous step's build.
   - Experiment step (gear-car, g5-6):
     - Pick a trial, then run, pause and reset; change the speed.
     - "시뮬레이션 값 넣기" fills the record table. Check the values against the expected ratios and directions.
   - Touch:
     - Use a touch-enabled context (`hasTouch: true`, 1180×820).
     - Swiping the tray must not scroll the page.
     - A tap on a tray tile starts placement.
     - Every selection-toolbar button is at least 44×44 px.
   - Student lock (`L`) blocks assembly interaction and simulation controls.
   - Dev route:
     - `#/dev/workspace?perf=60` renders, and its FPS readout is recorded (SwiftShader).
     - Separately, confirm that the production `dist/` has no dev route (grep the built `dist/` for `dev/workspace` after `pnpm build`).
   - Screenshots of the assemble step, the experiment step (sim running and the record table) and the dev perf page, at 1920×1080, 1366×768 and 1180×820. Save them under `docs/qa/stage2-screenshots/`. Look at each one and note overflow, overlap, or 3D parts that are missing or rendered wrong (for example, a frame lying flat instead of upright).
5. **Review the science.** Check the content changes (`axialOffset`, `orient`, the new trial setups and `simOutput`) in `content/labs/making/*.json`:
   - Are the trial C/D builds physically right?
   - Does each record-table mapping produce the expected answer?
   - Cite JSON paths for every finding.
6. **Check the layer rules.**
   - `src/engine` imports no React, three or DOM.
   - `src/scene` does not import content-loader or features.
   - The dev route is excluded from production.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`. Do not change configs, `package.json`, `src` or `content`. If something must change, file a finding and suggest an owner.
