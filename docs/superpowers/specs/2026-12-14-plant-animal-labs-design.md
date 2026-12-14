# Plant lab + Animal lab (`plant/bean-life-01`, `animal/fish-bird-01`) — design

Date: 2026-12-14 · Branch: `feature/stage-6-plant-animal-labs` · Status: approved by owner 2026-12-14

## Intent
Open the two lab cards that already sit disabled on the lab picker — 식물 실험실 and 동물 실험실 — with one
lesson each, so the app grows beyond the Making lab. Both are **observation lessons** built like the
published `insect/insect-body-01`: rotate a 3D specimen, reveal hotspot labels one by one, predict, then
explain / quiz / wrap up. No kit, no assembly.

Owner decisions (2026-12-14):
- Plant lesson topic: **강낭콩의 한살이** (seed → root out → sprout → leaves → flower → pod; 6 stages, owner 2026-12-14).
- Fish shows in a **water backdrop** (owner 2026-12-14): see Specimens.
- Animal lesson topic: **물고기와 새 비교** (how body shape fits where it lives).
- Models: **procedural** (drawn in code, like the insect/spider specimens), not GLB files or 2D images.

## Goals
- `content/labs/plant/lab.json` + `bean-life-01.json`, `content/labs/animal/lab.json` + `fish-bird-01.json`
  that validate and run in the lesson player and presentation mode; both lab cards become enabled.
- New procedural specimens in `src/scene/specimen/`:
  - `procedural:bean?stage=seed|germinating|sprout|seedling|flowering|fruiting`
  - `procedural:fish`
  - `procedural:bird`
  each with a fixed `node:<name>` anchor list (`specimenAnchors`) covered by tests.
- Filled-in lesson design docs `docs/lesson-designs/bean-life-01.md` and `fish-bird-01.md`
  (Appendix A template), and curriculum / accuracy records updated like the insect lesson.
- `pnpm verify` green; e2e smoke for each lesson (open lesson, observe step renders, hotspots reveal).

## Non-goals
- No sky/ground backdrop for the bird; only the fish gets a backdrop.
- No animation of growth (no time-lapse); each growth stage is a separate static model in its own
  observe step.
- No cut-open seed (떡잎 inside the seed), no photosynthesis / water-transport content.
- No GLB models, no new step kinds, no contract changes (MediaRef `src` is already a free string).
- No webtoons in this change. No changes to the insect or Making labs.
- Not published by default (see Status below).

## Anti-goals (would make it a failure even if it runs)
- **Teaching something false.** In particular:
  - 강낭콩 떡잎 come **above** ground (epigeal) and later wither; the root comes out of the seed first.
  - The first true leaves of a bean are a simple pair; later leaves are 3-leaflet (세 갈래 잎). If the
    model shows trifoliate leaves, it must not label the first pair as such.
  - Pods form where flowers were; seeds inside a pod are new 강낭콩 → the cycle closes.
  - Fish breathe with gills (아가미), have scales (비늘) and fins (지느러미); a bird has 2 legs, a beak
    (부리) with no teeth, feathers (깃털) and 2 wings.
- Models that read as a specific brand/character, or look scary for grade 1–2.
- Labels that point at empty air (same QA rule as the insect lesson: label points on geometry).

## Constraints (found in the code)
- Specimen pipeline: `parseSpecimenSrc` (`specimen-src.ts`) → `SpecimenSpec` → geometry builder
  (`specimen-geometry.ts`) → `SpecimenWorkspace.tsx` (camera presets, default `side-left`, framing,
  highlights, label points). Anchors resolve by Object3D name; `LABEL_PART` / `LABEL_CANDIDATES` keep
  label points on geometry. New kinds extend `SpecimenSpec` and `specimenAnchors`.
- Geometry conventions (insect): long axis along X, head toward +X, up +Y, feet on y = 0. Fish and bird
  follow these. The bean plant stands along +Y with the soil surface at y = 0 and roots below it.
