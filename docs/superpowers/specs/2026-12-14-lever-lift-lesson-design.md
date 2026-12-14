# Lever lift lesson (`making/lever-lift-01`) — design

Date: 2026-12-14 · Branch: `feature/stage-6-lever-lift` · Status: approved by owner 2026-12-14

## Intent
Add a new Making Lab lesson about **using a lever to lift a heavy thing with less force**. The 2022
curriculum code [4과01-03] says students learn that tools such as levers change how much force it takes
to lift something. Today `seesaw-01` covers *balance* ([4과01-02]); no lesson covers *lifting with less
force*. This lesson is the "lifting" pair to the seesaw lesson: same kind of build, new question.

## Goals
- A complete lesson JSON `content/labs/making/lever-lift-01.json`, `status: "draft"`, that validates
  and runs in the lesson player and presentation mode (preview build with `VITE_INCLUDE_DRAFTS=true`).
- Students see that the **farther from the pivot you push, the fewer weights it takes to lift the load**.
- A filled-in lesson design doc `docs/lesson-designs/lever-lift-01.md` (Appendix A template), like the others.
- Curriculum and accuracy records updated so the lesson can later pass the publish checks.

## Non-goals
- No engine, scene, contract or part-catalog change. Uses the existing `lever-balance` scenario and parts.
- No moving the pivot (bar weight is not simulated — see Constraints) and no 2nd/3rd-class levers.
- No webtoon in this change. No publishing (stays `draft`; publish needs kit trial + teacher review).
- No change to the published `seesaw-01` lesson.

## Anti-goals
- Screen and real kit must not disagree: every expected result must hold with the real kit (pivot at the
  bar centre, so bar weight cancels).
- No "토크"/"모멘트" in student text; g3-4 says "추 개수 × 받침점까지 칸 수" at most.
- Must not read as a copy of the seesaw lesson: story, key question, experiment and quiz are about lifting.

## Constraints (found in the code)
- `lever-balance` (`src/engine/sim/lever.ts`): beam on one axle; `weight-1` parts (mass 1, stackable via
  `stack` port) in beam holes; output `tilt` = `level | left-down | right-down`. Beams have no mass, so the
  pivot must stay at the bar centre (`beam-11`, `hole-6`) for kit and screen to agree.
- Weights only push down, so load and effort sit on opposite sides of the pivot (1st-class lever).
- Reuse seesaw stand build (base plate, two `beam-7` towers, `axle-8`, `beam-11`) — known to snap well.

## Approaches (owner picked A)
- **A. Change where you push (chosen).** Pivot fixed at the centre, load fixed near the pivot, move the
  effort weight outward and see when the load lifts. No development; kit matches screen.
- B. Move the pivot. Closest to real tools (crowbar), but bar weight is not simulated → kit and screen
  disagree unless the engine gains bar mass.
- C. Three lever classes. Needs an upward-force simulation and is above the g3-4 level.

## Design
### Lesson basics (my calls — owner can override)
- id `making/lever-lift-01`, title 「영차! 지레로 무거운 돌 들기」 (working title).
- Bands **g3-4 (core, [4과01-03])** and **g5-6 (extension: multiply to predict)**. No g1-2.
- 40 min default, 60 min session plan. `prerequisites`: `making/seesaw-01`. seesaw-01 has no g5-6 band,
  so the g5-6 intro/observe text briefly introduces 받침점 and "추 개수 × 칸 수" itself (my call).
- Concepts: `lever`, `fair-test` (+ `measurement` if used). No new concept unless the builder finds the
  existing ones insufficient (then add `lever-force` to `content/concepts.json`).
- `lab.json` `lessonOrder`: insert right after `making/seesaw-01`.

### Story and key question
- g3-4: 「무거운 돌을 조금의 힘으로 들어 올리려면 어디를 눌러야 할까요?」
- g5-6: 「추 1개로 추 3개짜리 돌을 들어 올릴 수 있을까요? 몇 칸 떨어진 곳을 눌러야 할까요?」
- The load ("돌") = 3 stacked `weight-1` at `hole-5` (1 space left of the pivot). The effort ("내 손") =
  `weight-1` on the right side.

