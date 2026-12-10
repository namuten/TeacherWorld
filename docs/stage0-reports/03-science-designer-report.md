# Stage 0 Report — Agent 03: Science Learning Designer

Status: Draft — for Team Leader review
Scope: learning model for Making Lab (만들기 실험실), curriculum alignment, lesson flow, misconceptions, open questions, disagreements with the baseline.
Companion docs:
- `docs/content-schema.md` — content schema proposal (TS sketches, ID rules, validation, authoring guide)
- `docs/making-lab-curriculum.md` — MVP lesson outlines + 2 fully specified exemplar lessons

---

## 1. Design principles

1. **Physical kit first, screen second.** Students build with real parts at their desks. The display shows *what to build next*, *what you cannot see* (tooth counting, force arrows, slow motion, invisible energy) and *what-if variations* the kit cannot do quickly. It never replaces building.
2. **One big idea per lesson.** Each lesson has one key question (핵심 질문) and one testable experiment.
3. **Predict → test → explain.** Every lesson asks for a prediction before the experiment. Wrong predictions are welcome: they are where learning happens.
4. **Teacher-led pacing.** The teacher advances steps on the classroom display. No step auto-advances. Every step can be skipped. Timing follows session length (40/60/80 min).
5. **Honest simulation.** The simulation is idealized (no wobble, little friction). When the real kit gives different results, that is a teaching point (“왜 화면과 다를까?”), not a bug to hide.
6. **Grade-variant text, same lesson.** One lesson file serves several grade bands. Text, quiz items and experiment depth vary by band. Build steps usually stay the same.

---

## 2. Grade bands

I propose **three bands that follow the Korean curriculum's grade groups (학년군)**:

| Band ID | Grades | Curriculum context (2022 개정) | Cognitive profile | Measurement | Reasoning target |
|---|---|---|---|---|---|
| `g1-2` | 1–2 | 통합교과 — 슬기로운 생활 (탐구·관찰), 즐거운 생활 (만들기·놀이) | Concrete, play-driven; early readers (grade 1 reads slowly). Short attention span (~10 min per activity) | Non-standard units (막대 구멍 몇 칸, 발걸음); comparison words (더 길다/더 멀리) | Notice, compare, sort. “어떻게 되었나요?” |
| `g3-4` | 3–4 | 과학 3–4학년군 — 탐구 기능 (관찰, 측정, 예상, 분류, 추리), 힘·물체의 무게 관련 단원 | Can follow 5–8 step instructions; first science terms | Ruler (cm), counting turns, simple record table | Change **one thing** and compare (informal fair test). “왜 그럴까?” |
| `g5-6` | 5 (6 later) | 과학 5–6학년군 — 물체의 운동(속력), 에너지와 생활, 변인 통제; 실과 (기술) | Ratios and fractions (5th grade math), can handle multi-variable tables | cm/m, seconds, 3 trials + average | Formal fair test: 다르게 할 조건 / 같게 할 조건; trade-offs (speed vs. force); energy transfer |

Why `g5-6` and not `g5`: the national curriculum groups grades 5–6, and 6th grade is a likely next customer. Using `g5-6` now avoids a schema change later. MVP content only targets 5th grade within that band. (See §8, disagreement D1.)

A lesson declares one or more bands (`gradeBands: ["g3-4", "g5-6"]`). Text falls back from a band-specific variant to the shared `all` text (see schema doc §5.2).

---

## 3. Curriculum alignment (loose)

> ⚠️ **Verification needed.** I cite unit and area names from the 2022 개정 교육과정 from memory. Before publishing, check exact achievement-standard codes (성취기준 코드, e.g. `[4과..-..]`) and textbook unit titles against the official document (교육부 고시 제2022-33호) and current 검정 textbooks. The schema stores codes as optional strings for this reason (`curriculumLinks[].standardCode`).

