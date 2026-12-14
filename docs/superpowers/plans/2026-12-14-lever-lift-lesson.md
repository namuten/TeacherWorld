# Lever Lift Lesson Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the draft Making Lab lesson `making/lever-lift-01` 「영차! 지레로 무거운 돌 들기」 (g3-4 core, g5-6 extension), where students count how many weights it takes to lift a 3-weight "stone" from different push positions.

**Architecture:** Content-only change. The lesson JSON reuses seesaw-01's stand build and the existing `lever-balance` scenario. An engine unit test proves the builds commit with collisions on; the existing golden replay test checks every trial's expected `tilt`. Docs record the lesson design and curriculum/accuracy entries.

**Tech Stack:** JSON content validated by zod (`src/contracts`), Vitest, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-14-lever-lift-lesson-design.md`

## Global Constraints
- No changes to `src/contracts/**`, `src/engine/**` (except the test file in Task 1), `src/scene/**`, `content/catalogs/making-parts.json`, or `content/labs/making/seesaw-01.json`.
- Lesson `status: "draft"`. Bands `["g3-4", "g5-6"]`. `defaultMinutes: 40`; a 60-min session plan.
- Pivot: `beam-11` on `axle-8` through `hole-6`. Stone = 3 stacked `weight-1` at `hole-5`. Push positions: d1 `hole-7`, d2 `hole-8`, d3 `hole-9` (g5-6 only), d4 `hole-10`.
- Student text in Korean; no "토크"/"모멘트". g3-4 at most says "추 개수 × 받침점까지 칸 수".
- Caption fields (assembly instructions, experiment question) ≤ 24 chars × 3 lines (`docs/content-authoring-guide.ko.md` §caption rules).
- File ownership (`docs/agent-responsibilities.md`): engine test = A01; `content/**` and `docs/making-lab-curriculum.md` and `docs/lesson-designs/**` = A03.
- Agents never `git commit`/`git push`; at each "Commit" step, propose the message to the Leader instead.
- Done means `pnpm verify` passes (typecheck, lint, test, build).

## Review Focus
1. Four weights stacked at `hole-7` sit next to the axle (x gap ≈ 0.05): must commit with collisions on, or the d1 trial is dropped (spec fallback). Task 1 tests it.
2. A trial's `setupGoal` that adds weights must leave the step's goals unsatisfied at start and satisfied at end — the golden replay checks this; Task 2 runs it.
3. g5-6 students skip seesaw-01 (it has no g5-6 band): g5-6 intro/observe must introduce 받침점 itself. Task 2 step text, reviewed in Task 4 walk-through.
4. Caption overflow at 150 % text size in presentation mode. Task 4 walk-through at 150 %.
5. Trial ordering when the effort weights from the previous trial are still on the bar: each trial's `setupGoal` must remove them (`removeParts`) so the replay starts from the right state. Golden replay + Task 4 walk-through.

---

### Task 1: Engine build check for lever-lift setups (owner A01)

**Files:**
- Modify: `src/engine/sim-stage3.test.ts` (next to the existing `seesaw()` helper, ~line 44–80)

**Interfaces:**
- Consumes: the existing `seesaw(left, dl, right, dr)` helper and `setup(cmds, scenarioId, params?)` in that file (read them first; extend or add a sibling helper `leverLift(stone: number, push: number, pushDist: number): EngineCommand[]` that stacks `stone` weights at hole-5 and `push` weights at hole `6 + pushDist`).
- Produces: a pass/fail answer for d1 (4 weights at hole-7) that Task 2 needs.

- [ ] **Step 1: Write the tests** in a `describe('lever-balance: lever-lift-01')` block, with collisions **on**:
  - `leverLift(3, 4, 1)` builds with every command `ok` and sim gives `{ tilt: 'right-down', leftMoment: 3, rightMoment: 4 }`.
  - `leverLift(3, 2, 2)` → `{ tilt: 'right-down', rightMoment: 4 }`; `leverLift(3, 1, 2)` → `tilt: 'left-down'`.
  - `leverLift(3, 1, 4)` → `{ tilt: 'right-down', rightMoment: 4 }`.
  - `leverLift(3, 1, 3)` → `tilt: 'level'`; `leverLift(3, 2, 3)` → `{ tilt: 'right-down', rightMoment: 6 }`.
  - `leverLift(3, 3, 1)` → `tilt: 'level'` (one fewer than needed at d1 is not a lift).
- [ ] **Step 2: Run** `pnpm vitest run src/engine/sim-stage3.test.ts` — expected PASS (no engine change is planned). If the d1 stack (4 at hole-7) fails to commit, report the failing command's `detail` to the Leader; do not change engine code.
- [ ] **Step 3: Commit (propose):** `test(engine): cover lever-lift-01 weight stacks with collisions on`

### Task 2: Lesson content (owner A03)

**Files:**
- Create: `content/labs/making/lever-lift-01.json`
- Modify: `content/labs/making/lab.json` (insert `"making/lever-lift-01"` right after `"making/seesaw-01"` in `lessonOrder`)
- Modify (only if needed): `content/concepts.json`

**Interfaces:**
- Consumes: Task 1 result (keep or drop the d1 trial). Model the file on `content/labs/making/seesaw-01.json` (same top-level keys, build steps `build-01`, `build-02`, stand instance ids) and `strong-bridge-01.json` for a `kind: "count"` DV.
- Produces: lesson id `making/lever-lift-01`, experiment step id `exp-lift`, instance ids `bar`, `stone-1..3`, `push-*` — Task 3 copies its text.

- [ ] **Step 1: Write the lesson JSON** with:
  - `id` `making/lever-lift-01`, `labId` `making`, `version` `0.1.0`, `status` `draft`, `title` 「영차! 지레로 무거운 돌 들기」, `gradeBands` `["g3-4","g5-6"]`, `defaultMinutes` 40, sessionPlans 40 and 60, `prerequisites` `["making/seesaw-01"]`, `concepts` `["lever","fair-test","measurement"]`.
  - `keyQuestion`: g3-4 「무거운 돌을 조금의 힘으로 들어 올리려면 어디를 눌러야 할까요?」; g5-6 「추 1개로 추 3개짜리 돌을 들어 올릴 수 있을까요? 몇 칸 떨어진 곳을 눌러야 할까요?」
  - `curriculumLinks`: kr-2022, gradeGroup 3-4, 과학, area 운동과 에너지, alignment `core`, note 「[4과01-03] 지레를 이용하면 드는 힘의 크기가 달라짐(2차 자료로 확인, 원문 확인 필요).」 — no `standardCode`. g5-6 entry: alignment `enrichment`, note that it extends 3–4 content.
  - `misconceptions`: `mc-lever-push-near` (belief: 돌 가까이 누를수록 들기 쉽다; correction: 받침점에서 멀리 누를수록 적은 힘으로 들 수 있다) and `mc-sim-is-truth` (copy from seesaw-01).
  - `kit`: seesaw-01's parts with `weight-1` qty 7; extraMaterials same as seesaw-01 (7세트).
  - Steps (durations sum to 40): intro 3 · observe 4 · build-01..03 9 (stand, bar at hole-6, stone = 3 weights at hole-5) · `exp-lift` 14 · explain 4 · quiz 4 · wrap 2. g5-6 text in intro/observe introduces 받침점 and "추 개수 × 칸 수".
  - `exp-lift`: IV `iv-push-hole` (categorical d1/d2/d4, plus d3 for g5-6); DVs `dv-count` (`kind: "count"`, unit 개, label 「돌이 올라갈 때까지 올린 추 수」) and `dv-tilt` (`simOutput.key: "tilt"`; values `right-down` 돌이 올라가요, `level` 수평이에요, `left-down` 돌이 그대로예요). Trials (each `setupGoal` removes the previous trial's push weights and adds this trial's final stack):
    - `d1`: 4 weights at hole-7 → `dv-tilt` `right-down`, `dv-count` 「4개」
    - `d2`: 2 weights at hole-8 → `right-down`, 「2개」
    - `d4`: 1 weight at hole-10 → `right-down`, 「1개」
    - `d3` (bands g5-6): 2 weights at hole-9 → `right-down`, description 「1개면 수평(3 = 3), 2개면 올라가요(6 > 3).」
  - `simulation`: `{ scenarioId: "lever-balance", params: { beam: "bar" } }`; `classOrganization` `all-same`; `recordTable` true; `realVsSimNote` about a stiff pivot; hints per band.
  - explain / quiz (revealMode teacher: MC where to push for least force; TF 「받침점에서 멀리 누를수록 힘이 더 많이 든다」 = X; g5-6 calculation item using a hole within 7–11) / wrap (takeaways, 장도리·병따개 home connection, cleanup).
- [ ] **Step 2: Run** `pnpm vitest run src/content-loader` — expected PASS, including `golden-replay.test.ts` cases `making/lever-lift-01 @ g3-4` and `@ g5-6`.
- [ ] **Step 3: Check caption lengths** against the authoring-guide rule (≤ 24 chars × 3 lines) for every assemble instruction and the experiment question.
- [ ] **Step 4: Commit (propose):** `feat(content): add draft lever-lift-01 lesson`

### Task 3: Lesson design doc and curriculum records (owner A03)

**Files:**
- Create: `docs/lesson-designs/lever-lift-01.md` (copy structure of `docs/lesson-designs/seesaw-01.md`, with the ⚠️ draft notice as in the other draft designs, e.g. `strong-bridge-01.md`)
- Modify: `docs/lesson-designs/README.md` (counts 12 / 공개 4 / 초안 8; add a row to the 초안 table)
- Modify: `docs/making-lab-curriculum.md` §1 table (new row after seesaw), §6 outline (`6.9 making/lever-lift-01`), §9 table row [4과01-03] lessons list, §11 accuracy checklist `11.x lever-lift-01`

**Interfaces:**
- Consumes: final text of `content/labs/making/lever-lift-01.json` (Task 2). The design doc copies the app's sentences verbatim.

- [ ] **Step 1: Write the design doc and README row.** README row "무엇을 보여 주는 예시인가요": 「**시소의 짝 수업**: 같은 조립으로 질문만 바꾸기, 시뮬레이션 출력(기울기)과 **직접 세는 값(추 수)** 을 함께 기록하기」.
- [ ] **Step 2: Update `making-lab-curriculum.md`**; §11 entry lists the hand-computed checks (4×1, 2×2, 1×4 each > 3; 3×1 = 3 level; g5-6 2×3 = 6 > 3) as ✅ golden and the kit trial as ⏳.
- [ ] **Step 3: Run** `pnpm test` — expected PASS (help-link/doc tests, if any, still pass).
- [ ] **Step 4: Commit (propose):** `docs(guide): add lever-lift-01 design and curriculum entries`

### Task 4: Verify (Leader)

- [ ] **Step 1: Run** `pnpm verify` — expected exit 0.
- [ ] **Step 2: Preview walk-through:** `VITE_INCLUDE_DRAFTS=true pnpm dev` (see `docs/deployment.md` §0); open `making/lever-lift-01` in presentation mode at g3-4 and g5-6, text size 100 % and 150 %; step through every build step and trial; confirm no caption overflow and that trial results match expected.
- [ ] **Step 3:** Report results to the owner with the proposed commit messages.
