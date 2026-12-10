# Brief: stage3-review — Stage 3 Making Lab Content

Stage 3 is code-complete and the code is frozen. Review it against the Stage 3 acceptance criteria in `docs/development-roadmap.md`. The task list and the decisions taken at kickoff are in `docs/stage3-brief.md`.

Write the report to `docs/qa/stage3-review.md`, using the format in GEMINI.md. Put screenshots under `docs/qa/stage3-screenshots/`.

## What landed
- **10 Making lessons in `content/labs/making/`.**
  - Existing: stable-tower-01 and gear-car-01.
  - New: rolling-car-01, seesaw-01, strong-bridge-01, gear-spinner-01, crank-winch-01, pulley-crane-01, rubber-car-01 and cam-toy-01.
- **Catalog 0.3.0.**
  - New parts: base-plate, weight-1, drum, crank-long, pulley-m, hook-pin, cam-disc and follower-guide.
  - Towers stand on base-plate rails, pinned twice.
- **Scenarios.**
  - lever-balance, pulley-lift (fixed/movable), winch and cam-follower.
  - frame-rigidity gains a `load` option; vehicle gains a rubber-band energy source.
  - Scene visuals: rope, band, load, seesaw tilt, follower motion.
- **Player.**
  - Record-table cards show each trial's IV settings.
  - An energy bar for the rubber car.
  - A playback store: one solution playback at a time, cancelled on step change, reset or lock.
  - "조립 시연" is hidden when a step has no build commands.
- **Content and tests.**
  - The A03 accuracy checklist is in `docs/making-lab-curriculum.md` §11.
  - The departures from the outlines are listed in §10.
  - New unit tests: `src/app/all-lessons.test.tsx` and `solution-reset.test.ts`.

## Known before you start
**3 failing e2e tests in `tests/e2e/stage2-screenshots.spec.ts:79-81`.** The test asserts exactly 4 `<p>` elements per record row. Record cards now add a `<p>` per IV setting (`src/features/lesson-player/experiment.tsx:128-130`), so this assertion is stale; it is not a product bug.
- Fix the selector so it targets only the trial name: the first `p` in each row, or `p.font-bold`.
- Keep the horizontal-label check.
- Then confirm that the whole e2e suite passes.

## Do
1. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage` (quote the `src/engine` lines), `pnpm validate:content` and `pnpm build`. Record all the results.
2. Fix the stale assertion described above, then run `pnpm test:e2e`.
3. **Play-through e2e.** Add `tests/e2e/stage3-lessons.spec.ts`. For each of the 10 lessons, and each band the lesson supports:
   - Open the lesson and step through every step with "다음". There must be no page errors and no error boundary.
   - On every assemble step: press "조립 시연" and wait for the completion message, then press "처음부터" and expect progress back at 0/n.
   - On every experiment step: for each trial, select it, press "실행", wait, and press "시뮬레이션 값 넣기" (where present). The filled values must match the lesson's `expected` observations.
   - On quiz steps: answer, then check that feedback is shown.
   - If the full matrix is too slow, cover every lesson in at least one band, and every lesson × band in a lighter "visit every step" pass.
4. **Scientific accuracy.** Audit `docs/making-lab-curriculum.md` §11 against the lesson JSON and the engine fixtures (`src/engine/sim-stage3.test.ts`, `sim.test.ts`). For each lesson, check:
   - every numeric claim in student or teacher text matches the simulated or hand-computed value;
   - band wording rules: no "토크"; g3-4 says "누르는 힘 / 당기는 힘", not "압축 / 인장"; g1-2 uses short sentences;
   - banned student-facing phrases appear nowhere in student text: "힘이 다 떨어져서 멈춰요", "2배 감으면 2배 멀리";
   - the physics is right in these spots: king-post truss forces (rafters pushed, post and bottom chord pulled), movable pulley (W+w)/2 with rope ×2, the fixed pulley changes direction only, the winch force W·r/R with the same number of turns for both arms, cam travel 2 × offset, and the seesaw balance at 1×4 = 2×2;
   - quiz answers are correct and there is exactly one correct choice per MC item.

   Put the results in a per-lesson table.
5. **Visuals.** Take screenshots at 1366×768 of a rest frame and a mid-run frame for seesaw-01, crank-winch-01, pulley-crane-01, cam-toy-01 (all 3 hub trials), strong-bridge-01 (flat vs truss under load) and rubber-car-01. Check that:
   - towers stand upright on the base plate;
   - the movable pulley block hangs under the fixed pulley at rest, not at the origin or inside the plate;
   - the cam follower tip touches the cam at rest and while turning, for every hub;
   - rope and band visuals connect the right anchors;
   - nothing is clipped or sunk into the floor.
6. **Touch.** At 1180×820, run one student-style touch build of a base-plate tower (2 pins) in seesaw-01 or crank-winch-01, using the tray and the attach markers.
7. **Regression.** All Stage 1 and Stage 2 e2e tests still pass. Retake the Stage 2 screenshots.

## Verdict
**PASS** requires all of the following:
- every criterion is met, or is honestly marked not verifiable;
- there are no blocker or major findings;
- there are no scientific errors in student-facing content.

The real-kit pilot values (🧪), the official curriculum codes and the photos are out of scope. List them under "Not verified". The FPS readout stays not verifiable (SwiftShader).

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