| Concept the kit teaches | g1-2 (통합교과) | g3-4 (과학) | g5-6 (과학/실과) |
|---|---|---|---|
| Shapes & stability (세모/네모, 튼튼함) | 슬기로운 생활: 주변 물건의 모양 관찰·분류; 즐거운 생활: 만들기 | Structures, how shape affects strength (enrichment) | Truss structures, load (enrichment; 실과 기술 연결) |
| Structures / bridges | — (play only) | Enrichment; 힘의 방향 | Load distribution, truss vs. beam |
| Balance / levers (수평 잡기, 지레) | Seesaw play, heavier side goes down | 무게와 수평 잡기 (힘·무게 관련 단원) | 받침점·힘점·작용점; lever trade-off (enrichment) |
| Wheels & axles | Rolling vs. sliding (놀이) | 바퀴와 축, surface comparison | Wheel-and-axle as force multiplier (crank, winch) |
| Gears | Turning together (play) | Direction, more/fewer turns | Gear ratio, speed ↔ force trade-off |
| Pulleys | — | Fixed pulley changes direction | Fixed vs. movable pulley, force vs. rope length |
| Cranks / cams | Handle turns things | Crank = turning handle | Motion conversion (rotation → up-down) |
| Friction | Smooth vs. rough floors | Friction slows sliding/rolling; grip | Friction as useful and as loss |
| Force & motion | Push/pull makes things move | 힘의 크기·방향, 물체의 무게 | 물체의 운동: 속력 = 거리 ÷ 시간 |
| Energy transfer (rubber band, spring) | Stretch → snaps back | Stretched band can make things move | 에너지와 생활: elastic energy → motion energy |
| Measurement | Non-standard units | cm, counting, record tables | Repeated trials, average, ratio |

Science inquiry skills (탐구 기능) map directly onto our lesson flow: 관찰 → observe step, 예상 → prediction prompt, 측정·기록 → experiment record table, 추리·결론 → explain step, 의사소통 → wrap-up talk.

Note on levers and pulleys: in the 2015 curriculum these were mostly removed from elementary science; in the 2022 version check whether they appear in 3–4 (힘과 우리 생활 or similar) or only in 실과. Either way they are excellent **enrichment** for after-school classes, which are not bound to the textbook. Lessons will be labeled `alignment: "core" | "enrichment"` per link.

---

## 4. Standard lesson flow

Steps map 1:1 to schema `LessonStep.kind`.

| # | Step (kind) | Korean label | What happens in class | Digital role |
|---|---|---|---|---|
| 1 | `intro` | 도입 | Hook: photo/video of a real machine; key question on screen | Full-screen image + key question |
| 2 | `observe` | 관찰·예상 | Students hold and look at the parts; predict the result | Rotatable 3D part, labeled hotspots; class prediction poll (show of hands, teacher taps tally) |
| 3 | `assemble` (×N) | 조립 | Students build step by step with the real kit | Exploded 3D view of the current step, highlighted new parts, rotate/zoom; hint on request |
| 4 | `experiment` | 실험 | Change one condition, observe, record | Record table on screen; simulation of the same setup (slow-mo, counters, arrows); what-if slider |
| 5 | `explain` | 설명 | Teacher explains with grade-appropriate text | Animated diagram; key term card |
| 6 | `quiz` | 확인 퀴즈 | 3–5 items, whole class answers (hands, cards, or one student at the board/tablet) | Big buttons, instant feedback text, answer reveal controlled by teacher |
| 7 | `wrapUp` | 정리 | 3 take-aways, reflection question, clean-up | Summary card, “next time” teaser |

### Timing templates (teacher-led)

Durations are guidelines shown to the teacher, never enforced.

| Step | 40 min | 60 min (default) | 80 min |
|---|---|---|---|
| 도입 | 3 | 5 | 5 |
| 관찰·예상 | 4 | 5 | 8 |
| 조립 | 15 | 20 | 25 |
| 실험 | 8 | 12 | 20 (+ extension trial) |
| 설명 | 4 | 6 | 8 |
| 확인 퀴즈 | 3 | 5 | 6 |
| 정리 (incl. clean-up) | 3 | 7 | 8 |

- 40 min: skip steps flagged `optional`, use fewer quiz items (`quiz.minItemsForShortSession`), teacher may pre-build part of the model.
- 80 min: run `extension` trials and the free-build challenge (자유 만들기 도전).
- **Clean-up is part of the lesson** (parts count back into the box). Kit loss is a real operating cost for after-school teachers; the wrap-up step shows a parts checklist.
- Grades 1–2: split assembly into chunks of ≤ 3 steps with a short “check together” pause (교사 확인) between chunks.

### How digital complements the kit (not replaces)

| Kit does best | Screen does best |
|---|---|
| Hands-on building, fine motor skills | Showing the *next* step clearly to 20 students at once |
| Real friction, real wobble, real “it fell apart” | Making invisible things visible: tooth-by-tooth counting, force arrows, energy bar |
| Felt effort (heavy/light crank) | Slow motion and replay |
| Ownership (“my car”) | Instant what-if (other gear sizes, longer lever) without rebuilding |
| | A common reference picture for class discussion |

Rules for content authors:
- An `assemble` step must describe an action the student does with **real parts**. The 3D view mirrors it.
- An `experiment` must be doable with the real kit. Simulation is an optional companion (`simulation` field), never the only way to get the result.
- Quiz items should be answerable from what students saw on their desks, not only from the screen.