### Steps (same shape as seesaw-01)
intro → observe (예상) → build (stand + bar + load, 3 steps; reuse seesaw build steps) → experiment →
explain → quiz → wrap. Durations sum to 40.

### Experiment `exp-lift` — "how many weights does it take to lift the stone?"
Owner decision (2026-12-14, after builder check): the seesaw g3-4 experiment already moves one weight and
watches the tilt, so this lesson instead **counts the weights needed to lift** at each push position. This
shows "the force needed changes" directly and avoids near-level results that a stiff kit pivot blurs.
- IV: push position on the right (distance from pivot): d1 (hole-7), d2 (hole-8), d4 (hole-10).
- Students add effort weights one at a time at that hole until the stone goes up, and record the count.
- DVs:
  - `dv-count` — weights needed to lift (recorded by students; numeric; not a sim output). Expected 4 / 2 / 1.
  - `dv-tilt` — sim output `tilt` for the trial's final setup (labels: 돌이 올라가요 = `right-down`,
    수평이에요 = `level`, 돌이 그대로예요 = `left-down`). Expected `right-down` in all three trials
    (4×1 = 4, 2×2 = 4, 1×4 = 4, each > 3 × 1 = 3). Checked by the golden replay test.
- Controlled: stone = 3 weights stacked at hole-5 (d1 left); same weights; pivot at hole-6.
- g5-6 extension trial: d3 (hole-9) — predict by multiplying first. 1 weight → 3 = 3 → `level` (not
  lifted yet), 2 weights → 6 > 3 → lifted. Teaches "equal = balance, more = lift".
- If 4 weights stacked at hole-7 collide with the axle/stand (x gap is tight), the builder reports it;
  fallback: drop the d1 trial and use d2 / d4 only (plus a recap that "pushing next to the stone takes
  as much as the stone").
- `realVsSimNote` about a stiff pivot.
- Kit: `weight-1` ×7 per pair (stone 3 + up to 4 effort) — 🧪 pending kit trial.

### Explain, quiz, wrap
- Explain: farther from the pivot = less force needed; real tools (장도리, 시소, 병따개 as later reading).
- Quiz (revealMode teacher): MC where to push to lift with least force; TF 「받침점에서 멀리 누를수록 힘이 더 많이
  든다」 (X); g5-6 calculation item (load 2 at d3 → where does 1 weight balance? d6 not on bar → "can't";
  builder picks a valid one within holes 7–11).
- Misconceptions: `mc-lever-push-near` (closer to the load = easier), plus `mc-sim-is-truth`.

### Docs to update
- `docs/lesson-designs/lever-lift-01.md` (new) and the table in `docs/lesson-designs/README.md` (draft list).
- `docs/making-lab-curriculum.md`: §1 sequence row, a §6-style outline, a §11 accuracy checklist entry.

### Verification
- Golden sim test for the trials (co-located with the engine's existing lever tests or a content test,
  following how seesaw trials are checked).
- `pnpm verify` passes. Preview build: walk the lesson in presentation mode at g3-4 and g5-6.
- Captions: every ✎ field ≤ 24 chars × 3 lines (authoring guide rule).

## Left to the builder
- Exact Korean text of every step, hints, quiz feedback (follow seesaw-01 voice and the authoring guide).
- Build-step targets/instance ids (copy seesaw-01's stand steps, then add the load stack).
- Whether `dv-count` is one trial per position with a numeric expected value, following how
  strong-bridge-01 records its hand-counted coin value.

## Verified by the builder check (2026-12-14)
- Hole arithmetic and `lever-balance` outputs match the design; 3 weights stacked at hole-5 commit
  without collision. `src/content-loader/golden-replay.test.ts` replays every trial's `expected` against
  the simulation (drafts included) with `collision: 'off'`, so add a collision-on build check using the
  `seesaw()` helper in `src/engine/sim-stage3.test.ts`.