- The workspace lifts every specimen so its lowest point sits on y = 0 (`SpecimenWorkspace.tsx`
  166–176) and draws the work plane, grid and shadow there. So in the rendered scene the bottom of the
  soil block, not the soil surface, is at y = 0 — framing tests must not assume otherwise.
- Roots are underground: the soil is drawn as a **translucent block / pot cross-section** so roots stay
  visible and labelable (my call).
- Lab cards (`src/features/shared/labs.ts`) and strings (`lab.plant`, `lab.animal` + descs in
  `src/ui/strings/ko.ts`) already exist; a card enables when its lab content exists. Accent colours
  `--color-lab-plant` / `--color-lab-animal` exist.
- `LabCapability` already has `specimenObserve`; lab.json needs only that capability.
- File ownership per `docs/agent-responsibilities.md`: scene (specimens) and content/docs are separate
  owners; no shared-contract change, so no Change Request.

## Approaches (owner picked A)
- **A. Procedural models (chosen).** Reuses the insect specimen pipeline; anchors are guaranteed by code
  and tests; no licensing; small; matches the insect lab's look. Cost: stylised, not realistic.
- B. GLB models. More realistic, loader exists, but needs licensing, named nodes for every anchor, a
  matching 5-stage bean set, and heavier files on classroom tablets.
- C. 2D images (`media` observe subject). Cheapest, but no rotation and no hotspots.

## Design

### Specimens
| src | Anchors (`node:<name>`) |
|---|---|
| `bean?stage=seed` | `seed`, `seed-coat`, `hilum` |
| `bean?stage=germinating` | `seed-coat`, `root`, `soil` (seed under the soil, coat split, root only — no shoot yet) |
| `bean?stage=sprout` | `seed-coat`, `root`, `cotyledons`, `stem`, `soil` |
| `bean?stage=seedling` | `root`, `stem`, `cotyledons`, `leaves`, `soil` |
| `bean?stage=flowering` | `root`, `stem`, `leaves`, `flowers`, `soil` |
| `bean?stage=fruiting` | `stem`, `leaves`, `pods`, `seeds`, `soil` (`root` too) |
| `fish` | `head`, `eyes`, `mouth`, `gills`, `body`, `scales`, `fins`, `fin-dorsal`, `fin-pectoral`, `fin-pelvic`, `fin-anal`, `fin-tail` |
| `bird` | `head`, `eyes`, `beak`, `body`, `feathers`, `wings`, `wing-l`, `wing-r`, `tail`, `legs`, `leg-l`, `leg-r`, `feet` |

- Unknown `stage` → `{ kind: 'unknown' }` (same as unknown insect variant). Optional `color` / `scale`
  query params as for insects.
- Seed size: no per-kind `scale` default — `specimenBoxFit` already fits any specimen to 50–72% of the
  free view, so the small seed fills the frame like the other stages (builder check).
- Leaves (my call): `seedling` shows the first simple pair of true leaves; `flowering` / `fruiting` show
  3-leaflet leaves. Both are labelled 「본잎」; the g3-4 description of later leaves says 「잎이 세 장씩
  모여 있어요」.
- `gills` (my call): anchored on the gill cover; label 「아가미」, description 「이 덮개 안쪽에 아가미가
  있어요. 물속에서 숨을 쉬어요.」 (no separate 아가미뚜껑 anchor).