---

## 5. Common misconceptions (to address in content)

Each lesson lists the misconceptions it targets (`misconceptions[]` in the schema). Master list for Making Lab:

| ID | Misconception (student belief) | Scientific view | Where addressed |
|---|---|---|---|
| `mc-shape-material` | “It's strong because the plastic is strong.” | Shape matters: a triangle is rigid because 3 fixed sides allow only one shape; a pinned square can rack. | stable-tower-01, strong-bridge-01 |
| `mc-heavy-stable` | “Heavier = always more stable.” | Stability depends on a wide base and a low center of mass. | stable-tower-01 (extension), seesaw-01 |
| `mc-big-gear-faster` | “The big gear spins faster.” | Meshed gears move the same number of teeth past each other; the gear with **fewer** teeth makes **more** turns. | gear-spinner-01, gear-car-01 |
| `mc-gear-same-direction` | “Touching gears turn the same way.” | Directly meshed gears turn in **opposite** directions; an idler gear in between restores the direction without changing the ratio. | gear-spinner-01, gear-car-01 |
| `mc-free-lunch` | “Machines make work disappear / create force.” | Simple machines trade force for distance (or speed). Less force → move farther/more turns. Friction always takes a little extra. | crank-winch-01, pulley-crane-01, gear-car-01 |
| `mc-fixed-pulley-halves` | “Any pulley makes lifting easier.” | A single fixed pulley only changes direction (force ≈ same). A movable pulley roughly halves the force but doubles the rope pulled. | pulley-crane-01 |
| `mc-motion-needs-force` | “A moving thing stops because its force runs out.” | Moving things slow down because friction/air push against them. Without those, they would keep moving. | rolling-car-01, rubber-car-01 |
| `mc-friction-bad` | “Friction is always bad.” | Friction lets wheels grip and lets us walk; too little friction = wheels spin in place. | rolling-car-01, rubber-car-01 |
| `mc-rubber-force-stored` | “The rubber band stores force.” | It stores **energy** (탄성 에너지) which turns into motion energy. (For g1-2 just say “힘을 모아 둔다” is avoided; use “감아 두면 나중에 움직여요”.) | rubber-car-01 |
| `mc-more-always-better` | “More winds/longer lever always gives a better result without limit.” | Real systems hit limits: band breaks, wheels slip, parts bend. | rubber-car-01, crank-winch-01 |
| `mc-lever-heavier-side` | “The heavier side always goes down.” | What matters is weight × distance from the pivot. A light child far from the pivot can balance a heavy child close to it. | seesaw-01 |
| `mc-sim-is-truth` | “The screen is right and my build is wrong.” | Simulation is a model. Real parts have friction and wobble. Differences are data. | all lessons (explain step) |

Language-level caution: avoid saying “힘이 저장된다”, “기어가 힘을 만든다”, “큰 톱니바퀴가 더 빠르다”. In g5-6, “돌리는 힘” is the kid-friendly word for torque; teacher notes name the formal concept (토크, 일의 원리) for the teacher only.

---

## 6. Safety notes that belong in content

- Rubber bands and springs: aim away from faces; release slowly. (`teacherNotes[].kind = "safety"`)
- Gears and cranks: fingers away from meshing teeth while turning.
- Rolling cars and launchers: run on the floor along a cleared lane, never toward people.
- Small parts (pins, bushings): count back into the box; younger siblings at home (take-home builds).
- Lifting experiments: loads under ~200 g; never stand under a lifted load.

---

## 7. MVP curriculum summary

Ten lessons, ordered as a spiral (details in `docs/making-lab-curriculum.md`):

| # | ID | Title (ko) | Bands | Big idea |
|---|---|---|---|---|
| 1 | `making/stable-tower-01` | 흔들흔들 네모, 튼튼한 세모 | g1-2 (g3-4 ext.) | Triangles make frames rigid ★ exemplar |
| 2 | `making/rolling-car-01` | 데굴데굴 바퀴 자동차 | g1-2 | Wheels & axles; surface changes distance |
| 3 | `making/seesaw-01` | 균형 잡는 시소 | g1-2, g3-4 | Balance: weight and distance from pivot |
| 4 | `making/strong-bridge-01` | 튼튼한 다리 만들기 | g3-4 | Truss vs. simple beam bridge |
| 5 | `making/gear-spinner-01` | 빙글빙글 톱니바퀴 | g3-4 | Gear direction, idler gear |
| 6 | `making/crank-winch-01` | 영차영차 감아올리기 | g3-4, g5-6 | Crank (wheel & axle) trades force for distance |
| 7 | `making/gear-car-01` | 톱니바퀴 자동차 | g3-4, g5-6 | Gear ratio: turns and turning effort ★ exemplar |
| 8 | `making/pulley-crane-01` | 도르래 기중기 | g5-6 | Fixed vs. movable pulley |
| 9 | `making/rubber-car-01` | 고무줄 동력 자동차 | g5-6 | Elastic energy → motion; repeated trials |
| 10 | `making/cam-toy-01` | 들썩들썩 캠 장난감 | g5-6 (ext.) | Rotation → up-and-down motion |

