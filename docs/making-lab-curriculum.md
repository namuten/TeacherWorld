# Making Lab (만들기 실험실) — MVP Curriculum

Status: Draft — pending Team Leader approval
Author: Agent 03 (Science Learning Designer) · Stage 0 · 2026-12-08
Schema: `docs/content-schema.md` · Rationale: `docs/stage0-reports/03-science-designer-report.md`

> **Kit assumption (to confirm with the real kit).** Part IDs below are placeholders until the 3D Engineer publishes `content/catalogs/making-parts.json`. Exemplars assume: odd-hole beams (`beam-7`, `beam-9`, `beam-11`), standard and long pins (`pin`, `pin-long`), cross axles (`axle-6`, `axle-8`, `axle-10`), wheels whose radius is ≥ 2.5 hole-spacings (`wheel-m`), gears with **8 / 24 / 40 teeth** whose pairs 24+24 and 40+8 mesh at the **same 3-hole axle distance**, bushings (`bushing`), a crank handle (`crank`). If the kit differs, ratios and hole numbers must be recomputed and re-tested.

Teacher-facing guides (Korean): `docs/teacher-guide.ko.md` (using the app) · `docs/content-authoring-guide.ko.md` (proposing and authoring new lessons; restates §11–13 for teachers) · `docs/lesson-designs/` (the 4 published lessons as filled-in design templates).

Structure: §1 sequence overview · §2 lesson outlines (10) · §3 Exemplar A (g1-2) · §4 Exemplar B (g3-4 / g5-6).

---

## 1. Sequence overview

| # | Lesson ID | Title (ko) | Bands | Default min | Core concept | Prereq |
|---|---|---|---|---|---|---|
| 1 | `making/stable-tower-01` ★ | 흔들흔들 네모, 튼튼한 세모 | g1-2 (+g3-4 ext.) | 40 | Shape & stability | — |
| 2 | `making/rolling-car-01` | 데굴데굴 바퀴 자동차 | g1-2 | 40 | Wheels & axles, friction | — |
| 3 | `making/seesaw-01` | 균형 잡는 시소 | g1-2, g3-4 | 40 | Balance (weight × distance) | 1 |
| 3a | `making/lever-lift-01` | 영차! 지레로 무거운 돌 들기 | g3-4 (+g5-6 ext.) | 40 | Lever: lifting a load with less force (weights × distance) | 3 |
| 4 | `making/strong-bridge-01` | 튼튼한 다리 만들기 | g3-4 | 60 | Truss structures, load | 1 |
| 5 | `making/gear-spinner-01` | 빙글빙글 톱니바퀴 | g3-4 | 40 | Gear direction, idler | — |
| 6 | `making/crank-winch-01` | 영차영차 감아올리기 | g3-4, g5-6 | 60 | Crank / wheel & axle | 2 |
| 7 | `making/gear-car-01` ★ | 톱니바퀴 자동차 | g3-4, g5-6 | 60 | Gear ratio, speed ↔ turning effort | 5 |
| 8 | `making/pulley-crane-01` | 도르래 기중기 | g5-6 | 60 | Fixed vs. movable pulley | 6 |
| 9 | `making/rubber-car-01` | 고무줄 동력 자동차 | g5-6 | 80 | Elastic energy → motion, repeated trials | 2 |
| 10 | `making/cam-toy-01` | 들썩들썩 캠 장난감 | g5-6 | 60 | Rotation → up-down motion | 7 |

★ = fully specified exemplar.
Suggested paths: grades 1–2 → 1, 2, 3 (+5 as play). Grades 3–4 → 1, 3, 3a, 4, 5, 6, 7. Grade 5 → (3a as extension), 4, 5, 6, 7, 8, 9, 10. Lesson 3a was added in Stage 6 (2026-12-14) as a draft; it reuses lesson 3's build.

---

## 2. Lesson outlines

Each outline lists: objectives · kit parts (per build unit) · build steps · experiment · key question · quiz ideas · misconceptions.

### 2.1 `making/stable-tower-01` — 흔들흔들 네모, 튼튼한 세모 (g1-2)
Fully specified in §3.

### 2.2 `making/rolling-car-01` — 데굴데굴 바퀴 자동차 (g1-2)
- **Objectives:** (1) 바퀴와 축이 함께 돌아서 물건을 쉽게 옮길 수 있음을 알아요. (2) 바닥이 매끈하면 더 멀리, 거칠면 덜 멀리 굴러감을 비교해요.
- **Kit:** beam-11 ×2, axle-8 ×2, wheel-m ×4, bushing ×2 (if wheels do not hold axles). Extra: book stack ramp, towel, masking tape.
- **Build steps:** 5 (beams side by side → rear axle → front axle → 4 wheels → spin test).
- **Experiment:** IV = floor surface (책상 / 수건). DV = how far the car rolls from the same ramp, measured in **막대 개수** (lay beam-11s end to end) — non-standard units. Controlled: same ramp height, same starting line, just let go (no pushing).
- **Key question:** 바퀴가 있으면 왜 옮기기가 쉬울까요?
- **Quiz ideas:** image-select “잘 굴러갈 바퀴” (round vs. square); TF “수건 위에서 더 멀리 간다” (X); MC “차가 멈춘 까닭” (바닥이 차를 붙잡아서 — 마찰 intro without the term).
- **Misconceptions:** `mc-motion-needs-force`, `mc-friction-bad` (extension: on ice/very slippery surface wheels spin in place).

### 2.3 `making/seesaw-01` — 균형 잡는 시소 (g1-2, g3-4)
- **Objectives:** (1) 무거운 쪽이 내려감을 관찰해요. (2) g3-4: 받침점에서 멀리 놓으면 가벼운 것도 무거운 것과 균형을 이룰 수 있음을 알아요.
- **Kit:** beam-15 (or two beam-7 + connector) ×1, axle-6 ×1 as pivot, beam-5 ×2 + plate as stand. Extra: identical coins (100원 동전 ×6) or equal weights.
- **Build steps:** 4 (stand → pivot axle → seesaw beam on center hole → balance check).
- **Experiment:** g1-2: IV = number of coins on one side (1 vs 2) at the same hole; DV = which side goes down. g3-4: IV = hole position of 1 coin vs 2 coins fixed at hole 2 from center; DV = balanced? Expected: 2 coins at distance 2 balance 1 coin at distance 4 (weight × distance), within the kit's friction tolerance.
- **Key question:** 무거운 친구와 시소를 탈 때 나는 어디에 앉아야 할까요?
- **Quiz ideas:** image-select balanced picture; ordering positions; TF “무거운 쪽이 항상 내려간다” (X for g3-4, with feedback about distance).
- **Misconceptions:** `mc-lever-heavier-side`, `mc-heavy-stable`.
- **Teacher note:** pivot through the center hole must turn freely; a stiff pivot hides small differences.

### 2.4 `making/strong-bridge-01` — 튼튼한 다리 만들기 (g3-4)
- **Objectives:** (1) 하중(위에서 누르는 무게)을 설명해요. (2) 삼각형 뼈대(트러스)가 있는 다리가 같은 재료로 더 많은 무게를 견딤을 비교해요.
- **Kit:** beam-7 ×6, beam-9 ×4, pin ×16, pin-long ×4. Extra: two book stacks as abutments (fixed gap 20cm), paper cup + coins (or clay weights), ruler.
- **Build steps:** 8 (two truss sides with triangles → connect sides → deck plate).
- **Experiment:** IV = bridge type (beams pinned end-to-end only / truss). DV = number of coins in a cup hung at the center before the bridge sags 1cm (or folds). Controlled: gap, cup position, coin type. Expected: pinned flat beam bridge folds at its joints almost immediately; truss holds many more coins.
- **Key question:** 같은 막대로 더 튼튼한 다리를 만들려면 어떻게 해야 할까요?
- **Quiz ideas:** image-select bridges with triangles (real truss bridge photos); MC where the load goes; ordering bridges by strength from class data.
- **Misconceptions:** `mc-shape-material`.
- **Digital:** animated force arrows (compression/tension colors) — g3-4 only “누르는 힘/당기는 힘”, not the terms 압축/인장.

### 2.5 `making/gear-spinner-01` — 빙글빙글 톱니바퀴 (g3-4)
- **Objectives:** (1) 맞물린 두 톱니바퀴는 서로 반대 방향으로 돎을 관찰해요. (2) 사이에 톱니바퀴를 하나 더 넣으면 처음과 마지막이 같은 방향으로 돎을 알아요. (3) 작은 톱니바퀴가 큰 톱니바퀴보다 더 많이 돎을 비교해요.
- **Kit:** beam-15 ×1 (gear rail), axle-4 ×4, gear-24t ×3, gear-8t ×1, gear-40t ×1, bushing ×4, crank ×1, stickers.
- **Build steps:** 5 (rail → first axle with crank gear → second gear 3 holes away → third gear → stickers).
- **Experiment:** IV = number of gears in a row (2 / 3 / 4). DV = turning direction of the last gear (같은 방향 / 반대 방향). Prediction before each trial. Extension: swap gear 2 for gear-8t/gear-40t, count turns.
- **Key question:** 세 번째 톱니바퀴는 어느 쪽으로 돌까요?
- **Quiz ideas:** MC direction arrows; TF “맞물린 톱니바퀴는 같은 방향으로 돈다” (X); image-select gear chains where last gear turns clockwise.
- **Misconceptions:** `mc-gear-same-direction`, `mc-big-gear-faster`.

### 2.6 `making/crank-winch-01` — 영차영차 감아올리기 (g3-4, g5-6)
- **Objectives:** (1) 크랭크 손잡이를 돌려 축에 줄을 감으면 물건을 들어 올릴 수 있어요. (2) 손잡이가 길수록 적은 힘으로 들 수 있지만 손은 더 많이 움직여야 함을 알아요 (g5-6: 힘과 이동 거리를 서로 바꿈).
- **Kit:** beam-9 ×4 (two towers), plate ×1, axle-10 ×1 (drum), bushing ×2, crank arm built from beam-3 / beam-7 + pin + handle axle. Extra: string 60cm, small cup with 10 coins (~50g), ruler.
- **Build steps:** 6 (towers on plate → drum axle → string tied to drum → short crank arm → handle → test).
- **Experiment:** IV = crank arm length (beam-3 / beam-7, i.e. handle radius ~2 vs ~6 hole-spacings). DV1 = effort felt (가벼움/보통/무거움, rating). DV2 = number of crank turns to lift the cup 20cm (same for both — teaching point: the hand travels a bigger circle with the long arm). Controlled: same load, same string, same drum.
- **Key question:** 손잡이 길이를 바꾸면 무엇이 달라질까요?
- **Quiz ideas:** MC “가장 가볍게 돌릴 수 있는 손잡이”; TF “긴 손잡이로 돌리면 힘도 덜 들고 손도 덜 움직인다” (X); real-world image-select “손잡이를 돌려 축을 돌리는 물건” (연필깎이 손잡이, 낚싯대 릴 손잡이 ✓ vs. 가위 ✗ — verify photos).
- **Misconceptions:** `mc-free-lunch`, `mc-more-always-better`.
- **Safety:** load ≤ 200g; nobody puts hands under the cup.

### 2.7 `making/gear-car-01` — 톱니바퀴 자동차 (g3-4, g5-6)
Fully specified in §4.