- `seeds` in `fruiting`: one pod is drawn open so 3–5 beans are visible (my call).
- `scales` / `feathers` label the body/wing surface (a material pattern or overlapping small shapes —
  builder's choice) and must point on geometry.
- **Water backdrop for the fish** (owner 2026-12-14): when the spec is `fish`, the workspace hides the
  work plane, grid and contact shadow and uses a water-tinted background (no fish lying on the floor).
  Implemented as a per-spec scene option (e.g. `backdrop: 'water'` derived from `SpecimenSpec`), so
  insect, spider, bean and bird scenes stay unchanged. Must keep contrast for labels and pass high-
  contrast mode. This is a scene change owned by A01/A02 per `agent-responsibilities.md`.
- Bird pose: standing on two legs, wings half-open so both wings and feet are visible from `side-left`
  (my call). Fish: generic carp-like (붕어 느낌) side profile, not a named species.

### `plant/bean-life-01` — 「강낭콩이 자라요」 (working title)
- Bands **g3-4 (core)**, **g1-2 (enrichment)** — same split as the insect lesson. 40 min default.
- Key question: g3-4 「강낭콩은 어떤 과정을 거쳐 자랄까요?」 · g1-2 「작은 강낭콩이 어떻게 변할까요?」
- Steps: intro (3) → observe 씨 (4) → observe 뿌리가 나와요 (4) → observe 싹 (5) → observe 떡잎과
  본잎 (5) → observe 꽃 (5) → observe 꼬투리 (5) → explain 한살이 (4) → quiz (3) → wrap-up (2) = 40.
- The seed step's prediction 「씨에서 무엇이 먼저 나올까요? 뿌리 / 잎 / 꽃」 is answered on screen by the
  next (germinating) step.
- Each observe step: hotspots for that stage, 2–3 prompts, one prediction (e.g. 「씨에서 무엇이 먼저
  나올까요? 뿌리 / 잎 / 꽃」, 「꽃이 진 자리에는 무엇이 생길까요?」).
- Misconceptions: 「씨에서 잎이 먼저 나온다」, 「떡잎과 본잎은 같다」, 「꽃은 보기만 좋고 하는 일이 없다」,
  「열매 속 씨는 처음 심은 씨와 다르다/못 심는다」.
- Wrap-up closes the cycle: 꼬투리 속 씨를 다시 심으면?

### `animal/fish-bird-01` — 「물고기와 새, 어떻게 다를까?」 (working title)
- Bands **g3-4 (core)**, **g1-2 (enrichment)**. 40 min default.
- Key question: g3-4 「물에 사는 동물과 하늘을 나는 동물은 생김새가 어떻게 다를까요?」 ·
  g1-2 「물고기와 새는 무엇이 다를까요?」
- Steps: intro (4) → observe 물고기 (10) → observe 새 (10) → explain 비교 (사는 곳·움직이는 방법·몸을
  덮은 것·숨쉬는 곳) (8) → quiz (5) → wrap-up (3) = 40.
- Misconceptions: 「물고기도 코(폐)로 숨 쉰다」, 「날개가 있으면 모두 새다」(곤충·박쥐),
  「새는 다리가 4개다/날개도 다리다」, 「물에 사는 동물은 모두 물고기다」.

### Status, curriculum, docs
- Both lessons and labs ship as **`status: "draft"`** (visible with `VITE_INCLUDE_DRAFTS=true`);
  publishing only when the owner asks. Public builds keep draft labs as 「곧 만나요」 (`bundled.ts`
  `publishedOnly`, `LabPickerPage.tsx`). Vitest includes drafts, so `src/app/app.test.tsx` (which
  hard-codes plant/animal cards as disabled) must be updated.
- Curriculum links: g3-4 과학 생명 (식물의 한살이 / 동물의 생활) as core, g1-2 슬기로운 생활 as
  enrichment; codes recorded as 「미확인 — NCIC 원문 확인 필요」 like the insect lesson.
- Records: lesson-design docs + README index, the curriculum/accuracy table row for each lesson,
  `help-links.ts` if lessons are listed there, concepts in `content/concepts.json` (new: e.g.
  `plant-life-cycle`, `animal-habitat-features`, with `labIds`); reusing `animal-classification` means
  adding `animal` to its `labIds`.

### Execution (owner's usual flow)
Named teammates in tmux panes split by ownership: scene (specimens + tests), content (2 lessons + lab.json),
docs (lesson designs + records). Content waits on the anchor list above (fixed in this doc, so both can
start). Science check of every hotspot/prompt against this doc before calling it done.

## Left to the builder
- Exact geometry, proportions, colours (within the anti-goals) and which shapes make scales/feathers.
- Camera framing tweaks per specimen (bean seed vs. full plant height differ a lot).
- Exact Korean wording of prompts, hints, quiz items (follows `content-authoring-guide.ko.md`).
- Whether e2e goes into `stage5-insect.spec.ts` or a new spec file.