---

## 8. Disagreements / proposed changes to the baseline

| ID | Baseline says | Proposal | Reason |
|---|---|---|---|
| D1 | Users are grades 1–5. | Keep grades 1–5 as the *target*, but model grade bands as `g1-2`, `g3-4`, `g5-6`. | Matches 학년군 in the national curriculum; adding 6th grade later is content-only. |
| D2 | “Student-facing text is Korean. Code, identifiers, filenames, technical docs are English.” | Clarify that **teacher-facing text in content (teacher notes, answer keys) is also Korean**. Only identifiers and schema keys are English. | Users are Korean after-school teachers. |
| D3 | `content/catalogs/making-parts.json` listed under Science Designer, part models under 3D Engineer. | **Split ownership of the catalog.** 3D Engineer owns geometry, part IDs and port IDs. Science Designer owns the kid-facing Korean names (by grade band) and glossary. Option: two files, `making-parts.json` (3D) + `making-parts.ko.json` (names), joined by part ID at load time. | Avoids two agents editing one file; keeps naming consistent with the glossary (e.g. “막대” for g1-2, “빔(막대)” for g3+). |
| D4 | Hard rule 3: content references parts by string IDs. | Extend the same rule to **simulation scenarios**: content references `simulation.scenarioId` + plain params; the engine exports a scenario registry (pure TS) that content-loader validates against. | Keeps content data-only and lets the loader catch typos at build time. Needs 3D Engineer agreement. |
| D5 | Media location not specified beyond `public/assets/models/`. | Add `public/assets/content/<lab>/<lesson-slug>/` for lesson images/video, owned by Science Designer. Models stay in `public/assets/models/`. | Separates lesson media from part models; clear ownership. |
| D6 | No student accounts, localStorage only. | Agree. Add: quiz results are **class-level** (teacher tallies), never stored per student. The schema has no scoring persistence fields. | Privacy for minors; matches teacher-led model. |
| D7 | Content format: JSON. | Agree for MVP. Note: long Korean text in JSON is error-prone (escaping, no comments). If authoring pain shows up, consider YAML/JSON5 source compiled to JSON. Not needed now. | Authoring ergonomics later. |

None of these block Stage 1.

---

## 9. Open questions

1. **Which physical kit exactly?** Brand/model, part list, quantities per box. Exemplar lessons assume a module-compatible system with **8/24/40-tooth gears** (so 24+24 and 40+8 pairs mesh at the same 3-hole axle distance) and odd-hole beams (7, 9, 11 holes). If the real kit differs, the ratios and build steps must be adapted. The 3D Engineer should confirm against the actual kit.
2. **Kit-to-student ratio.** One kit per student, per pair, or per group of 4? It changes the experiment design (jigsaw across groups vs. every student doing every trial). Exemplars assume **one kit per pair** and use jigsaw (모둠별로 다른 조건 → 결과 공유) when swapping parts is slow.
3. **Non-kit materials.** Do teachers have string, rubber bands, coins/weights, rulers, stopwatches, spring scales (용수철저울)? Several lessons need them (`kit.extraMaterials` in schema).
4. **Tablet hand-off.** How often do students touch the screen? This decides whether quiz items need large touch targets only, or a pass-the-tablet mode.
5. **Curriculum codes.** Who verifies 2022 개정 achievement-standard codes — a licensed teacher reviewer? I recommend one 초등 교사 review pass before publishing.
6. **Read-aloud for grade 1.** Grade 1 students in the first semester may not read fluently. Should we plan recorded audio or browser TTS for `g1-2` text (media kind `audio`)? Schema supports it; production cost is the question.
7. **Simulation fidelity.** Does the 3D Engineer plan to simulate racking frames (stable-tower) and loaded bridges, or only kinematics (gears, wheels, cranks)? If only kinematics, those two lessons use animated diagrams instead of live simulation.
8. **Image rights.** Real-world photos (송전탑, 철교, 자전거 기어) need licensed or self-made images. Who sources them?
