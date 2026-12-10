# Stage 3 Brief: Making Lab Content (all teammates)

The product owner approved this stage on 2026-12-09. Stage 2 passed QA (`docs/qa/stage2-final2.md`). Its FPS gate is the one item still open: the owner measures it on reference hardware, and that can happen during Stage 3.

**Branch.** The owner commits Stage 1, and then Stage 2 on `feature/stage-2-assembly-engine`. Stage 3 work then moves to `feature/stage-3-making-content`. Until then, keep working in the tree. Your edits carry over.

**Acceptance criteria.** These are in `docs/development-roadmap.md`, under Stage 3.
- The MVP lesson set, all 10 lessons in `making-lab-curriculum.md` §1, is authored, validated and playable end-to-end.
- Every lesson has grade-differentiated explanations, hints, an experiment and a quiz.
- The scientific accuracy review is signed off: A03 signs it, and A04 runs its checklist.
- "Show solution" animates each assembly step, and "reset step" restores the step's start state.

The Stage 1 and 2 rules still apply:
- ownership, Change Requests and barrels;
- no commit or push, and no `console.log`;
- the §6 report format;
- the engine coverage gate (≥ 90% lines on `src/engine/**`).

## Decisions taken at kickoff (Leader)
- **Source of truth.** Lessons are authored from the outlines in `docs/making-lab-curriculum.md` §6. Parts and scenarios come from §7.
- **Scenario ids are free-form `KebabId`s**, so a new scenario needs no contract change. Use these ids:
  - `lever-balance`: the real implementation, replacing the stub.
  - `pulley-lift`: the real implementation. Param `mode: 'fixed' | 'movable'`.
  - **`winch`**: a separate id, not a mode of `pulley-lift`. Params `drumRadius`, `armLength`, `load`.
  - `cam-follower`: new.
  - `frame-rigidity`: gains a `load` param.
  - `vehicle`: gains an elastic energy source and a rolling-loss term.
- **No prismatic joint.** `cam-follower` drives the follower through `SimFrame.overrides`. The guide is static geometry: a beam with a `through` hole, or a `follower-guide` part if A01 needs one. If A01 finds that a contract change is unavoidable, they raise a CR. They do not work around the contract.
- **Rope and rubber band are scenario visuals**, not catalog parts. They are drawn between anchor ports that the scenario params name.
- **Photos.** There are no licensed photos yet, so Stage 3 lessons reference **no photo files**.
  - Where §6 calls for a photo, use a `sceneSnapshot`, a text choice, or leave it out.
  - The photo list in §8 stays an owner item for later.
- **Curriculum codes.** These go in `curriculumLinks[].note` only. They move into `standardCode` after a teacher checks them against the official text. Every lesson stays `status: "draft"`.
- **Expected values.** Every numeric expected value in a lesson must match a scenario fixture.
  - A03 supplies the hand-computed values (§6) to A01.
  - The golden test (`src/content-loader/golden-replay.test.ts`) covers every lesson on disk automatically: replay, start-unsatisfied, trials, and sim vs expected.

## Tasks

| ID | Owner | Task | Done when |
|---|---|---|---|
| L7 | Leader | Kickoff, CR triage, compile and golden-test support for new step shapes | Golden test green for all 10 lessons |
| A01-7 | A01 | Catalog 0.3.0: `base-plate`, `weight-1`, `drum`, `crank-long`, `pulley-m`, `hook-pin`, `cam-disc` (+ `follower-guide` if needed) | `validate:content` 0 errors; parts render; snap tests |
| A01-8 | A01 | Scenarios: `lever-balance`, `pulley-lift`, `winch`, `cam-follower`, `frame-rigidity` load, `vehicle` energy | Fixtures match §6 hand values; coverage gate holds |
| A01-9 | A01 | Scene visuals for the scenarios: rope, rubber band, load or cup, tilt, follower motion | Unit tests; visible in the player |
| A02-7 | A02 | Player support for all 10 lessons: new sim outputs in the record table, categorical and count IVs, any new step or quiz shapes the lessons use, and lab page ordering | Every step of every lesson renders without error (unit test over all lessons on disk) |
| A02-8 | A02 | Solution playback and reset across all assemble steps | `playSolution` completes and `resetToStepStart` restores, for every assemble step |
| A03-4 | A03 | Author the 8 lessons (JSON), with Korean labels for new parts | `validate:content` 0 errors and 0 missing-lesson warnings; golden test green |
| A03-5 | A03 | Scientific accuracy sign-off: per-lesson checklist in `docs/making-lab-curriculum.md` (claims, wording per band, misconceptions, expected values) | Checklist complete for all 10 lessons |
| A04-3 | A04 (Gemini) | Stage 3 QA at the end of the stage, including the accuracy checklist and a play-through of every lesson | `docs/qa/stage3-review.md` |

**A01-7: catalog 0.3.0.**
- Follow the specs in §7. Keep existing port ids stable.
- Bump the catalog version. Tell A03 the part ids and port ids as soon as they land.
- A03 adds the Korean names to `making-parts.ko.json`.

**A01-8: scenarios.** The fixtures come from §6. For example:

| Scenario | Fixture |
|---|---|
| `lever-balance` | left 1 weight at distance 4 vs right 2 weights at distance 2 → level; at distance 3 → right side down; at distance 5 → left side down |
| `pulley-lift`, fixed | force ratio 1, rope ratio 1 |
| `pulley-lift`, movable | force = (W + w) / 2, rope ratio 2 |
| `winch` | force = W·r/R; turns to lift h = h / (2πr), independent of the arm |
| `cam-follower` | travel = 2 × offset; displacement = offset × (1 − cos φ) |
| `frame-rigidity` with load | a flat pinned chain, including the collinear three-hinge case, **sags**; a truss stays rigid |
| `vehicle` with energy | more winds → farther, up to a limit; distance = turns × 2π × 2.5 |

**A03-4: authoring order.** Follow the order the parts land.
1. Existing parts only, so start now: `rolling-car-01`, `gear-spinner-01`, `strong-bridge-01`. `strong-bridge-01` can run without the load trial until A01 ships `frame-rigidity` load.
2. After catalog 0.3.0 and the scenarios: `seesaw-01`, `crank-winch-01`, `pulley-crane-01`, `rubber-car-01`, `cam-toy-01`.

Follow the accuracy notes in §6 for each band's wording:
- Do not say "토크".
- In g3-4, use "누르는 힘 / 당기는 힘", not "압축 / 인장".
- Never write "힘이 다 떨어져서 멈춰요".
- Never write "2배 감으면 2배 멀리".

## Integration order
1. **A01** ships catalog 0.3.0 first, then the scenarios. Meanwhile **A03** authors the three lessons that use existing parts.
2. **The Leader** runs the golden test after each lesson lands and triages failures: engine → A01, content → A03, compile → Leader.
3. **A02** makes the player handle every lesson and scenario output as they land.
4. **The Leader** runs `pnpm verify` plus `test:coverage`, announces a code freeze, then runs A04 QA.