### 2.8 `making/pulley-crane-01` — 도르래 기중기 (g5-6)
- **Objectives:** (1) 고정도르래는 힘의 방향을 바꾸지만 힘의 크기는 거의 같음을 측정해요. (2) 움직도르래를 쓰면 필요한 힘이 약 절반이 되고, 줄은 2배 당겨야 함을 알아요.
- **Kit:** beam-11 ×2 + plate (gantry), pulley ×2, axle ×2, bushing ×4. Extra: string 1m, load (cup + coins, ~100g), spring scale (용수철저울, from the school science room) or a rubber band + ruler as a force meter (늘어난 길이 비교), ruler.
- **Build steps:** 7.
- **Experiment:** IV = setup (손으로 직접 / 고정도르래 / 움직도르래). DV1 = force reading (N or 고무줄 늘어난 길이 cm). DV2 = length of string pulled to lift the load 10cm. Controlled: same load, same lift height. 3 repeats, average. Expected: direct ≈ fixed (fixed slightly more due to friction); movable ≈ ½ (a bit more than half, because the pulley's own weight is lifted too); string pulled ≈ 10cm / 10cm / 20cm.
- **Key question:** 도르래를 쓰면 무엇이 편해질까요?
- **Quiz ideas:** MC which setup needs least force; TF “고정도르래를 쓰면 힘이 절반으로 든다” (X); ordering setups by string length.
- **Misconceptions:** `mc-fixed-pulley-halves`, `mc-free-lunch`.

### 2.9 `making/rubber-car-01` — 고무줄 동력 자동차 (g5-6)
- **Objectives:** (1) 감긴 고무줄에 저장된 에너지가 자동차를 움직이는 에너지로 바뀜을 설명해요. (2) 감은 횟수와 이동 거리의 관계를 3번 반복 측정해 평균으로 비교해요.
- **Kit:** car from lesson 2 + hook pin on chassis. Extra: rubber band (same type for all), tape measure, masking tape start line.
- **Build steps:** 6 (chassis → rear axle → hook → band from hook to rear axle → wheels → winding test).
- **Experiment:** IV = number of winds (5 / 10 / 15). DV = distance traveled (cm), 3 trials each, average. Controlled: same band, same floor, release without pushing. Expected: more winds → farther, but levels off or drops when wheels slip or the band unhooks; results vary trial to trial (why we average).
- **Key question:** 고무줄을 많이 감을수록 자동차는 항상 더 멀리 갈까요?
- **Quiz ideas:** MC energy chain (고무줄 → 바퀴 회전 → 자동차 움직임); TF “한 번만 재면 충분하다” (X); MC why the car stops (마찰, 공기 — not “에너지가 사라져서” — energy turns into heat/sound).
- **Misconceptions:** `mc-rubber-force-stored`, `mc-more-always-better`, `mc-motion-needs-force`.
- **Safety:** wind with the car held; launch along a cleared lane on the floor; bands never aimed at faces.

### 2.10 `making/cam-toy-01` — 들썩들썩 캠 장난감 (g5-6)
- **Objectives:** (1) 축이 중심에서 벗어난 바퀴(캠)가 돌면 위에 놓인 막대가 위아래로 움직임을 관찰해요. (2) 중심에서 벗어난 정도가 클수록 움직이는 높이가 커짐을 측정해요.
- **Kit:** beam frame (box), axle-8, wheel or gear with an off-center hole used as eccentric cam (or a dedicated cam part if the kit has one), follower beam with guide, crank. Extra: ruler, paper figure to put on top (만든 캐릭터).
- **Build steps:** 7.
- **Experiment:** IV = axle hole offset (center / 1 hole off / 2 holes off). DV = follower rise (mm/cm). Expected: centered = no up-down; rise ≈ 2 × offset.
- **Key question:** 빙글빙글 도는 움직임을 위아래 움직임으로 바꾸려면?
- **Quiz ideas:** image-select toys/machines that use cams (자동 장난감, 재봉틀 — verify example); MC predicted rise.
- **Misconceptions:** `mc-sim-is-truth` (follower may skip or stick in real build).

---

## 3. Exemplar A — `making/stable-tower-01` (g1-2)

| Field | Value |
|---|---|
| Title | 흔들흔들 네모, 튼튼한 세모 |
| Key question | 어떻게 하면 네모 틀이 찌그러지지 않을까요? |
| Bands | `g1-2` (core); `g3-4` extension text provided |
| Default minutes | 40 (60-min plan adds extension trial + free build) |
| Build unit | pair (2명이 함께 1개) |
| Concepts | `shape-stability`, `triangle-rigidity` |
| Curriculum | kr-2022 · 1-2 · 슬기로운 생활 (주변 모양 관찰·탐구) · enrichment; 즐거운 생활 (만들기) · enrichment |
| Misconceptions | `mc-shape-material`, `mc-sim-is-truth` |

**Objectives**
- o1: 네모 틀을 밀면 모양이 바뀌고, 대각선 막대를 넣으면 바뀌지 않음을 관찰해요.
- o2: 대각선 막대를 넣으면 네모 안에 세모가 2개 생긴다는 것을 말할 수 있어요.
- o3 (g3-4 ext.): 세 변의 길이가 정해진 삼각형은 모양이 하나로 정해져서 튼튼하다는 것을 설명해요.

**Kit (per pair)**

| Part ID | Kid name (g1-2) | Qty |
|---|---|---|
| `beam-9` | 긴 막대 (구멍 9개) | 2 |
| `beam-7` | 짧은 막대 (구멍 7개) | 2 |
| `beam-11` | 가장 긴 막대 (구멍 11개) | 1 |
| `pin` | 핀 | 2 |
| `pin-long` | 긴 핀 | 2 |

**Geometry check (for reviewers):** corners use the end holes. Horizontal span = 8 hole-spacings (9-hole beam), vertical span = 6 (7-hole beam). Diagonal = √(8² + 6²) = **10** spacings = end holes of an 11-hole beam. So the brace lands exactly on holes (6-8-10 = 2 × 3-4-5). A *square* frame would need a √2 diagonal that never lands on a hole — do not author square frames with diagonal braces.

**Layering:** horizontal beams on the bottom layer, vertical beams on top at every corner. Bottom-left and top-right corners use `pin-long` so the diagonal can sit on a third layer.

### Steps

| # | Step ID | Kind | Min | Optional |
|---|---|---|---|---|
| 1 | `intro` | intro | 3 | |
| 2 | `observe-parts` | observe | 4 | |
| 3 | `build-01` … `build-04` | assemble ×4 | 10 | |
| 4 | `exp-push` (trial A) | experiment | — | |
| 5 | `build-05` | assemble | 3 | |
| 6 | `exp-push` (trial B; same step, continues) | experiment | 6 | |
| 7 | `explain` | explain | 5 | |
| 8 | `quiz` | quiz | 5 | |
| 9 | `wrap` | wrapUp | 4 | |

Note on order: the experiment needs a build in between trials (A = no diagonal, B = with diagonal). Two patterns are possible: (a) experiment step with `trials[1].setupGoal` = add diagonal (the build happens inside the experiment), or (b) separate steps. We use **(a)**, so the step list is `intro → observe-parts → build-01..04 → exp-push → explain → quiz → wrap`, and `build-05` content below is the `setupGoal` + `instruction` of trial B. This keeps one experiment with two comparable trials.

#### 1) `intro` — 도입 (3분)
- **title:** 튼튼한 모양을 찾아라
- **hook (g1-2):** “이 탑을 자세히 보세요. 어떤 모양이 많이 보이나요?”
- **media:** photo of a 송전탑 (steel lattice tower) with many triangles; `alt: "세모 모양이 많은 송전탑 사진"`
- **showKeyQuestion:** true → “어떻게 하면 네모 틀이 찌그러지지 않을까요?”
- **teacherNote (tip):** 정답을 말하지 않습니다. “세모가 보여요”가 나오면 “왜 세모로 만들었을까?”로 넘깁니다.

#### 2) `observe-parts` — 관찰·예상 (4분)
- **subject:** parts `beam-9`, `beam-7`, `beam-11`, `pin`, `pin-long`
- **prompts:**
  - “막대에는 구멍이 줄지어 있어요. 구멍이 몇 개인지 세어 볼까요?”
  - “핀으로 막대 2개를 이어 보세요. 막대가 빙글 돌아가나요?”
- **prediction:** “네모 틀과 세모가 들어간 틀 중에서 어느 것이 더 튼튼할까요?” — choices: `네모 틀` / `세모가 들어간 틀` / `똑같아요`
- **teacherNote (tip):** 손을 들어 예상을 고르게 하고 화면에서 수를 셉니다. 예상은 맞고 틀림이 없습니다.

#### 3) Assembly — `build-01` … `build-04` (10분, check: teacher)

| Step | Student instruction (ko, g1-2) | Goal (instances / connections) | Hints | Common error → fix |
|---|---|---|---|---|
| `build-01` | 긴 막대(구멍 9개) 1개를 책상 위에 눕혀 놓아요. | add `bottom`:`beam-9` | L1 “구멍을 하나씩 손가락으로 세어 보세요.” | — |
| `build-02` | 짧은 막대(구멍 7개)를 긴 막대 왼쪽 끝 구멍 위에 겹쳐요. 긴 핀으로 꾹 꽂아요. | add `left`:`beam-7`, `pin-bl`:`pin-long`; connect `bottom.hole-1` ↔ `left.hole-1` via `pin-bl` | L1 “막대 끝 구멍끼리 겹쳐요.” L2 “긴 핀은 위로 조금 튀어나와도 괜찮아요.” | 끝이 아닌 구멍에 꽂음 → “맨 끝 구멍인지 다시 세어 봐요.” |
| `build-03` | 짧은 막대 1개를 더 꺼내요. 긴 막대 오른쪽 끝 구멍 위에 겹치고 핀으로 꽂아요. | add `right`:`beam-7`, `pin-br`:`pin`; connect `bottom.hole-9` ↔ `right.hole-1` via `pin-br` | L1 “두 짧은 막대가 같은 쪽(위쪽)을 보게 세워요.” | — |
| `build-04` | 남은 긴 막대를 두 짧은 막대 위쪽 끝에 놓아요. 왼쪽은 핀, 오른쪽은 긴 핀으로 꽂으면 네모 완성이에요. | add `top`:`beam-9`, `pin-tl`:`pin`, `pin-tr`:`pin-long`; connect `left.hole-7` ↔ `top.hole-1` via `pin-tl`; `right.hole-7` ↔ `top.hole-9` via `pin-tr` | L1 “긴 막대를 짧은 막대 아래에 넣어요.” L2 “긴 핀은 오른쪽 위에 꽂아요.” | 긴 핀 위치가 바뀜 → “대각선이 왼쪽 아래와 오른쪽 위를 이어야 해요.” |

- Digital: each step shows the new part highlighted, slightly exploded, then snapping in. Teacher taps “다 했어요” to move on.
- **teacherNote (differentiation):** 1학년은 `build-02~04`를 선생님 화면을 따라 한 단계씩 함께. 빠른 모둠은 먼저 끝낸 친구가 옆 모둠을 도와요.
- **teacherNote (tip):** port IDs `hole-1`(왼쪽/아래 끝)~`hole-9`는 예시이며 실제 카탈로그에 맞춥니다. (English note for 3D Engineer: illustrative ports.)

#### 4) `exp-push` — 실험 (6분 + build-05 3분)
- **question:** “네모 틀의 모서리를 밀면 어떻게 될까요?”
- **setupInstruction:** “네모 틀을 책상 위에 눕혀 놓아요. 한 친구는 아래 긴 막대를 꾹 잡아요.”
- **variables:**
  - independent `iv-diagonal` (categorical): `none` = “대각선 없음”, `with` = “대각선 있음”
  - dependent `dv-shape` (categorical): `changes` = “모양이 바뀌어요”, `stays` = “모양이 그대로예요”
  - controlled: “같은 틀로 해요.” · “오른쪽 위 모서리를 옆으로 살짝 밀어요.” · “미는 세기를 비슷하게 해요.”
- **classOrganization:** all-same · **recordTable:** true (화면 표: ○/× 붙이기)
- **trials:**

| Trial | Instruction (ko) | setupGoal | Expected |
|---|---|---|---|
| A `none` | “오른쪽 위 모서리를 손가락으로 옆으로 살짝 밀어 보세요. 모양이 어떻게 되나요?” | — | `changes` — “네모가 비스듬하게 기울어져요. 마름모처럼 찌그러져요.” |
| B `with` | (build-05) “가장 긴 막대(구멍 11개)를 대각선으로 놓아요. 양쪽 끝 구멍을 튀어나온 긴 핀 2개에 끼워요.” → “다시 똑같이 밀어 보세요.” | add `brace`:`beam-11`; connect `brace.hole-1` ↔ `pin-bl.tip`, `brace.hole-11` ↔ `pin-tr.tip` | `stays` — “밀어도 모양이 그대로예요.” |
| C (ext., g3-4, 60-min) | “대각선 막대를 빼고, 왼쪽 위와 오른쪽 아래를 잇도록 바꿔 끼울 수 있을까요?” (discussion: needs long pins there) | — | `stays` once fitted — “어느 쪽 대각선이든 세모가 생기면 튼튼해요.” |

- **hints (trial B):** L1 “긴 핀이 튀어나온 곳이 두 군데 있어요. 찾아보세요.” L2 “가장 긴 막대의 맨 끝 구멍을 왼쪽 아래 긴 핀에 먼저 끼워요.”
- **simulation:** `scenarioId: "frame-rigidity"`, params `{ braced: false, pushForce: "gentle" }`, trialParams `{ B: { braced: true } }` — shows a push arrow; frame A shears into a parallelogram, frame B stays.
- **realVsSimNote:** “진짜 틀은 핀이 조금 헐거워서 대각선이 있어도 살짝 흔들릴 수 있어요. 그래도 대각선이 없을 때보다 훨씬 덜 움직여요.”
- **teacherNote (safety):** 세게 누르면 핀이 빠질 수 있어요. “살짝”을 강조합니다.
- **teacherNote (answer):** 핀 1개로 이은 모서리는 회전하는 관절입니다. 사각형 4관절은 자유도 1(찌그러짐), 삼각형은 자유도 0입니다.

#### 5) `explain` — 설명 (5분)
- **body (g1-2):**
  1. “네모 틀은 모서리가 빙글 돌 수 있어요. 그래서 밀면 모양이 바뀌어요.”
  2. “대각선 막대를 넣으면 네모가 세모 2개로 나뉘어요.”
  3. “세모는 막대 길이가 그대로면 모양을 바꿀 수 없어요. 그래서 튼튼해요.”
- **body (g3-4 ext.):**
  1. “핀 하나로 이은 모서리는 돌 수 있는 관절이에요. 관절이 4개인 사각형은 밀면 평행사변형처럼 찌그러져요.”
  2. “삼각형은 세 변의 길이가 정해지면 모양이 하나로 정해져요. 그래서 밀어도 모양이 변하지 않아요.”
  3. “그래서 송전탑, 철교, 지붕 뼈대처럼 튼튼해야 하는 구조물에 삼각형을 많이 써요.”
- **keyTerms (g3-4):** “대각선 — 네모의 마주 보는 두 모서리를 잇는 선”
- **realWorld:** 송전탑, 철교(트러스 다리), 자전거 뼈대 photos.
- **misconceptionIds:** `mc-shape-material` → teacher prompt: “막대를 더 튼튼한 걸로 바꾸면 네모도 안 찌그러질까요?” (No — the joints still turn.)

#### 6) `quiz` — 확인 퀴즈 (5분, revealMode: teacher)

| ID | Type | Prompt (ko) | Choices | Answer | Feedback (correct / incorrect) |
|---|---|---|---|---|---|
| q1 | imageSelect (single) | 손가락으로 밀었을 때 모양이 쉽게 바뀌는 틀을 골라 보세요. | `a` 대각선 없는 네모 틀 · `b` 대각선 있는 네모 틀 · `c` 세모 틀 | `a` | “맞아요! 네모 틀은 모서리가 돌아가서 쉽게 찌그러져요.” / “다시 생각해 봐요. 대각선이 없는 네모 틀을 밀었을 때 어떻게 되었나요?” |
| q2 | trueFalse | 네모 틀에 대각선 막대를 하나 넣으면 더 튼튼해져요. | O / X | O (true) | “맞아요! 대각선이 세모를 만들어서 튼튼해졌어요.” / “실험에서 대각선을 넣고 밀었을 때를 떠올려 봐요.” |
| q3 | multipleChoice | 대각선 막대를 넣었더니 네모 틀 안에 어떤 모양이 생겼나요? | `tri2` 세모 2개 · `circle` 동그라미 · `sq2` 작은 네모 2개 | `tri2` | “맞아요! 세모 2개가 생겼어요.” / “대각선이 네모를 어떻게 나누었는지 화면에서 다시 봐요.” |
| q4 | imageSelect (multi) | 세모 모양을 써서 튼튼하게 만든 것을 모두 골라 보세요. | `tower` 송전탑 · `bridge` 철교 · `bike` 자전거 뼈대 · `plate` 동그란 접시 | `tower`, `bridge`, `bike` | “잘 찾았어요! 튼튼해야 하는 곳에 세모가 숨어 있어요.” / “세모 모양이 보이는지 하나씩 살펴봐요.” · perChoice `plate`: “접시는 동그란 모양이에요. 세모가 보이나요?” |
| q5 (g3-4 ext.) | ordering | 실험한 순서대로 놓아 보세요. | `build` 네모 틀 만들기 · `push1` 네모 틀 밀어 보기 · `brace` 대각선 막대 넣기 · `push2` 다시 밀어 보기 | build → push1 → brace → push2 | “순서를 잘 기억했어요!” / “무엇을 먼저 했는지 실험 표를 다시 봐요.” |

- `shortSessionItemIds`: q1, q2, q4.

#### 7) `wrap` — 정리 (4분)
- **takeaways:** “네모 틀은 밀면 모양이 바뀌어요.” · “대각선 막대를 넣으면 세모가 생겨서 튼튼해져요.” · “탑, 다리, 자전거에도 세모가 숨어 있어요.”
- **reflection:** “우리 교실에서 세모 모양으로 튼튼하게 만든 것을 찾을 수 있을까요?”
- **homeConnection:** “집에 가는 길에 세모가 숨어 있는 것을 하나 찾아보세요.”
- **cleanupChecklist:** true (막대 5개, 핀 4개 세어 넣기)
- **nextLessonId:** `making/rolling-car-01`

---

## 4. Exemplar B — `making/gear-car-01` (g3-4, g5-6)

| Field | Value |
|---|---|
| Title | 톱니바퀴 자동차 |
| Key question | 톱니바퀴를 바꾸면 바퀴가 도는 횟수가 어떻게 달라질까요? |
| Bands | `g3-4`, `g5-6` |
| Default minutes | 60 (40-min plan: teacher pre-builds chassis, skip trial C swap → demo on screen; 80-min plan: idler-gear extension) |
| Build unit | pair |
| Concepts | `gear-mesh-direction`, `gear-ratio`, `speed-force-tradeoff` |
| Curriculum | kr-2022 · 3-4 · 과학 (힘과 우리 생활 / 탐구: 측정·예상) · enrichment; kr-2022 · 5-6 · 실과 (기술 — 생활 속 기계, verify) · enrichment; 5-6 · 수학 (비와 비율) · enrichment |
| Prerequisite | `making/gear-spinner-01` (recommended, not required) |
| Misconceptions | `mc-big-gear-faster`, `mc-gear-same-direction`, `mc-free-lunch`, `mc-sim-is-truth` |

**Objectives**
- o1 (all): 맞물린 두 톱니바퀴는 서로 반대 방향으로 돈다는 것을 관찰해요.
- o2 (g3-4): 큰 톱니바퀴로 작은 톱니바퀴를 돌리면 작은 톱니바퀴가 더 많이 돈다는 것을 세어서 확인해요.
- o2 (g5-6): 크랭크 1바퀴에 바퀴가 도는 횟수 = 크랭크 쪽 톱니 수 ÷ 바퀴 쪽 톱니 수임을 측정으로 확인해요.
- o3 (g5-6): 바퀴를 빨리 돌게 하면 크랭크를 돌리는 데 더 큰 힘이 든다는 것(빠르기와 힘을 바꿈)을 설명해요.

**Kit (per pair)**

| Part ID | Kid name (g3+) | Qty | Note |
|---|---|---|---|
| `beam-11` | 긴 빔 (구멍 11개) | 2 | chassis sides, holes facing sideways |
| `axle-8` | 축 | 2 | rear and front wheel axles |
| `axle-10` | 가장 긴 축 | 1 | crank axle (longer so the handle clears the rear wheel) |
| `wheel-m` | 바퀴 | 4 | |
| `gear-24t` | 24톱니 바퀴 | 2 | trial A |
| `gear-40t` | 40톱니 바퀴 | 1 | trials B, C |
| `gear-8t` | 8톱니 바퀴 | 1 | trials B, C |
| `crank` | 크랭크 손잡이 | 1 | |
| `bushing` | 멈춤 고리 | 2 | |
| — | 표시 스티커 | 2 | extra material |
| — | 받침대 (필통, 상자) | 1 | extra material — lifts wheels off the table |

**Geometry check (for reviewers):** module-compatible gears mesh at center distance = (T₁ + T₂) / 2 tooth-units; with 8 units per hole spacing, 24+24 → 24 units = **3 holes**, 40+8 → 24 units = **3 holes**, 8+40 → 3 holes. So the crank axle at hole 4 and the wheel axle at hole 1 work for all three trials without rebuilding the frame. A 40-tooth gear (≈ 5 hole-spacings in diameter) may touch the table if the wheel radius is smaller than ~2.6 spacings → **all trials run with the car on a stand** (wheels in the air).

### Steps

| # | Step ID | Kind | Min (60) | Bands | Optional |
|---|---|---|---|---|---|
| 1 | `intro` | intro | 4 | all | |
| 2 | `observe-gears` | observe | 5 | all | |
| 3 | `build-01`…`build-07` | assemble ×7 | 18 | all | |
| 4 | `exp-gear-pair` | experiment | 15 | all | trial C swap optional in 40-min |
| 5 | `explain` | explain | 7 | all (band text) | |
| 6 | `quiz` | quiz | 6 | all (band items) | |
| 7 | `wrap` | wrapUp | 5 | all | |

#### 1) `intro` — 도입 (4분)
- **title:** 페달 한 바퀴의 비밀
- **hook (all):** “자전거 페달을 한 바퀴 돌리면 뒷바퀴는 몇 바퀴 돌까요? 똑같이 한 바퀴만 돌까요?”
- **media:** photo of a bicycle drivetrain (앞 큰 톱니, 뒤 작은 톱니, 체인); `alt: "자전거 페달 쪽 큰 톱니바퀴와 뒷바퀴 쪽 작은 톱니바퀴"`
- **teacherNote (answer):** 보통 기어에서 페달 1바퀴에 뒷바퀴는 2바퀴 이상 돕니다(앞 톱니 수 ÷ 뒤 톱니 수). 오늘 실험으로 확인한다고만 말합니다.

#### 2) `observe-gears` — 관찰·예상 (5분)
- **subject:** parts `gear-8t`, `gear-24t`, `gear-40t`
- **prompts:**
  - all: “톱니바퀴 3개를 나란히 놓아 보세요. 무엇이 다른가요?”
  - g3-4: “가장 작은 톱니바퀴의 톱니를 세어 보세요.” (8개; 나머지는 화면에서 24개, 40개라고 알려 줌)
  - g5-6: “톱니바퀴마다 톱니가 몇 개인지 세어 보세요. 화면의 숫자와 같은가요?”
- **prediction:** “큰 톱니바퀴(40개)로 작은 톱니바퀴(8개)를 돌리면, 작은 톱니바퀴는 어떻게 돌까요?” — `더 많이 돌아요` / `더 적게 돌아요` / `똑같이 돌아요`
- **Digital:** 3D gears side by side; tapping a gear numbers its teeth one by one (counting animation).

#### 3) Assembly — `build-01` … `build-07` (18분, check: teacher)

Student text is the same for both bands unless a `g5-6` variant is shown.

| Step | Student instruction (ko) | Goal (instances / connections) | Hints | Common error → fix |
|---|---|---|---|---|
| `build-01` | 긴 빔(구멍 11개) 2개를 구멍이 옆을 보도록 세워서 나란히 놓아요. g3-4 첫 등장 gloss: “빔(구멍이 줄지어 뚫린 막대)” | add `side-left`:`beam-11`, `side-right`:`beam-11` | L1 “두 빔의 끝을 나란히 맞춰요. 구멍 번호가 같은 자리에 와야 해요.” | — |
| `build-02` | 축 1개를 왼쪽 빔의 1번 구멍(맨 뒤)에 넣어요. 축에 24톱니 바퀴를 끼운 뒤, 오른쪽 빔의 1번 구멍까지 밀어 넣어요. | add `rear-axle`:`axle-8`, `wheel-gear`:`gear-24t`; connect `rear-axle.body` ↔ `side-left.hole-1`, `side-right.hole-1`; `wheel-gear.axle-hole` ↔ `rear-axle.body` | L1 “톱니바퀴는 두 빔 사이에 와야 해요.” L2 “축을 빔 → 톱니바퀴 → 빔 순서로 통과시켜요.” | 톱니바퀴가 빔 바깥에 끼워짐 → “축을 빼고 순서대로 다시 끼워요.” |
| `build-03` | 다른 축 1개를 두 빔의 11번 구멍(맨 앞)에 끼워요. | add `front-axle`:`axle-8`; connect `front-axle.body` ↔ `side-left.hole-11`, `side-right.hole-11` | L1 “1번 구멍의 반대쪽 끝 구멍이에요.” | — |
| `build-04` | 두 축의 양 끝에 바퀴를 하나씩 꽉 끼워요. 바퀴 4개를 모두 끼우면 차체 완성이에요. | add `wheel-rl`,`wheel-rr`,`wheel-fl`,`wheel-fr`:`wheel-m`; connect each to its axle end | L1 “바퀴가 빔에 딱 붙으면 잘 안 돌아요. 손톱만큼 띄워 주세요.” | 바퀴가 뻑뻑함 → “바퀴를 빔에서 조금 떼어 보세요.” (마찰) |
| `build-05` | 가장 긴 축을 두 빔의 4번 구멍에 넣으면서, 빔 사이에 24톱니 바퀴를 하나 더 끼워요. 두 톱니바퀴가 맞물렸는지 확인해요. | add `crank-axle`:`axle-10`, `crank-gear`:`gear-24t`; connect `crank-axle.body` ↔ `side-left.hole-4`, `side-right.hole-4`; `crank-gear.axle-hole` ↔ `crank-axle.body`; mesh `crank-gear.teeth` ↔ `wheel-gear.teeth` | L1 “1번 구멍에서 3칸 떨어진 곳이 4번 구멍이에요.” L2 “두 톱니바퀴가 같은 줄에 오도록 옆으로 밀어 맞춰요.” | 톱니가 안 맞물림 → “구멍 번호를 다시 세어요. 4번이 맞나요?” |
| `build-06` | 가장 긴 축의 한쪽 끝에 크랭크 손잡이를 끼우고, 반대쪽 끝에는 멈춤 고리를 끼워요. | add `crank-handle`:`crank`, `stop-1`:`bushing`; connect to `crank-axle` ends | L1 “손잡이가 바퀴에 부딪히면 축을 손잡이 쪽으로 조금 더 빼 주세요.” | 손잡이가 뒷바퀴에 걸림 → 위 힌트 |
| `build-07` | 뒷바퀴 하나와 크랭크 손잡이에 표시 스티커를 붙여요. 몇 바퀴 도는지 세기 쉬워져요. | no new kit parts (extra material); `highlight: ["wheel-rl","crank-handle"]` | L1 “스티커는 바퀴 가장자리에 붙이면 잘 보여요.” | — |

- **teacherNote (timing):** 40분 수업이면 `build-01~04`(차체)를 미리 만들어 두고 `build-05`부터 시작합니다.
- **teacherNote (materials):** 축 길이는 키트에 맞게 조정합니다. 크랭크 축은 뒷바퀴 축보다 길어야 손잡이가 바퀴에 걸리지 않습니다.

#### 4) `exp-gear-pair` — 실험 (15분)
- **question (all):** “톱니바퀴를 바꾸면 크랭크 1바퀴에 바퀴가 몇 바퀴 돌까요?”
- **setupInstruction:** “자동차를 필통 위에 올려서 바퀴가 바닥에 닿지 않게 해요.”
- **variables:**
  - independent `iv-gear-pair` (categorical): `a` = “A: 크랭크 24톱니 → 바퀴 24톱니”, `b` = “B: 크랭크 40톱니 → 바퀴 8톱니”, `c` = “C: 크랭크 8톱니 → 바퀴 40톱니”
  - dependent `dv-wheel-turns` (number, unit “바퀴”): 크랭크를 1바퀴 돌릴 때 바퀴가 도는 횟수
  - dependent `dv-direction` (categorical): `same` “같은 방향”, `opposite` “반대 방향”
  - dependent `dv-effort` (rating, **g5-6 only**): `light` 가벼움 / `medium` 보통 / `heavy` 무거움 — measured with the “손가락 브레이크”: 친구가 바퀴를 손가락으로 살짝 누르고 있는 동안 크랭크를 돌려 봐요.
  - controlled (g3-4 wording “같게 할 것”, g5-6 “같게 해야 할 조건”): “같은 바퀴를 써요.” · “크랭크를 천천히 1바퀴 돌려요.” · “바퀴는 공중에 떠 있게 해요.” · g5-6: “바퀴를 누르는 손가락 세기를 비슷하게 해요.”
- **classOrganization:** jigsaw — 모둠별로 A, B, C 중 하나를 먼저 하고 결과를 화면 표에 모아요. (Swapping gears takes ~3 min: take off one rear wheel, slide the axle out, change gear, slide back.) Fast pairs do all three.
- **repeats:** g3-4: 1, g5-6: 2 (count twice; recount if different)
- **recordTable:** true

| Trial | Setup / instruction (ko) | setupGoal | Expected `dv-wheel-turns` | `dv-direction` | `dv-effort` (g5-6) |
|---|---|---|---|---|---|
| A | “지금 만든 그대로예요. 크랭크를 1바퀴 돌리면서 바퀴 스티커가 몇 번 지나가는지 세어요.” | — (current build) | **1** — “크랭크가 1바퀴 돌 때 바퀴도 1바퀴 돌아요.” | `opposite` — “바퀴는 크랭크와 반대 방향으로 돌아요.” | `medium` |
| B | “크랭크 축의 24톱니를 40톱니로, 바퀴 축의 24톱니를 8톱니로 바꿔요. 다시 1바퀴 돌려 세어요.” | remove `crank-gear`,`wheel-gear`; add `crank-gear-40`:`gear-40t`, `wheel-gear-8`:`gear-8t`; mesh | **5** (±1 counting tolerance) — “바퀴가 아주 빨리, 5바퀴나 돌아요.” | `opposite` | `heavy` — “크랭크 돌리기가 무거워요.” |
| C | “이번에는 크랭크 축에 8톱니, 바퀴 축에 40톱니를 끼워요. 크랭크를 **5바퀴** 돌리면 바퀴는 몇 바퀴 돌까요?” | remove B gears; add `crank-gear-8`:`gear-8t`, `wheel-gear-40`:`gear-40t`; mesh | **0.2** per crank turn → g3-4 record “크랭크 5바퀴에 바퀴 1바퀴”, g5-6 record “1/5바퀴” | `opposite` | `light` — “크랭크 돌리기가 가벼워요.” |
| D (ext., 80-min, g5-6) | “A 상태에서 두 톱니바퀴 사이에 24톱니 바퀴를 하나 더 넣으면 바퀴는 어느 방향으로 돌까요?” (needs an extra axle at hole 7 and a 3rd gear at another 3-hole spacing — only if geometry allows; else screen-only) | screen-only by default | **1** (ratio unchanged) | `same` | `medium` |

- **hints:** L1 “스티커가 맨 위에 올 때마다 ‘하나, 둘’ 하고 세어 봐요.” L2 (trial C) “바퀴가 아주 조금만 돌아요. 크랭크를 5번 돌린 뒤 바퀴 스티커가 어디 있는지 봐요.”
- **simulation:** `scenarioId: "gear-train"`, params `{ driverTeeth: 24, drivenTeeth: 24, crankTurns: 1, showToothCounter: true, slowMotion: true }`; trialParams `{ b: { driverTeeth: 40, drivenTeeth: 8 }, c: { driverTeeth: 8, drivenTeeth: 40, crankTurns: 5 }, d: { idlerTeeth: 24 } }`. Display shows both gears with a moving tooth counter (“톱니 1개, 2개, …”) so students see that the same number of teeth pass on both gears.
- **realVsSimNote:** “진짜 자동차는 톱니가 살짝 미끄러지거나 손이 덜 돌아서 숫자가 조금 다를 수 있어요. 그래서 두 번 세어 봐요.”
- **teacherNote (safety):** 톱니가 맞물리는 곳에 손가락을 넣지 않습니다. 특히 40톱니로 바꾼 뒤 빠르게 돌리지 않게 합니다.
- **teacherNote (answer):** 바퀴 회전 수 = 크랭크 회전 수 × (크랭크 톱니 수 ÷ 바퀴 톱니 수). 크랭크에 필요한 돌림힘(토크) = 바퀴 쪽 저항 × (크랭크 톱니 수 ÷ 바퀴 톱니 수). 학생에게는 “돌리는 힘”으로만 말합니다.
- **teacherNote (misconception, `mc-big-gear-faster`):** “큰 톱니바퀴가 더 빠르다”가 나오면, 바퀴 둘레의 톱니가 지나가는 빠르기는 두 톱니바퀴가 같고 **회전 수**가 다르다는 것을 tooth counter로 보여 줍니다.

#### 5) `explain` — 설명 (7분)
- **body (g3-4):**
  1. “맞물린 톱니바퀴는 톱니가 하나씩 차례로 서로를 밀어 줘요.”
  2. “40톱니 바퀴가 1바퀴 돌면 톱니 40개가 지나가요. 8톱니 바퀴는 톱니 8개마다 1바퀴를 도니까, 그동안 5바퀴를 돌아요.”
  3. “그래서 큰 톱니바퀴로 작은 톱니바퀴를 돌리면 작은 톱니바퀴가 더 많이 돌아요.”
  4. “맞물린 두 톱니바퀴는 서로 반대 방향으로 돌아요.”
  5. “바퀴를 빨리 돌게 하면 크랭크를 돌리기가 더 무거워져요.”
- **body (g5-6):**
  1. “맞물린 두 톱니바퀴에서는 같은 수의 톱니가 서로 지나가요. 그래서 톱니 수가 적은 쪽이 더 많이 돌아요.”
  2. “크랭크 1바퀴에 바퀴가 도는 횟수 = 크랭크 쪽 톱니 수 ÷ 바퀴 쪽 톱니 수예요. 40 ÷ 8 = 5, 24 ÷ 24 = 1, 8 ÷ 40 = 1/5이에요.”
  3. “바퀴를 빨리 돌게 하면 그만큼 크랭크를 돌리는 데 더 큰 힘이 들어요. 바퀴를 천천히 돌게 하면 적은 힘으로도 돌릴 수 있어요. 톱니바퀴는 빠르기와 힘을 서로 바꿔 주는 거예요.”
  4. “톱니바퀴가 힘을 새로 만들어 내지는 않아요. 힘이 덜 들면 그만큼 더 많이 돌려야 해요.”
  5. “자전거 오르막길에서는 페달 쪽 작은 톱니와 뒷바퀴 쪽 큰 톱니를 써요. 페달을 많이 돌리는 대신 가볍게 오를 수 있어요.”
- **keyTerms:** g3-4 “맞물리다 — 톱니와 톱니가 서로 끼워져 함께 도는 것”; g5-6 “톱니 수의 비 — 두 톱니바퀴의 톱니 개수를 나눗셈으로 비교한 것”
- **realWorld:** 자전거 기어, 손으로 돌리는 거품기/핸드 드릴 (crank → small gear → fast beater; verify product photo shows meshing gears), 시계 톱니바퀴.
- **misconceptionIds:** `mc-big-gear-faster`, `mc-gear-same-direction`, `mc-free-lunch`, `mc-sim-is-truth`

#### 6) `quiz` — 확인 퀴즈 (6분, revealMode: teacher)

g3-4 resolves to q1, q2, q4, q5 (4 items). g5-6 resolves to q1, q2, q3, q4, q5 (5 items). `shortSessionItemIds`: q1, q2, q3 (g5-6) / q1, q2, q4 (g3-4 — q3 filtered out).

| ID | Bands | Type | Prompt (ko) | Choices | Answer | Feedback |
|---|---|---|---|---|---|---|
| q1 | all | multipleChoice | 40톱니 바퀴로 8톱니 바퀴를 돌렸어요. 8톱니 바퀴는 어떻게 될까요? | `more` 더 많이 돌아요 · `less` 더 적게 돌아요 · `same` 똑같이 돌아요 | `more` | ✔ “맞아요! 실험에서 크랭크 1바퀴에 바퀴가 5바퀴나 돌았어요.” ✘ “실험 B의 기록표를 다시 봐요. 바퀴가 몇 바퀴 돌았나요?” · perChoice `less`: “큰 톱니바퀴가 더 크니까 더 많이 돌 것 같지요? 톱니 개수를 세어 보면 달라요.” |
| q2 | all | trueFalse | 맞물린 두 톱니바퀴는 같은 방향으로 돌아요. | O / X | X (false) | ✔ “맞아요! 맞물린 두 톱니바퀴는 서로 반대 방향으로 돌아요.” ✘ “크랭크와 바퀴 스티커가 어느 쪽으로 돌았는지 떠올려 봐요.” |
| q3 | g5-6 | multipleChoice | 크랭크 쪽 톱니바퀴는 24톱니, 바퀴 쪽은 8톱니예요. 크랭크를 1바퀴 돌리면 바퀴는 몇 바퀴 돌까요? | `1/3` · `1` · `3` · `32` | `3` | ✔ “맞아요! 24 ÷ 8 = 3이에요.” ✘ “크랭크 쪽 톱니 수를 바퀴 쪽 톱니 수로 나누어 봐요.” · perChoice `32`: “톱니 수를 더하면 안 돼요. 나누어 봐요.” · perChoice `1/3`: “거꾸로 나누었어요. 크랭크 쪽 톱니 수를 먼저 써요.” |
| q4 | all | ordering | 크랭크 1바퀴에 바퀴가 **많이** 도는 것부터 순서대로 놓아 보세요. | `b` 40톱니 → 8톱니 · `a` 24톱니 → 24톱니 · `c` 8톱니 → 40톱니 | b → a → c | ✔ “잘했어요! 바퀴 쪽 톱니가 적을수록 바퀴가 많이 돌아요.” ✘ “기록표의 A, B, C 숫자를 비교해 봐요.” |
| q5 | all | multipleChoice | 바퀴가 빨리 돌도록 톱니바퀴를 바꾸었더니, 크랭크를 돌리는 느낌은 어떻게 되었나요? | `heavy` 더 무거워졌어요 · `light` 더 가벼워졌어요 · `nochange` 그대로예요 | `heavy` | ✔ “맞아요! 빨리 돌게 하면 그만큼 돌리는 힘이 더 들어요.” ✘ “친구가 바퀴를 손가락으로 누를 때, B 모양에서 크랭크를 돌려 본 느낌을 떠올려 봐요.” · g3-4 explanation: “빠르기를 얻으면 힘이 더 들어요.” |

- **misconceptionId:** q1 → `mc-big-gear-faster`, q2 → `mc-gear-same-direction`, q5 → `mc-free-lunch`.
- **teacherNote (differentiation):** g3-4 classes that did not do the finger-brake test answer q5 from teacher demonstration; or skip q5 (`shortSessionItemIds`).

#### 7) `wrap` — 정리 (5분)
- **takeaways (g3-4):** “맞물린 톱니바퀴는 서로 반대 방향으로 돌아요.” · “큰 톱니바퀴로 작은 톱니바퀴를 돌리면 작은 쪽이 더 많이 돌아요.” · “빨리 돌게 하면 돌리기가 더 힘들어요.”
- **takeaways (g5-6):** “맞물린 톱니바퀴는 반대 방향으로 돌아요.” · “바퀴가 도는 횟수 = 크랭크 쪽 톱니 수 ÷ 바퀴 쪽 톱니 수예요.” · “톱니바퀴는 빠르기와 힘을 서로 바꿔 줘요. 공짜로 둘 다 얻을 수는 없어요.”
- **reflection:** g3-4 “언덕을 올라가는 장난감 자동차라면 B와 C 중 어떤 톱니바퀴가 좋을까요? 왜 그럴까요?” g5-6 “크랭크를 1바퀴 돌릴 때 바퀴가 2바퀴 돌게 하려면 어떤 톱니바퀴를 쓰면 될까요? (예: 크랭크 16톱니, 바퀴 8톱니 — 단, 우리 키트에 있는 톱니바퀴인지 확인해요.)”
- **homeConnection:** “집에 있는 자전거나 장난감에서 톱니바퀴를 찾아 큰 것과 작은 것 중 어느 쪽이 더 많이 도는지 살펴보세요.”
- **cleanupChecklist:** true (톱니바퀴 4개, 축 3개, 바퀴 4개, 멈춤 고리 2개)
- **nextLessonId:** `making/pulley-crane-01` (g5-6) / `making/crank-winch-01` (g3-4)

---

## 5. Pre-publish verification still required (both exemplars)

- [ ] Build both models with the real kit; confirm hole numbers, pin lengths, axle lengths, wheel clearance.
- [ ] Measure trial results with the real kit (2 people, independently) and record in `review`.
- [ ] Confirm 2022 개정 curriculum links and codes (teacher reviewer).
- [ ] Source/licence real-world photos (송전탑, 철교, 자전거 뼈대, 자전거 기어, 거품기).
- [ ] Pilot with one class per band; adjust timing.

---

## 6. Stage 3 preparation — detailed outlines for the remaining 8 lessons (A03-3)

Status: all 8 authored in Stage 3 (A03-4); deviations in §10.
These outlines replace the short §2 outlines for Stage 3 authoring. Every outline below:
- is checked against the **published catalog** (`making-parts.json` v0.1.0: beam-7/9/11, pin, pin-long, axle-8/10, gear-8t/24t/40t, wheel-m r=2.5, crank arm=2, bushing; all beam holes `pin-hole`, axis −y, 1 U pitch);
- lists **new parts** it needs (collected in §7 for A01);
- names the **simulation scenario** (MVP ids: `gear-train`, `vehicle`, `lever-balance`, `pulley-lift`, `frame-rigidity`);
- gives **hand-computed expected values** where a number is claimed;
- uses the standard step skeleton `intro → observe → build-NN → exp-… → explain → quiz → wrap`.

Geometry note used throughout: gear pitch radius = teeth/16 U, so mesh centre distances are 24+24 = 3, 40+8 = 3, 8+24 = 2, 24+40 = 4 U. Real-world size of 1 U is **not known yet** (kit decision Q1/Q2); lengths below are in U and must be converted after a real-kit check.

### 6.1 `making/rolling-car-01` — 데굴데굴 바퀴 자동차 (g1-2, 40 min)
- **Key question:** 바퀴가 있으면 왜 옮기기가 쉬울까요?
- **Steps (min):** intro 3 · observe 4 (막대를 밀어 미끄러뜨리기 vs 바퀴 굴리기, 예상: 어느 쪽이 더 멀리?) · build-01..04 12 · exp-surface 10 · explain 4 · quiz 4 · wrap 3 = 40.
- **Build (existing parts only):** side-left/side-right `beam-11` · rear `axle-8` at hole-1, front `axle-8` at hole-11 · 4× `wheel-m`. Axial offsets as gear-car (wheel 0, beam 1, beam 6, wheel 7). This is gear-car build-01..04 without gears — reuse instance ids so gear-car can later say "지난번 자동차에 톱니바퀴를 달아요".
- **Experiment:** IV `iv-surface` = 책상 / 수건 (categorical). DV `dv-distance` = rolled distance in **막대 개수** (count, beam-11 laid end to end). Controlled: same ramp (책 2권), same start line, 손을 떼기만 (밀지 않기). Expected: 책상 > 수건 (qualitative; no number until pilot). Extension (60 min): 바퀴를 빼고 같은 경사에서 미끄러뜨리기 → 거의 움직이지 않음.
- **Simulation:** `vehicle` — shows wheel turns and distance = turns × 2π·2.5 U (15.71 U per turn). Surface friction is **not** simulated → `realVsSimNote` explains: "화면은 바닥이 붙잡는 힘을 계산하지 않아요".
- **Quiz:** MC 잘 굴러갈 바퀴(동그라미/네모/세모) · TF "수건 위에서 더 멀리 가요"(X) · MC 차가 멈춘 까닭(바닥이 차를 붙잡아서 / 힘이 다 떨어져서 / 바퀴가 지쳐서).
- **Misconceptions:** `mc-motion-needs-force`, `mc-friction-bad`.
- **Accuracy notes:** "붙잡는 힘" is the g1-2 wording for friction; do not say "힘이 다 떨어져서 멈춰요" anywhere (that is the misconception). Wheels pressed against the beam add rubbing friction → hint "손톱만큼 띄우기" (same as gear-car).

### 6.2 `making/seesaw-01` — 균형 잡는 시소 (g1-2, g3-4, 40 min)
- **Key question:** 무거운 친구와 시소를 탈 때 나는 어디에 앉아야 할까요?
- **Steps:** intro 3 · observe 4 (예상) · build-01..03 9 · exp-balance 12 · explain 5 · quiz 4 · wrap 3 = 40.
- **Build:** seesaw bar `beam-11` pivoting on an `axle-8` through **hole-6** (centre hole, so the bar balances empty) · stand from 2× `beam-7` standing on a **base plate (new)** · `bushing` ×2 to keep the bar centred. Weights = **`weight-1` (new)**: a 1-unit mass with a pin that plugs into a beam hole (real class: identical coins in a clip).
- **Experiment:**
  - g1-2: IV = number of weights on the right at hole-10 (1 vs 2) with 1 weight on the left at hole-2. DV = which side goes down. Expected: 1 vs 1 → 수평; 1 vs 2 → 오른쪽이 내려가요.
  - g3-4: IV = hole of 1 weight on the left; fixed 2 weights on the right at distance 2 (hole-8). DV = 수평인가요? Expected (weight × distance from hole-6): balance when the single weight is at distance **4** (hole-2): 1×4 = 2×2. Distance 3 → 오른쪽이 내려가요; distance 5 → 왼쪽이 내려가요.
- **Simulation:** `lever-balance` (Stage 3 implementation by A01). Params: pivot hole, list of {hole, mass}. Output: torque sum sign → tilt direction. Fixture values: left 1@4 vs right 2@2 → net torque 0 → level; 1@3 vs 2@2 → right down; 1@5 vs 2@2 → left down.
- **Quiz:** image/MC 균형 잡힌 그림 · g3-4 only TF "무거운 쪽이 항상 내려가요" (X; feedback about distance — not used for g1-2, where the experiment keeps distance fixed) · g1-2 MC "동전 2개 쪽과 1개 쪽 중 어디가 내려갈까요?" (같은 자리일 때 2개 쪽) · g3-4 ordering: 무거운 친구가 앉을 자리(받침점에 가까울수록).
- **Misconceptions:** `mc-lever-heavier-side`, `mc-heavy-stable`.
- **Curriculum:** g3-4 **core** — [4과01-02] 수평잡기 활동으로 물체의 무게 비교 (code checked, see §9). g1-2 enrichment (슬기로운 생활).
- **Accuracy notes:** pivot must turn freely (revolute axle in `pin-hole` — catalog already gives revolute). Kit pivot friction hides small imbalances; expected values allow "거의 수평". Avoid the word 토크; g3-4 says "무게와 받침점까지의 거리".

### 6.3 `making/strong-bridge-01` — 튼튼한 다리 만들기 (g3-4, 60 min)
- **Key question:** 같은 막대로 더 튼튼한 다리를 만들려면 어떻게 해야 할까요?
- **Steps:** intro 4 · observe 5 · build-01..06 20 · exp-load 15 · explain 7 · quiz 5 · wrap 4 = 60.
- **Build (existing parts only):** one side truss = two stable-tower frames side by side: bottom chord 2× `beam-9`, top chord 2× `beam-9`, verticals 3× `beam-7`, diagonals 2× `beam-11` (6-8-10 panels, span 16 U, height 6 U). Corners where 3 parts meet use `pin-long`; others `pin`. Two identical side trusses joined by cross `axle-8`s at the bottom chord holes (deck). Reuses stable-tower geometry — students recognise "세모 2개".
- **Experiment:** IV `iv-bridge` = 평평한 다리(막대를 핀으로 이어 놓기만) / 세모 다리(트러스). DV `dv-load` = coins in a cup hung at mid-span before the deck sags 1 cm or folds (count). Controlled: 같은 간격(책 두 더미 사이), 같은 위치에 컵, 같은 동전. Expected: flat pinned chain folds at its joints with the empty cup (≈0 coins); truss holds many (number from pilot, **TBD**).
- **Simulation:** `frame-rigidity` with a `load` param (**scenario extension request, §7**). Fixtures:
  - Flat bridge = 2 beams pinned at mid-span, **resting** on two book stacks (each support = 1 contact constraint, not a pin). Planar DOF = 3·2 − 2·1 (mid pin) − 1·2 (supports) = **2** → folds at the mid joint under load.
  - Even if both ends were pinned to the supports (three-hinge span), the three hinges are **collinear**, which is an instantaneous mechanism: it still sags into a shallow V. The sim must show "sags", never "rigid", for a flat pinned chain.
  - Truss (triangulated, 6-8-10 panels): DOF 0 relative to its supports → stays; only real-kit pin play gives a small sag.
- **Quiz:** image-select bridges with triangles (real truss photos) · MC "다리 가운데에 무게를 올리면 위쪽 막대는 (눌려요/당겨져요)" — top chord **눌려요** (compression), bottom chord **당겨져요** (tension) for a simply supported truss · ordering by strength from class record.
- **Misconceptions:** `mc-shape-material`.
- **Accuracy notes:** g3-4 words "누르는 힘 / 당기는 힘" only, no 압축/인장. In a real kit the deck sag also comes from pin play; measure sag, don't claim zero.

### 6.4 `making/gear-spinner-01` — 빙글빙글 톱니바퀴 (g3-4, 40 min)
- **Key question:** 세 번째 톱니바퀴는 어느 쪽으로 돌까요?
- **Steps:** intro 3 · observe 4 · build-01..04 10 · exp-chain 12 · explain 5 · quiz 4 · wrap 2 = 40.
- **Build (existing parts):** rail `beam-11` lying flat · `axle-8` in holes 1, 4, 7, 10 (3 U apart) · `gear-24t` on each · `crank` on the first axle · `bushing` under each gear. Stickers on every gear.
- **Experiment:** IV `iv-count` = 2 / 3 / 4 gears in the row (remove gears from the end). DV `dv-last-direction` = 첫 톱니바퀴와 같은 방향 / 반대 방향; DV `dv-turns` = turns of the last gear per crank turn. Prediction before each trial. Expected: 2 → 반대, 1바퀴 · 3 → 같은, 1바퀴 · 4 → 반대, 1바퀴 (all 24t, ratio 1). Rule (g3-4 wording): "톱니바퀴가 짝수 개면 마지막은 반대, 홀수 개면 같은 방향". Extension: two-gear swap 40t at hole-1 + 8t at hole-4 (centre distance 3 ✓) → 8t turns 5 times per crank turn.
- **Do not author:** 40t next to a 24t at 3 U (needs 4 U; parts collide / don't mesh).
- **Simulation:** `gear-train` (chain mode). Fixture: n equal gears in a line → output direction = (−1)^(n−1), ratio 1.
- **Quiz:** MC direction arrows for gear 3 · TF "맞물린 톱니바퀴는 같은 방향으로 돌아요"(X) · MC "톱니바퀴 5개면 마지막은?"(같은 방향).
- **Misconceptions:** `mc-gear-same-direction`, `mc-big-gear-faster` (extension).

### 6.5 `making/crank-winch-01` — 영차영차 감아올리기 (g3-4, g5-6, 60 min)
- **Key question:** 손잡이 길이를 바꾸면 무엇이 달라질까요?
- **Steps:** intro 4 · observe 5 · build-01..05 17 · exp-arm 16 · explain 7 · quiz 6 · wrap 5 = 60.
- **Build:** two towers of `beam-7` on a **base plate (new)** · drum axle `axle-8` across the towers · **`drum` (new, radius 0.5 U, axle-hole hub)** in the middle · `crank` (arm 2 U) on one end, `bushing` on the other. Rope + load are **scenario visuals** (not catalog parts; see §7). Trial B swaps `crank` for **`crank-long` (new, arm 4 U)**.
  - Why new parts: catalog beam holes are round (`pin-hole`, revolute on an axle), so a crank arm built from a beam would spin freely and transmit nothing. A real kit needs a cross-hole arm; the procedural catalog needs `crank-long`.
- **Experiment:** IV `iv-arm` = 짧은 손잡이(2) / 긴 손잡이(4). DV `dv-effort` (rating; g5-6 also a force reading with a spring scale, optional) · DV `dv-turns` = crank turns to lift the cup 20 cm. Controlled: 같은 짐, 같은 줄, 같은 드럼.
  - Expected (ideal, no friction): handle force F = W × r_drum / R_arm → arm 2: **W/4**; arm 4: **W/8** (half of the short arm). Turns to lift h: h / (2π·r_drum) — **the same for both arms** (the drum sets it); with r = 0.5 U, 1 turn lifts 3.14 U. Hand path per turn: 2π·R → 12.57 U vs 25.13 U (long arm: half the force, twice the hand path; work equal).
- **Simulation:** `pulley-lift` used in **winch mode** (params drumRadius, armLength, load) — request in §7 (or a separate `winch` id; Leader to decide).
- **Quiz:** MC 가장 가볍게 돌릴 수 있는 손잡이 · TF "긴 손잡이로 돌리면 힘도 덜 들고 손도 덜 움직여요"(X) · g5-6 MC: 손잡이를 2배 길게 하면 필요한 힘은? (절반) · real-world image-select: 연필깎이 손잡이, 낚싯대 릴 ✓ vs 가위 ✗.
- **Misconceptions:** `mc-free-lunch`, `mc-more-always-better`.
- **Curriculum:** g3-4 **core-adjacent** — [4과01-03] 지레·빗면 같은 도구를 이용하면 드는 힘의 크기가 달라짐 (code checked, §9). The crank (wheel and axle) is not named in the standard, so link as `enrichment` with a note "도구 이용 — 4과01-03과 연계".
- **Safety:** load ≤ 200 g; hands never under the cup.

### 6.6 `making/pulley-crane-01` — 도르래 기중기 (g5-6, 60 min)
- **Key question:** 도르래를 쓰면 무엇이 편해질까요?
- **Steps:** intro 4 · observe 5 · build-01..05 15 · exp-pulley 18 · explain 7 · quiz 6 · wrap 5 = 60.
- **Build:** gantry from 2× `beam-11` towers on a **base plate (new)** + top `axle-8` · **`pulley-m` (new, groove radius 1 U, axle-hole hub)** fixed on the top axle · second `pulley-m` on a short `axle-8` hanging from the rope (movable pulley) with **`weight-1` (new)** below. Rope = scenario visual.
- **Experiment:** IV `iv-setup` = 직접 들기 / 고정도르래 / 움직도르래. DV `dv-force` (spring scale N, or rubber-band stretch in cm) · DV `dv-rope` = rope pulled to lift 10 cm. 3 repeats, average.
  - Expected, load W (example 1.0 N ≈ 100 g), movable pulley weight w (example 0.1 N):
    - 직접: F = W = 1.0 N; rope 10 cm.
    - 고정도르래: F ≈ W = 1.0 N (slightly more with friction); rope 10 cm; **direction changes** (pull down to lift up).
    - 움직도르래: F ≈ (W + w)/2 = **0.55 N**; rope **20 cm**.
- **Simulation:** `pulley-lift` (Stage 3, A01). Fixtures: fixed → force ratio 1, rope ratio 1; movable → force (W+w)/2, rope ratio 2.
- **Quiz:** MC which setup needs the least force · TF "고정도르래를 쓰면 힘이 절반만 들어요"(X) · ordering by rope length · g5-6 MC "움직도르래로 30 cm 들려면 줄을 얼마나 당겨야 할까요?"(60 cm).
- **Misconceptions:** `mc-fixed-pulley-halves`, `mc-free-lunch`.
- **Curriculum:** pulleys are **not** in 2022 3–6 science standards as far as checked (unverified) → `enrichment`; link 4과01-03 (도구로 드는 힘이 달라짐) as background.
- **Materials question (open):** spring scales — the 2022 3–4 standard on 무게 uses 수평잡기 rather than a spring scale; schools may still own them. Fallback: rubber band + ruler as a relative force meter.

### 6.7 `making/rubber-car-01` — 고무줄 동력 자동차 (g5-6, 80 min)
- **Key question:** 고무줄을 많이 감을수록 자동차는 항상 더 멀리 갈까요?
- **Steps:** intro 4 · observe 6 · build-01..05 20 · exp-winds 28 · explain 9 · quiz 7 · wrap 6 = 80.
- **Build:** rolling-car chassis (§6.1) · **`hook-pin` (new)** on the front of the chassis · rubber band from hook to rear axle (**scenario visual + `rubber-band` param**, not a catalog part) · stickers.
- **Experiment:** IV `iv-winds` = 5 / 10 / 15 감기. DV `dv-distance` (cm, 3 trials, average) · g5-6 optional DV `dv-time` (s) → 속력 = 거리 ÷ 시간. Controlled: 같은 고무줄, 같은 바닥, 출발선, 밀지 않고 놓기.
  - Expected (qualitative): more winds → farther, up to a limit (band slips off the hook, wheels spin, band fully unwinds then the car coasts). Trial-to-trial spread is normal → that is why we average 3 trials.
  - Teacher-only note: for an ideal linear band, stored energy grows faster than the number of winds (∝ stretch²), but real bands are non-linear and lose energy to slip and heat — do **not** promise "2배 감으면 2배 멀리" (or 4×).
- **Simulation:** `vehicle` with an energy-source param (**extension request, §7**): initial elastic energy → wheel turns → distance with a constant rolling-loss term. Show an energy bar (탄성 에너지 → 운동 에너지 → 열·소리).
- **Quiz:** MC energy chain order (ordering item) · TF "한 번만 재면 충분해요"(X) · MC 자동차가 멈춘 까닭: 바닥과 공기가 붙잡아서 에너지가 열·소리로 바뀌어서 ✓ / 에너지가 사라져서 ✗ · g5-6 calc: 3 m를 6초에 갔다면 속력은? (0.5 m/s).
- **Misconceptions:** `mc-rubber-force-stored`, `mc-more-always-better`, `mc-motion-needs-force`.
- **Curriculum:** g5-6 **core** for the speed part — [6과10-02] 이동 거리와 걸린 시간으로 속력 구하기 (code checked, §9). Energy part: 5–6 "자원과 에너지" area — code **unverified**.
- **Safety:** wind with the car held; launch along a cleared floor lane; never aim bands at faces.

### 6.8 `making/cam-toy-01` — 들썩들썩 캠 장난감 (g5-6, 60 min)
- **Key question:** 빙글빙글 도는 움직임을 위아래 움직임으로 바꾸려면?
- **Steps:** intro 4 · observe 5 · build-01..06 18 · exp-offset 15 · explain 7 · quiz 6 · wrap 5 = 60.
- **Build:** box frame of `beam-7`/`beam-9` + pins · cam shaft `axle-8` with `crank` · **`cam-disc` (new: round disc radius 2.5 U with three axle-holes `hub-0` (centre), `hub-1` (1 U off centre), `hub-2` (2 U off centre))** · follower = `beam-7` standing vertically, guided through a hole in the top beam (**`follower-guide`** may be needed) with a paper figure on top.
- **Experiment:** IV `iv-offset` = 가운데 / 1칸 / 2칸 (hub used). DV `dv-rise` = follower travel (U, then cm after real-kit check). Expected (round eccentric, flat-bottom follower): travel = **2 × offset** → 0 / 2 / 4 U. One up-down per shaft turn.
- **Simulation:** **no MVP scenario covers this** → request `cam-follower` (§7) or run the lesson without simulation (animated diagram only).
- **Quiz:** MC predicted rise for offset 1 (2칸) · image-select toys with cams (autumaton toys; verify photo) · TF "캠이 가운데에 끼워져 있으면 위아래로 움직이지 않아요"(O).
- **Misconceptions:** `mc-sim-is-truth` (follower may stick in the guide), new `mc-rotation-only` optional.

### 6.9 `making/lever-lift-01` — 영차! 지레로 무거운 돌 들기 (g3-4 core, g5-6 extension, 40 min)
Added in Stage 6 (2026-12-14), after the other §6 outlines; spec `docs/superpowers/specs/2026-12-14-lever-lift-lesson-design.md`. Status `draft`.
- **Key question:** g3-4 무거운 돌을 조금의 힘으로 들어 올리려면 어디를 눌러야 할까요? · g5-6 추 1개로 추 3개짜리 돌을 들어 올릴 수 있을까요? 몇 칸 떨어진 곳을 눌러야 할까요?
- **Steps (min):** intro 3 · observe 4 (자·연필·지우개 지레; 예상: 받침점 가까이 / 멀리 / 같아요) · build-01..03 9 · exp-lift 14 · explain 4 · quiz 4 · wrap 2 = 40. 60-min plan: exp-lift 25 · explain 8 · quiz 6 · wrap 5.
- **Build (same as seesaw-01, no new parts):** stand from 2× `beam-7` pinned twice to the `base-plate` (rails a-3/a2-3, b-3/b2-3) · `top-axle` (`axle-8`) through both towers' hole-7 and the bar `beam-11` at **hole-6** · the "stone" = 3 stacked `weight-1` at **hole-5** (1 hole left of the pivot). Kit: `weight-1` ×7 per pair (stone 3 + up to 4 effort).
- **Experiment:** IV `iv-push-hole` = push position d1 hole-7 / d2 hole-8 / d3 hole-9 (g5-6 only) / d4 hole-10 (1–4 holes from the pivot). DVs `dv-count` = weights stacked until the stone rises (count, 개; counted by students) and `dv-tilt` = final state (sim output `tilt`). Controlled: stone 3 weights at hole-5, pivot at hole-6, identical weights added one at a time.
- **Expected (weights × distance; stone side 3 × 1 = 3):** d1 4 weights (4 × 1 = 4 > 3; 3 weights = 3 → level) · d2 2 weights (2 × 2 = 4 > 3) · d3 2 weights (1 × 3 = 3 → level; 2 × 3 = 6 > 3) · d4 1 weight (1 × 4 = 4 > 3). Every trial's expected `tilt` = `right-down` (돌이 올라가요).
- **Simulation:** `lever-balance` (existing scenario, `params.beam = "bar"`). The setup goal of each trial holds the final weight count, so the sim shows the end state; students count the weights themselves.
- **Quiz:** MC 가장 적은 힘이 드는 곳(받침점에서 가장 먼 끝) · TF "멀리 누를수록 힘이 더 많이 든다"(X, `mc-lever-push-near`) · MC 2칸에서 필요한 추(2개) · g3-4 MC 장도리 손잡이 끝 · g5-6 MC 추 4개짜리 돌(1칸)을 추 1개로 들려면 5칸 (5 > 4; 4칸은 4 = 4로 수평). 40-min core: q1–q3.
- **Misconceptions:** `mc-lever-push-near` (돌 가까이 누를수록 쉽다), `mc-sim-is-truth`.
- **Curriculum:** g3-4 **core** — [4과01-03] 지레로 드는 힘의 크기가 달라짐 (secondary, see §9). g5-6 enrichment, code unverified.
- **Accuracy notes:** no "토크"/"모멘트"; g3-4 at most says "추 개수 × 받침점까지 칸 수". Kit pivot friction can stall the bar near level, so students record the count when the stone **clearly** rises (teacher note + realVsSimNote). `nextLessonId` = strong-bridge-01; seesaw-01 is unchanged.

## 7. New parts and scenario extensions needed for Stage 3 (request to A01 / Leader)

| Need | Kind | Used by | Spec (proposal) | Korean label (A03 adds to `making-parts.ko.json` when the part lands) |
|---|---|---|---|---|
| `base-plate` | part | seesaw, crank-winch, pulley-crane | flat plate with a grid of `pin-hole`s (e.g. 11×7), axis +y, `through: true` | 바닥판 |
| `weight-1` | part | seesaw, pulley-crane | 1 mass unit, male `pin` port; `mechanics.massHint: 1` | 추 / 무게추 |
| `drum` | part | crank-winch | radius 0.5 U, width 1, female `axle-hole` hub | g1-2 —; all: 감는 통(드럼) |
| `crank-long` | part | crank-winch | like `crank`, armLength 4 | 긴 크랭크 손잡이 |
| `pulley-m` | part | pulley-crane | groove radius 1 U, female `axle-hole` hub, `mechanics.pulley.radius: 1` | 도르래 |
| `hook-pin` | part | rubber-car | male `pin` + hook anchor point for the band | 고리 핀 |
| `cam-disc` | part | cam-toy | disc radius 2.5 U, axle-holes `hub-0`/`hub-1`/`hub-2` at 0/1/2 U from centre | 캠(중심이 비켜난 바퀴) |
| `follower-guide` (maybe) | part | cam-toy | beam-like guide with a vertical slot | 안내 막대 |
| rope / string | scenario visual | crank-winch, pulley-crane | not a catalog part; scenario draws it between declared anchor ports | 줄 |
| rubber band | scenario visual + param | rubber-car | `stretch`/`winds` param; energy source | 고무줄 |
| `frame-rigidity` + `load` | scenario extension | strong-bridge | point load at a joint; collinear three-hinge spans must sag | — |
| `lever-balance` | scenario (Stage 3) | seesaw | pivot + list of {position, mass} → tilt sign | — |
| `pulley-lift` (fixed/movable + winch mode) | scenario (Stage 3) | pulley-crane, crank-winch | outputs force ratio and rope/hand travel | — |
| `vehicle` + energy source | scenario extension | rubber-car | initial elastic energy, rolling-loss coefficient; outputs distance, time, speed | — |
| `cam-follower` | new scenario | cam-toy | eccentric offset → follower displacement = offset·(1 − cos φ) for flat follower; travel 2·offset | — |

Content will not reference any of these until A01 publishes them; Stage 3 lesson JSON is authored against the catalog version that contains them.

## 8. Photos and media needed

All under `public/assets/content/making/<lesson>/`, webp ≤ 300 KB, ≥ 1600 px wide, `alt` required; licensed or self-shot (credit for third-party under `third-party/`). Real-object photos must actually show the claimed feature.

| Lesson | File (proposal) | Subject | Use | Must show |
|---|---|---|---|---|
| stable-tower-01 | `pylon.webp` | 송전탑 | intro, quiz q4 | lattice of triangles clearly visible |
| stable-tower-01 | `truss-bridge.webp` | 철교(트러스 다리) | explain, quiz q4 | triangles in the side truss |
| stable-tower-01 | `bike-frame.webp` | 자전거 뼈대 | explain, quiz q4 | two triangles of the diamond frame |
| stable-tower-01 | `round-plate.webp` | 동그란 접시 | quiz q4 distractor | plain round plate |
| stable-tower-01 | `frame-square.webp`, `frame-braced.webp`, `frame-triangle.webp` | kit frames | quiz q1 (imageSelect) | can be scene snapshots instead of photos |
| gear-car-01 | `bike-gears.webp` | 자전거 체인링·스프로킷 | intro, explain | big front, small rear sprocket, chain |
| gear-car-01 | `hand-whisk.webp` | 손 거품기 | explain realWorld | visible meshing gears (verify product) |
| rolling-car-01 | `square-wheel.webp` + `round-wheel.webp` | 바퀴 모양 비교 | quiz | can be drawings |
| seesaw-01 | `playground-seesaw.webp` | 놀이터 시소 | intro | pivot in the middle |
| strong-bridge-01 | `beam-bridge.webp`, `truss-bridge-2.webp` | 다리 종류 | intro, quiz | span types distinguishable |
| gear-spinner-01 | `clock-gears.webp` | 시계 속 톱니바퀴 | intro | several meshing gears |
| crank-winch-01 | `pencil-sharpener.webp`, `fishing-reel.webp`, `scissors.webp` | 손잡이 도구 | quiz image-select | crank handle visible |
| crank-winch-01 | `well-winch.webp` | 우물 도르래·감개 | intro | crank + drum |
| pulley-crane-01 | `flagpole.webp` | 국기 게양대 (고정도르래) | intro | pulley at the top |
| pulley-crane-01 | `crane-hook.webp` | 크레인 갈고리 (움직도르래) | explain | pulley block on the hook |
| rubber-car-01 | `rubber-band-toy.webp` | 고무줄 동력 장난감 | intro | band wound on axle |
| cam-toy-01 | `automaton-toy.webp` | 캠 장난감(오토마타) | intro, quiz | visible cam under follower (verify) |

Audio (optional, open question Q6 in the Stage 0 report): read-aloud mp3 for g1-2 instructions — not scheduled.

## 9. 2022 개정 교육과정 — code verification status

Method (2026-12-08): web search of secondary sources (교육청 성취수준 자료, 정리 사이트, 나무위키). **"Verified (secondary)"** = the same code and wording appeared in at least one secondary source consistent with the 고시 structure; still to be checked against the official text (교육부 고시 제2022-33호, ncic.re.kr) by a teacher reviewer before `published`. **"Unverified"** = code not found; link stays without `standardCode`.

| Code | Wording (summary) | Status | Lessons |
|---|---|---|---|
| [4과01-01] | 일상생활에서 힘과 관련된 현상에 흥미를 갖고, 물체를 밀거나 당길 때 나타나는 현상을 관찰한다 | Verified (secondary) | rolling-car-01 (g3-4 use), strong-bridge-01 |
| [4과01-02] | 수평잡기 활동을 통해 물체의 무게를 비교한다 | Verified (secondary) | seesaw-01 (**core**, g3-4) |
| [4과01-03] | 지레, 빗면 같은 도구를 이용하면 물체를 들어 올릴 때 드는 힘의 크기가 달라짐을 알고, 생활 속 쓰임을 조사·공유한다 | Verified (secondary) | seesaw-01, lever-lift-01 (**core**, g3-4; g5-6 enrichment), crank-winch-01, pulley-crane-01 (background), gear-car-01 (background) |
| [6과10-01] | 운동하는 물체의 위치가 시간에 따라 변함을 알고 표현한다 | Verified (secondary) | rubber-car-01 |
| [6과10-02] | 이동 거리와 걸린 시간으로 속력을 구하고 빠르기를 비교한다 | Verified (secondary) | rubber-car-01 (**core** for the speed part) |
| 5–6 "자원과 에너지" (에너지 전환) | — | Unverified (code not found) | rubber-car-01 |
| 슬기로운 생활 [2슬…] (탐구·관찰) | — | Unverified | stable-tower-01, rolling-car-01, seesaw-01 (g1-2) |
| 즐거운 생활 [2즐…] (만들기) | — | Unverified | all g1-2 lessons |
| 실과 5–6 기술 (기술적 문제해결과 혁신 / 지속가능한 기술과 융합) | — | Unverified (area names found; codes not) | gear-car-01, crank-winch-01, cam-toy-01 |
| 수학 5–6 비와 비율 | — | Unverified (taught in **6학년** in recent curricula — check) | gear-car-01 g5-6 key term "톱니 수의 비" |
| 수학 4 사각형·대각선 | — | Unverified (grade 4 per Leader/QA) | stable-tower-01 g3-4 key term "대각선" |

Consequences for content:
1. **Levers are core, not enrichment, for g3-4** ([4과01-03]). This changes the Stage 0 report §3 note ("levers mostly removed") — seesaw-01 and crank-winch-01 get `alignment: "core"` for g3-4 when authored.
2. "에너지와 생활" is the **2015** unit name; 2022 uses the area "자원과 에너지". Rubber-car must not cite the 2015 name.
3. If 비와 비율 is a 6th-grade topic, gear-car's g5-6 key term "톱니 수의 비" is pre-teaching for 5th graders. Keep the division wording ("÷") as the main path; the ":" notation is an extension. (Flag for the teacher reviewer; no content change until confirmed.)
4. Codes are written into lesson JSON `curriculumLinks[].standardCode` only after the official-text check; until then they live in `note`.

Sources (secondary): lessonflow.page 성취기준 3–4 and 5–6 pages; yugacrew.com 초등 과학 2022 개정 영역 정리; 나무위키 "2022 개정 교육과정/과학과"; 경상남도교육청 성취수준 자료 (gne.go.kr).

## 10. Authoring changes vs §6 (Stage 3)

- **strong-bridge-01:** a **king-post truss** replaces the two-panel 6-8-10 truss from §6.3: bottom chord 2× `beam-9` (16 U), king post `beam-7` (6 U), rafters 2× `beam-11` (10 U), joined at B0, B8, B16 and T8.
  - Reason: in the two-panel design the middle joints carry 4–5 parts, but `pin-long` holds at most 3. The king-post truss needs at most 3 per joint and is a classic real bridge and roof truss.
  - It is still built from 6-8-10 triangles: 4 joints and 5 bars, so planar DOF = 2·4 − 3 − 5 = 0.
  - The A01-8 `frame-rigidity` `load` mode is on (`load: 1`, resting supports). `dv-sag` (`underLoad`) is flat → "sags", truss → "holds". `dv-coins` stays a real-kit count with no numeric value.
- **gear-spinner-01:** bushings are dropped (each axle holds only the rail and a gear). The crank sits on axle-1 at offset 0. The extension trial uses 40t on axle-1 and 8t on axle-2, a 3 U pair. 40t next to 24t is never authored, because that pair needs 4 U.
- **rolling-car-01:** the extension trial "바퀴 없이" removes the four wheels on screen. The `vehicle` simulation only shows wheel turns and distance; floor friction is a real-kit observation (`realVsSimNote`).
- **Shared stand (seesaw, crank-winch, pulley-crane):** this is A01's tested rigid-tower recipe. Each `beam-7` tower is pinned twice: hole-1 → rail a-3 (or b-3) with orient 1, and hole-2 → the second row a2-3 (or b2-3). With two pins the tower cannot swing, and frame analysis counts the plate as rigid. `top-axle` runs through both towers' hole-7; the towers sit at axle offsets 0 and 6, so offsets 1–5 are inside and 7 is outside.
- **seesaw-01:** one `exp-balance` step with band-filtered IVs and trials replaces the two band experiments, because the loader times every step regardless of band.
  - g1-2: `right-a` (hole-10) vs 1/2 weights; trial b stacks `right-a2` on `stack`.
  - g3-4: 2 stacked weights at hole-8; the single weight sits at hole-2 / hole-3 / hole-1 (distance 4 / 3 / 5).
  - Weight instance ids differ per band, because ids must be unique across the lesson.
  - No bushings: the bar sits at axle offset 1.
- **crank-winch-01:** axle order is `stop` bushing at offset 1, drum at 3, crank at 7 (outside the tower). The screen lift is 6.2832 U, so `turnsToLift` = 2 for both arms.
  - g5-6 adds `dv-force` (`forceRatio` 0.25 / 0.125) and `dv-hand` (`handPathPerTurn` 12.57 / 25.13).
  - The g3-4 `dv-effort` is a rating with no sim.
- **pulley-crane-01:** the movable block is `m-axle` + `m-pulley` + `m-side` (beam-7, hole-1) + `m-load` (weight-1, hole-7). Mode is inferred.
  - Trial a removes both pulleys and the block (direct). Trial b removes the block (fixed). Trial c is the full build (movable).
  - The outline's ordering quiz (rope length) had a tie between direct and fixed. It is now an MC: "줄을 가장 길게 당겨야 하는 방법".
  - Resolved by A01: at rest the movable block hangs under the fixed pulley (4 U drop by default; optional param `hangDrop`), and the scene shows the hang before Run.
- **rubber-car-01:** chassis as rolling-car, plus `hook` (hook-pin) at side-left hole-9. `vehicle` energy model: `winds` per trial is 5/10/15, plus 25 as a g5-6 extension (the band slips past 20).
  - The screen distances are model units (116 / 178 / 212 / 229 U), so the record table stays qualitative and has no simOutput.
  - Optional `build-05` (no parts) names the band hook-up.
- **cam-toy-01:** the frame is `frame-bottom` beam-9 + 2× `beam-7` posts (orient 1) + `frame-top` beam-9.
  - The cam axle is at bottom hole-5: crank at offset 0, frame at 1, cam at 4.
  - The guide sits on `pin-long` at top holes 4 and 6 (offset 1), so cam and guide share one plane.
  - The follower `axle-8` stands in `slot` at offset 3, with its tip at the hub-1 low point. A01's scenario keeps the follower foot on the disc top for every hub, at rest and while turning.
  - Trials a and c swap the cam to `cam-0` / `cam-2` via setupGoal, with `trialParams.cam`.

## 11. Scientific accuracy checklist (A03-5)

Legend: ✅ checked by A03 (claim correct at the stated simplification; band wording fits; value hand-computed and, where simulated, reproduced by the golden test) · ⏳ pending (lesson not authored yet, or depends on a scenario that hasn't shipped) · 🧪 needs a real-kit pilot (a number the kit decides).
Common to all lessons: never "토크" in student text · g3-4 uses "누르는 힘 / 당기는 힘", not 압축/인장 · never "힘이 다 떨어져서 멈춰요" · never "2배 감으면 2배 멀리" · every lesson is `status: "draft"` until a teacher reviewer checks the curriculum codes and a real-kit pilot is done.

### 11.1 stable-tower-01 (g1-2, g3-4)
| Item | Check | Status |
|---|---|---|
| Claim: a pinned 4-bar frame shears; a diagonal makes 2 triangles and it stays | DOF 1 vs 0 (Grübler / Laman); sim `frameShape` changes/stays, golden ✓ | ✅ |
| Claim: a triangle with fixed side lengths has one shape (g3-4) | SSS congruence | ✅ |
| Geometry: brace lands on holes | 6-8-10 = 2 × (3-4-5); replay brace angle 36.87° | ✅ |
| Band wording: g1-2 "대각선 막대" introduced as a part name with "비스듬히 걸친 막대"; the geometry term "대각선" only in g3-4 (grade-4 math) | QA stage1 fix | ✅ |
| Misconceptions addressed: `mc-shape-material` (explain + q1), `mc-sim-is-truth` (realVsSimNote) | | ✅ |
| Real-world examples: 송전탑, 철교, 자전거 뼈대 all contain triangulated frames | | ✅ |
| Real-kit pin play makes the braced frame wobble slightly; stated, not hidden | | 🧪 |

### 11.2 rolling-car-01 (g1-2)
| Item | Check | Status |
|---|---|---|
| Claim: wheels roll, so moving is easier than sliding | rolling resistance ≪ sliding friction | ✅ |
| Claim: rough floor (towel) stops the car sooner | greater rolling resistance; direction of effect only, no number | ✅ / 🧪 distance |
| Wording: friction = "바닥이 붙잡아요"; no "힘이 다 떨어져서" (q3 lists it as a distractor with corrective feedback) | | ✅ |
| `mc-friction-bad`: explain line "붙잡아 주는 것도 필요해요… 헛돌지 않고" | | ✅ |
| Non-standard unit (beam count) fits g1-2 | | ✅ |
| Sim honesty: `vehicle` doesn't model the surface; realVsSimNote says so | | ✅ |

### 11.3 seesaw-01 (g1-2, g3-4)
| Item | Check | Status |
|---|---|---|
| g1-2: at equal distance, the heavier side goes down | moment sign; golden ✓ (1:1 level, 1:2 right-down) | ✅ |
| g3-4: balance when weight × distance is equal; 1@4 = 2@2; 1@3 → right down; 1@5 → left down | hand-computed; golden ✓ | ✅ |
| No "토크"; g3-4 says "무게와 받침점까지의 거리" | | ✅ |
| TF "무거운 쪽이 항상 내려가요" only for g3-4 (q3b) | | ✅ |
| Curriculum: [4과01-02] 수평잡기 is core for g3-4 (secondary source) | | ✅ link · ⏳ official text |

### 11.4 strong-bridge-01 (g3-4)
| Item | Check | Status |
|---|---|---|
| Claim: a flat pinned chain folds under a mid-span load | 2 beams + 1 pin resting on 2 supports: DOF 2; free-body frame DOF 1 → sim "changes", golden ✓ | ✅ |
| Claim: the king-post truss keeps its shape | 4 joints, 5 bars, DOF 0 → sim "stays", golden ✓ | ✅ |
| Claim (explain/q3): with a load at the bottom middle, the rafters are in compression (눌려요); the king post and bottom chord are in tension (당겨져요) | statics of a king-post truss with a centre-bottom load | ✅ |
| Wording: g3-4 uses 누르는 힘 / 당기는 힘 only; "하중" and "트러스" are glossed | | ✅ |
| Coins until a 1 cm sag: no numeric expected value (kit-dependent) | | 🧪 |
| Load: flat "sags", truss "holds" (`underLoad`) | golden ✓ | ✅ |

### 11.5 gear-spinner-01 (g3-4)
| Item | Check | Status |
|---|---|---|
| Claim: directly meshed gears turn opposite ways; n gears in a line → last same if n is odd, opposite if n is even | (−1)^(n−1); golden ✓ for 2/3/4 | ✅ |
| Claim: equal gears turn equally (ratio 1); the 40→8 pair gives 5 turns | Nin/Nout; golden ✓ (5) | ✅ |
| Geometry: 24+24 and 40+8 at 3 U; 24+40 not authored (needs 4 U) | pitch r = teeth/16 | ✅ |
| `mc-big-gear-faster`: q4 + teacher note (count the stickers) | | ✅ |

### 11.6 crank-winch-01 (g3-4, g5-6)
| Item | Check | Status |
|---|---|---|
| Claim: a longer arm needs less force (F = W·r/R → W/4 vs W/8) but the hand travels a bigger circle (12.57 vs 25.13 U per turn) | work conserved (ideal); golden ✓ | ✅ |
| Claim: the turns needed to lift h are the same for both arms (h / 2πr) | drum sets it; golden ✓ (2 and 2) | ✅ |
| Wording: g3-4 "돌리는 힘이 덜 들어요 / 손이 더 많이 움직여요"; g5-6 adds "절반" | | ✅ |
| `mc-free-lunch` TF "힘도 덜 들고 손도 덜 움직인다" (X) | | ✅ |
| Curriculum: [4과01-03] 도구로 드는 힘이 달라짐 — linked as background (the crank isn't named) | | ✅ link |

### 11.7 gear-car-01 (g3-4, g5-6)
| Item | Check | Status |
|---|---|---|
| Ratios A 1, B 5, C 0.2, D 1; directions opposite/opposite/opposite/same | golden ✓ | ✅ |
| Claim: a faster wheel needs more crank effort (torque × Nc/Nw) | ideal gear statics; student wording "돌리는 힘", no "토크" | ✅ |
| 40t outer radius 2.625 > wheel 2.5 → runs on a stand (B and C) | catalog geometry | ✅ |
| 비 vs 비율: key term "40 : 8" (비), turns = 40 ÷ 8 (비율 value), with a teacher note | | ✅ |
| Bicycle: the chain-linked sprockets turn the same way (teacher note) | | ✅ |
| 비와 비율 may be grade 6 → pre-teaching for grade 5 (flag) | | ⏳ teacher reviewer |

### 11.8 pulley-crane-01 (g5-6)
| Item | Check | Status |
|---|---|---|
| Fixed pulley: F ≈ W, rope = h, direction changes | ideal; golden ✓ | ✅ |
| Movable pulley: F = (W + w)/2 = 0.55 N for W = 1, w = 0.1; rope = 2h | ideal; pulley weight included; golden ✓ | ✅ |
| `mc-fixed-pulley-halves` TF (X) | | ✅ |
| Spring scale vs rubber-band fallback: relative force only | | 🧪 |

### 11.9 rubber-car-01 (g5-6)
| Item | Check | Status |
|---|---|---|
| Energy chain: elastic → motion → heat/sound; never "에너지가 사라져요" (q3 lists it as a distractor) | conservation | ✅ |
| More winds → farther, up to a limit; no proportional promise (teacher note: ∝ stretch² only for an ideal band) | sim 116/178/212/229 U for 5/10/15/25 (model units, not quoted to students) | ✅ / 🧪 cm |
| 3 trials + average; 속력 = 거리 ÷ 시간 (3 m / 6 s = 0.5 m/s) | [6과10-02] (secondary source) | ✅ |

### 11.10 cam-toy-01 (g5-6)
| Item | Check | Status |
|---|---|---|
| A round eccentric with a flat follower: displacement = e(1 − cos φ), travel 2e → 0 / 2 / 4 U for hub-0/1/2 | geometry; golden ✓ | ✅ |
| One up-and-down per shaft turn | A01 unit test | ✅ |
| Real-world example (automaton toy): verify before using a photo | | ⏳ owner |

### 11.11 lever-lift-01 (g3-4, g5-6)
| Item | Check | Status |
|---|---|---|
| Stone side = 3 weights × 1 hole = 3; the stone rises when the push side's (weights × holes) is bigger | moment sign; engine test `lever-balance: lever-lift-01` (`src/engine/sim-stage3.test.ts`) + golden replay ✓ | ✅ |
| d1 (hole-7): 4 × 1 = 4 > 3 → rises with 4; 3 × 1 = 3 → level | hand-computed; golden ✓ (right-down) | ✅ |
| d2 (hole-8): 2 × 2 = 4 > 3 → rises with 2 | hand-computed; golden ✓ (right-down) | ✅ |
| d4 (hole-10): 1 × 4 = 4 > 3 → rises with 1 | hand-computed; golden ✓ (right-down) | ✅ |
| g5-6 d3 (hole-9): 1 × 3 = 3 → level; 2 × 3 = 6 > 3 → rises with 2 | hand-computed; golden ✓ (right-down) | ✅ |
| g5-6 q5: stone of 4 at 1 hole = 4; one weight at 4 holes = 4 → level, at 5 holes = 5 > 4 → rises (answer 5칸) | hand-computed | ✅ |
| No "토크"/"모멘트"; g3-4 says only "추 개수 × 받침점까지 칸 수" | | ✅ |
| `mc-lever-push-near` addressed (d1 needs 4 weights, d4 needs 1; explain; q2) | | ✅ |
| Kit trial: 7 stacked weights hold on the bar, and the count at which the stone clearly rises matches the screen despite pivot friction | | 🧪 ⏳ |
| Curriculum: [4과01-03] 지레로 드는 힘이 달라짐 is core for g3-4 (secondary source); g5-6 code unverified | | ✅ link · ⏳ official text |

Sign-off: A03 signs each lesson when every row is ✅ or 🧪 with the pilot noted. A04 runs this checklist in Stage 3 QA.

## 12. Insect lab (Stage 5, A03-7) — `insect/insect-body-01`

The lab is `insect` (`capabilities: ["specimenObserve"]`, no part catalog, draft). The lesson runs 40 min for g3-4 (core) and g1-2 (enrichment).

Steps:
| Step | Min |
|---|---|
| intro | 4 |
| observe-ant | 12 |
| observe-spider | 8 |
| explain | 6 |
| quiz | 6 |
| wrap | 4 |

Specimens are procedural (A01-11):
- `procedural:insect?variant=ant`, worker ant with 0 wings.
- `procedural:spider`, with short pedipalps that are not counted in `node:legs`.

The workspace starts at `side-left`. The observe step has no camera field, so this adds no CR.

Hotspot contract (content id → anchor):
- Ant:
  - `head` → `node:head`
  - `thorax` → `node:thorax`
  - `abdomen` → `node:abdomen` (includes the petiole)
  - `antennae` → `node:antennae`
  - `compound-eyes` → `node:eyes`: label "눈" for g1-2, "겹눈" for g3-4
  - `legs` → `node:legs`
- Spider:
  - `cephalothorax` → `node:cephalothorax`
  - `abdomen` → `node:abdomen`
  - `legs` → `node:legs`
  - `pedipalps` → `node:pedipalps`

Curriculum codes are not verified. Both links say "미확인 — NCIC 원문 확인 필요": g3-4 과학 생명 (animal features and grouping) as core, and g1-2 슬기로운 생활 as enrichment. A secondary search only found analyses of the 2022 standards.

### 12.1 Accuracy checklist
| Item | Check | Status |
|---|---|---|
| Claim: an insect body has three parts (head, thorax, abdomen) | standard elementary definition | ✅ |
| Claim: insects have 6 legs, all attached to the thorax (g3-4) | 3 pairs on the pro-, meso- and metathorax | ✅ |
| Claim: the head has 2 antennae and compound eyes | true; many insects also have ocelli, which are not taught | ✅ |
| Claim: in winged insects the wings also attach to the thorax (g3-4 explain) | true (meso- and metathorax) | ✅ |
| Ant simplification: the petiole or waist counts with the abdomen; biologically the "가슴" (mesosoma) includes abdominal segment 1 (the propodeum) | stated in a g3-4 teacher note; students use 머리·가슴·배 | ✅ |
| Claim: a spider has 2 body parts (cephalothorax and abdomen) and 8 legs, all on the cephalothorax, with no antennae and no wings, so it is not an insect (arachnid) | true | ✅ |
| Spider pedipalps are not legs; a real spider can look like it has "10 legs" (teacher note) | true | ✅ |
| Spider silk comes from spinnerets at the tip of the abdomen | true | ✅ |
| Antennae are sensory (smell and touch): the hotspot says "냄새를 맡고 주변을 더듬어요" | true, simplified | ✅ |
| The compound eye is "작은 눈이 많이 모인 눈" (ommatidia) | true | ✅ |
| Quiz q3 distractors: spider (8 legs) and earthworm (no legs, annelid) are not insects | true | ✅ |
| `realWorld` examples: 개미, 나비, 메뚜기, 잠자리 and 무당벌레 are insects; 거미, 지렁이, 지네 and 공벌레 (an isopod crustacean) are not | true | ✅ |
| Band wording: g1-2 uses counting and "눈"; "겹눈" and "가슴에 붙어 있어요" are g3-4 only (objectives, explain, q5 and q6) | | ✅ |
| Captions and hotspots: every hook, prompt, prediction, quiz prompt and hotspot description is ≤ 3 lines at 24 chars per line; labels are ≤ 12 chars | audit script | ✅ |
| Curriculum code text | NCIC original | ⏳ teacher reviewer |
| Real-specimen activity (live ant or spider in a clear box) is optional | | 🧪 pilot |

## 13. Release readiness (Stage 6, A03-8)

This table is for the owner's publish decision.

**Decision (2026-12-10):** the owner approved publishing 4 lessons: stable-tower-01, seesaw-01, gear-spinner-01 and insect-body-01. Those 4 lessons and both labs (`making`, `insect`) are now `status: "published"`. The other 7 lessons stay `draft`. Production shows only `published` lessons. Preview builds (`VITE_INCLUDE_DRAFTS=true`) show all of them for pilot teachers.

Definitions:
- **Accuracy:** the §11 or §12.1 checklist rows for the science claims. ✅ means hand-checked, and simulated values are reproduced by the golden test.
- **Captions:** every caption field is ≤ 3 lines at 32 chars per line, which is the loader gate. Authoring also targets ≤ 3 lines at 24 chars per line, and every lesson meets that too (A03-6 audit, 2026-12-09).
- **🧪:** a number or behaviour only the real kit can settle. The screen lesson works without it.
- **Codes:** see §9. "secondary" means seen in secondary sources only; nothing is checked against the NCIC original yet. Codes stay in `curriculumLinks[].note`, not `standardCode`.
- **Photos:** none is required. Every quiz is text-only, and every intro works without an image. The photos listed in §8 are optional enrichment.

| Lesson | Bands | Accuracy | Captions | Open 🧪 kit values | Curriculum codes | Photo needs | Recommended | Reason |
|---|---|---|---|---|---|---|---|---|
| making/stable-tower-01 | g1-2, g3-4 | ✅ | ✅ | pin play makes the braced frame wobble a little (stated in the lesson) | g1-2 슬기로운 생활: unverified · g3-4 수학 4 대각선: unverified | optional: 송전탑, 철교, 자전거 (§8) | **published** | Qualitative claims only, golden-verified (frameShape), exemplar that passed QA in every stage; code links are enrichment notes only |
| making/rolling-car-01 | g1-2 | ✅ | ✅ | distance in beam lengths on desk vs towel (kit and floor dependent) | 슬기로운·즐거운 생활: unverified | optional: wheel shapes (can be drawings) | **review** | The core experiment (surface) is real-kit only. The sim doesn't model friction, so a pilot class should confirm the towel effect is visible with the kit |
| making/seesaw-01 | g1-2, g3-4 | ✅ | ✅ | pivot friction may hide a 1-hole imbalance ("거의 수평" is allowed) | g3-4 [4과01-02] core: secondary · g1-2: unverified | optional: playground seesaw | **published** | Core g3-4 standard (secondary-verified); all tilt outcomes golden-verified; kit friction is handled in the text |
| making/strong-bridge-01 | g3-4 | ✅ | ✅ | coins to a 1 cm sag (count recorded, no fixed answer) | [4과01-01]: secondary | optional: bridge types | **review** | Claims are solid (golden: changes/stays, sags/holds), but the coin load test needs a kit pilot for its materials and supports |
| making/gear-spinner-01 | g3-4 | ✅ | ✅ | none | [4과01-01..03] background: secondary | optional: clock gears | **published** | Deterministic directions and turns (golden ✓), no kit-dependent numbers |
| making/crank-winch-01 | g3-4, g5-6 | ✅ | ✅ | real force readings (spring scale optional) and turns to lift a cup to a set height (drum size in cm) | [4과01-03] background: secondary · 실과: unverified | optional: well winch; crank tools | **review** | Screen values are exact (W/4, W/8, 2 turns), but classroom turns and force depend on the kit drum and friction; pilot once |
| making/gear-car-01 | g3-4, g5-6 | ✅ | ✅ | none for ratios (stand needed for B/C, stated) | [4과01-03] background: secondary · 수학 비와 비율 (g5-6): unverified, possibly grade 6 | optional: bike gears, hand whisk | **review** | Needs a teacher-reviewer decision on the 비 key term for grade 5 (§9 item 3); science is otherwise golden-verified |
| making/pulley-crane-01 | g5-6 | ✅ | ✅ | spring-scale or rubber-band readings; real friction makes F > 0.55 W | pulleys: not in the standards (enrichment) · [4과01-03] background: secondary | optional: flagpole, crane hook | **review** | Measurement-heavy lesson; a pilot should confirm the force meter (spring scale vs rubber band) works with the kit's load |
| making/rubber-car-01 | g5-6 | ✅ | ✅ | distances and times in cm and s (band and floor dependent; the screen shows model units) | [6과10-02] core: secondary · 에너지 전환: unverified | optional: rubber-band toy | **review** | Core speed standard, but every recorded number is kit-dependent; pilot to confirm 3 runs fit in 28 min |
| making/cam-toy-01 | g5-6 | ✅ | ✅ | follower travel in cm once the size of 1 U is fixed (kit Q1/Q2) | 실과: unverified | optional: automaton toy (verify the photo shows a real cam) | **review** | Travel = 2 × offset is golden-verified; real-kit follower sticking and the cm conversion need a pilot |
| insect/insect-body-01 | g1-2, g3-4 | ✅ | ✅ | optional live-specimen activity | g3-4 생명: unverified · g1-2: unverified | none (procedural specimens) | **published** | Screen-only lesson with no kit; textbook-standard claims; simplifications stated in teacher notes; Stage 5 QA passed |
| plant/bean-life-01 | g1-2, g3-4 | ✅ (§14.1) | ✅ | optional real beans (soaked, sprouted, potted) | g3-4 생명 (식물의 한살이): unverified · g1-2: unverified | none (procedural specimens, 6 stages) | **published** (2026-12-14, owner request) | Screen-only lesson; every claim checked against the spec anti-goals (2026-12-14). Published before the teacher check that the 6 stage models match the textbook photos and before NCIC code verification — both still ⏳ |
| animal/fish-bird-01 | g1-2, g3-4 | ✅ (§15.1) | ✅ | optional classroom aquarium or bird photos | g3-4 생명 (동물의 생활): unverified · g1-2: unverified | none (procedural specimens; fish in a water backdrop) | **published** (2026-12-14, owner request) | Screen-only lesson; every claim checked against the spec anti-goals (2026-12-14). Published before the teacher check that the models are not scary for g1-2 and before NCIC code verification — both still ⏳ |

Summary:
- **Recommend publishing 4 lessons:** stable-tower-01, seesaw-01, gear-spinner-01 and insect-body-01. Do it after the owner's readability checks H1–H4 and FPS check, so production isn't empty at v1.0.0.
- **Keep 7 lessons at `review`** until a pilot teacher runs them on the preview with a real kit.

Blockers that apply to every lesson, none of them science errors:
- Curriculum codes need checking against the official text, by a teacher reviewer.
- The real-world size of 1 U (kit Q1/Q2) has to be fixed before any cm values can be quoted.

## 14. Plant lab (Stage 6, 2026-12-14) — `plant/bean-life-01`

Spec: `docs/superpowers/specs/2026-12-14-plant-animal-labs-design.md`. Design doc: `docs/lesson-designs/bean-life-01.md`.

The lab is `plant` (`capabilities: ["specimenObserve"]`, no part catalog). Lab and lesson are both `draft`. The lesson runs 40 min for g3-4 (core) and g1-2 (enrichment). A 60-min plan uses duration overrides only (no skipped steps).

Steps:
| Step | Min |
|---|---|
| intro | 3 |
| observe-seed | 4 |
| observe-germinating | 4 |
| observe-sprout | 5 |
| observe-seedling | 5 |
| observe-flowering | 5 |
| observe-fruiting | 5 |
| explain | 4 |
| quiz | 3 |
| wrap | 2 |

The specimens are procedural (`src/scene/specimen/specimen-bean.ts`), one static model per stage (no growth animation): `procedural:bean?stage=seed|germinating|sprout|seedling|flowering|fruiting`. The plant stands along +Y with the soil surface at y = 0. The soil is a translucent block, so roots stay visible and can be labelled. Every step starts at `side-left`.

Hotspot contract (content id → anchor; the label is in brackets):
- seed: `seed` → `node:seed` (씨), `seed-coat` → `node:seed-coat` (씨껍질), `hilum` → `node:hilum` (배꼽)
- germinating: `seed-coat` (씨껍질), `root` (뿌리), `soil` (흙) → `node:<id>`
- sprout: `cotyledons` (떡잎), `stem` (줄기), `seed-coat` (씨껍질), `root` (뿌리), `soil` (흙) → `node:<id>`
- seedling: `leaves` (본잎; the first simple pair), `cotyledons` (떡잎; shrinking), `stem`, `root`, `soil` → `node:<id>`
- flowering: `flowers` (꽃), `leaves` (본잎; trifoliate), `stem`, `root`, `soil` → `node:<id>`
- fruiting: `pods` (꼬투리; one is drawn open), `seeds` (씨; in the open pod), `leaves` (본잎), `stem`, `soil` → `node:<id>`. The `node:root` anchor exists but is not labelled.

Curriculum codes are not verified. Both links say "미확인 — NCIC 원문 확인 필요": g3-4 과학 생명 (식물의 한살이) as core, and g1-2 슬기로운 생활 as enrichment.

### 14.1 Accuracy checklist
Science check by the docs teammate (2026-12-14). It covers every hotspot, prompt, prediction, hint, explain line, key term, quiz item and answer, plus the teacher notes. Each was checked against the spec anti-goals and standard Korean grade 3–4 textbook content (식물의 한살이).

| Item | Check | Status |
|---|---|---|
| The root comes out of the seed first (germinating hotspot 뿌리, seed prediction, explain line 2, q1, wrap) | true for bean (radicle first) | ✅ |
| Cotyledons rise **above** the soil (epigeal) and later wither (sprout 떡잎/흙, seedling 떡잎, explain, wrap g3-4) | true for 강낭콩; the hypogeal 완두 is named only in a g3-4 teacher tip | ✅ |
| 떡잎 = "씨 속에 있던 두툼한 잎 2장" / "속에 담긴 양분을 내주고 점점 시들어요" | true (bean cotyledons store food) | ✅ |
| The first true leaves are a simple pair, and later leaves are 3-leaflet. Both are labelled 「본잎」; 「잎이 세 장씩 모여 있어요」 appears only in the flowering and fruiting steps | true. The model matches: seedling leaves are tagged `leaflets = 1`, flowering and fruiting `leaflets = 3` (`specimen-bean.ts`) | ✅ |
| 본잎 g3-4 = "떡잎 다음에 새로 나온 잎이에요. 떡잎보다 얇고 끝이 뾰족해요."; sprout prediction "떡잎 사이에서 새 잎" | true (the first true leaves are thin, ovate with a pointed tip; the cotyledons are thick and round; the epicotyl grows between the cotyledons). The seedling model's true leaves have a pointed tip (`specimen-bean.ts`, fix wave 2026-12-14) | ✅ |
| Seed prompt asks only about shape (「씨는 어떤 모양인가요?」); an all-band teacher tip says to look at seed colour before labels are on or after 「이름표 모두 숨기기」, because a shown label tints its part amber. The fruiting misconception note says to compare the seeds 「이름표를 숨기고」 | matches the app (highlight tint); fix wave 2026-12-14 | ✅ |
| All-band teacher tip: 씨껍질 = 씨의 겉면; for g1-2 「씨를 감싼 옷」 | true (testa = the seed's outer covering) | ✅ |
| The seed coat splits when the seed takes up water and swells (germinating 씨껍질); a soaked seed grows bigger and its coat wrinkles (g3-4 tip) | true | ✅ |
| 배꼽 = "씨가 꼬투리에 붙어 있던 자리", on the concave side (hint 2) | true (hilum = attachment scar on the inner curve) | ✅ |
| 줄기 lifts the cotyledons above the soil; roots hold the plant in the soil | true, simplified (no water-transport claims, per the spec non-goal) | ✅ |
| Pods form where the flowers were (fruiting 꼬투리, flowering prediction, explain, q3, wrap) | true | ✅ |
| Flowers and pods grow in the leaf axils, on the same side of the stem as their leaf | true (axillary racemes); the model tags each flower and pod with its leaf (`userData.axil`) and `specimen-bean.test.ts` checks the side (fix wave 2026-12-14) | ✅ |
| 꽃은 씨를 만드는 일을 해요; teacher note: pollination, mostly within one flower | true (common bean is mainly self-pollinating) | ✅ |
| The seeds in a pod are new 강낭콩; planting a ripe, dry seed grows a bean again (fruiting 씨, prediction, explain, q5, reflection) → the cycle closes | true; the g3-4 tip says unripe green-pod seeds sprout poorly | ✅ |
| 꼬투리 = 강낭콩의 열매 | true | ✅ |
| 한살이 = 씨가 싹 터서 자라고 꽃이 피어 열매를 맺어 다시 씨를 만드는 과정 | textbook definition | ✅ |
| Explain line 1 / q4 order: 씨 → 뿌리 → 떡잎 → (본잎 →) 꽃 → 꼬투리 | true | ✅ |
| `realWorld`: 강낭콩, 봉숭아 and 나팔꽃 are good life-cycle plants; 콩, 쌀, 옥수수 are seeds we eat | true at elementary level (a rice grain or corn kernel is botanically a one-seeded fruit; textbooks call them 씨) | ✅ |
| Safety: do not eat raw beans; wash hands after soil | true (raw kidney beans contain phytohaemagglutinin) | ✅ |
| Timing note: from sowing to pods takes months | true (about 2–3 months) | ✅ |
| Models: the sprout coat is empty and lies beside the plant; the fruiting model shows one open pod with seeds of the same shape and colour as the stage-1 seed; cotyledons are absent from flowering and fruiting | matches the text (`specimen-bean.ts`) | ✅ |
| Band wording: 한살이 and 양분 are g3-4 only; germinating prediction choices say 「잎」, not 「떡잎」, before the term is taught | | ✅ |
| Captions and hotspots: labels ≤ 12 chars; descriptions and prompts ≤ 2 caption lines (content report) | | ✅ |
| Labels point on geometry (QA rule) | `specimen.test.ts` content-hotspot test + e2e `stage6-plant-animal.spec.ts` (all markers render; screenshots in `docs/qa/stage6-plant-animal-screenshots/`) | ✅ |
| Stage models match textbook photos; not scary for g1-2 | teacher reviewer | ⏳ |
| Curriculum code text | NCIC original | ⏳ teacher reviewer |

## 15. Animal lab (Stage 6, 2026-12-14) — `animal/fish-bird-01`

Spec: `docs/superpowers/specs/2026-12-14-plant-animal-labs-design.md`. Design doc: `docs/lesson-designs/fish-bird-01.md`.

The lab is `animal` (`capabilities: ["specimenObserve"]`, no part catalog). Lab and lesson are both `draft`. The lesson runs 40 min for g3-4 (core) and g1-2 (enrichment). The 60-min plan uses duration overrides only.

Steps:
| Step | Min |
|---|---|
| intro | 4 |
| observe-fish | 10 |
| observe-bird | 10 |
| explain | 8 |
| quiz | 5 |
| wrap | 3 |

The specimens are procedural (`src/scene/specimen/specimen-animals.ts`). Both follow the insect conventions: long axis along X, head toward +X, up +Y. Both start at `side-left`.
- `procedural:fish`: a generic carp-like fish (no named species). It is drawn in a **water backdrop** (`specimenBackdrop` → `'water'`; the workspace sets `data-backdrop="water"` and hides the floor, grid and shadow).
- `procedural:bird`: stands on 2 legs with both wings half-open, on the normal floor.

Hotspot contract (content id → anchor; the label is in brackets):
- Fish: `head` (머리), `eyes` (눈), `mouth` (입), `gills` (아가미; points at the gill cover, and the text says 「이 덮개 안쪽에」), `body` (몸), `scales` (비늘), `fins` (지느러미; all fins), `fin-tail` (꼬리지느러미) → `node:<id>`. The anchors `fin-dorsal`, `fin-pectoral`, `fin-pelvic` and `fin-anal` exist but this lesson doesn't use them. The per-fin names are in a g3-4 teacher tip.
- Bird: `head` (머리), `eyes` (눈), `beak` (부리), `feathers` (깃털), `wings` (날개; both), `tail` (꼬리), `legs` (다리; both), `feet` (발) → `node:<id>`. The anchors `body`, `wing-l/r` and `leg-l/r` exist but are not used.

Curriculum codes are not verified. Both links say "미확인 — NCIC 원문 확인 필요": g3-4 과학 생명 (동물의 생활) as core, and g1-2 슬기로운 생활 as enrichment.

### 15.1 Accuracy checklist
Science check by the docs teammate (2026-12-14). It covers every hotspot, prompt, prediction, hint, explain line, key term, quiz item and answer, plus the teacher notes. Each was checked against the spec anti-goals and standard grade 3–4 textbook content (동물의 생활).

| Item | Check | Status |
|---|---|---|
| Fish breathe with gills (아가미) in water (gills hotspot, prediction, explain, q1, wrap); water goes in at the mouth and out over the gills (mouth g3-4, teacher note) | true | ✅ |
| The gills sit under the gill cover (아가미뚜껑); the label points at the cover | true; stated in the hotspot text and the teacher answer | ✅ |
| Fish nostrils are for smell, not breathing (q1 feedback, misconception correction) | true for bony fish | ✅ |
| Fish have scales (비늘) that cover and protect the body | true | ✅ |
| Fins (지느러미): 등·가슴·배·(뒷)·꼬리; they steer and balance; pectoral and pelvic fins come in pairs (g3-4 tip) | true | ✅ |
| The tail fin sweeps side to side to push the fish forward | true | ✅ |
| Body: g1-2 「길쭉하고 매끈해요」, g3-4 「몸이 유선형(앞은 둥글고 뒤로 갈수록 가늘어지는 모양)이라 물속에서 잘 나아가요」 (2 caption lines) | true (a streamlined body is blunt-rounded in front and tapers toward the tail; uses the textbook word 유선형; gloss corrected in the fix wave 2026-12-14) | ✅ |
| A bird has **2 legs** and **2 wings**; wings are not legs (legs and wings hotspots, prediction, hints, explain, q2, wrap) | true | ✅ |
| The beak (부리) is hard and has **no teeth** (beak hotspot, key term, q5 = 3–4학년 5번) | true for all living birds | ✅ |
| Feathers (깃털) cover the body, keep it warm and help it fly; the key term 「새의 몸을 덮고 있는 털」 | true; matches the 표준국어대사전 definition of 깃털 | ✅ |
| Tail feathers help steer and balance in flight; toes grip the ground or branches | true | ✅ |
| Teacher tip: from the side the far wing is hidden behind the body, so turn the model or focus the wing hotspot to count 2 wings | true for the model; it supports counting | ✅ |
| Birds breathe air with lungs (g3-4 explain, teacher note); wings are modified forelimbs (g3-4 tip) | true | ✅ |
| Butterflies, dragonflies and bats have wings but are not birds (no feathers and no beak); q3 answer 참새, 닭 | true (닭 flies only short distances but is a bird; feathers and beak) | ✅ |
| Whales, turtles and squid live in water but are not fish; whales breathe with lungs (explain, q4, real world) | true | ✅ |
| q2 feedback: 「다리가 6개인 것은 곤충이에요」 | true | ✅ |
| `realWorld`: 붕어, 잉어 and 고등어 are fish; 참새, 비둘기, 까치 and 닭 are birds | true; all three are bony fish with a gill cover, matching the model (상어 was removed in the fix wave 2026-12-14: a shark has gill slits, not a gill cover). 펭귄 was removed from the bird list so it doesn't clash with "새는 날개로 날아요" | ✅ |
| Wrap: an animal's body shape and the way it moves suit where it lives | textbook framing | ✅ |
| Models: the fish has gill covers, scales and 5 kinds of fins (the body-coloured tail stalk belongs to the body, so the fin highlight tints only fins); the bird has exactly 2 legs, 2 wings and a toothless two-part beak (`specimen-animals.ts`) | matches the text | ✅ |
| Band wording: 폐 and 「입으로 들어온 물은 아가미로 나가요」 are g3-4 only; q5 is g3-4 only (an earlier q5, 「새의 몸을 덮고 있는 것」, was removed by content; the beak item was renamed q6 → q5 in the fix wave 2026-12-14 so the ids run q1–q5) | | ✅ |
| Captions and hotspots: labels ≤ 12 chars (꼬리지느러미 = 6); descriptions and prompts ≤ 2 caption lines (content report) | | ✅ |
| Labels point on geometry; the fish has a water backdrop | `specimen.test.ts` content-hotspot test + e2e `stage6-plant-animal.spec.ts` (`data-backdrop="water"` on the fish only; screenshots in `docs/qa/stage6-plant-animal-screenshots/`) | ✅ |
| The models don't read as a brand or character and aren't scary for g1-2 | teacher reviewer | ⏳ |
| Curriculum code text | NCIC original | ⏳ teacher reviewer |
