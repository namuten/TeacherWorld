# Plant + Animal labs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Open 식물 실험실 and 동물 실험실 with one draft observation lesson each (`plant/bean-life-01`, `animal/fish-bird-01`), backed by new procedural specimens (bean × 6 stages, fish, bird) and a water backdrop for the fish.

**Architecture:** Extend the existing specimen pipeline (`parseSpecimenSrc` → `SpecimenSpec` → `buildSpecimen` → `SpecimenWorkspace`) with three new kinds; content is plain lesson JSON using `observe` steps with `model` subjects and hotspots, exactly like `insect/insect-body-01`. No contract changes.

**Tech Stack:** TypeScript 6 strict, three.js / R3F, Vitest, Playwright, zod-validated JSON content.

**Spec:** `docs/superpowers/specs/2026-12-14-plant-animal-labs-design.md` (read it first; anchor tables and anti-goals live there).

## Global Constraints
- Branch `feature/stage-6-plant-animal-labs`. Agents never `git commit`/`git push`; each task ends by proposing a commit message (`feat(scene): …`, `feat(content): …`, `docs(…): …`).
- Done means `pnpm verify` (typecheck, lint, test, build) passes. Code/docs English; student-facing text Korean, in `content/` only.
- Edit only files your role owns (`docs/agent-responsibilities.md`); cross-layer imports only via each layer's `index.ts`.
- No change to `src/contracts/`. No change to insect/spider geometry or the Making lab.
- Geometry conventions: animals long axis X, head +X, up +Y, right side +Z; bean plant grows along +Y with the **soil surface at model y = 0**, roots below. Every anchor is an Object3D named `<name>`; label points must lie on geometry.
- Both labs and lessons `status: "draft"`. Curriculum codes written as 「미확인 — NCIC 원문 확인 필요」.
- Science (anti-goals): root emerges first; 강낭콩 떡잎 above ground; first true leaves = simple pair, later leaves 3-leaflet, both 「본잎」; pods where flowers were, seeds inside; fish: gills / scales / fins; bird: 2 legs, toothless beak, feathers, 2 wings.

## Review Focus
1. A lesson hotspot whose anchor the chosen bean stage lacks (e.g. `node:stem` on `germinating`) → must fail `pnpm test` (existing "content hotspots resolve" test in `specimen.test.ts`), not show a silent missing label. Covered as long as Task 5/6 hotspots use the spec's tables.
2. The water backdrop leaking into other specimens (insect/bird keep the floor) → Task 4 test asserts `specimenBackdrop` is `'floor'` for every other kind.
3. High-contrast mode on the water backdrop: labels/hotspot rail must stay readable → Task 4 uses a contrast-specific water colour; Task 7 e2e screenshots high-contrast on `observe-fish`.
4. 150% font + presentation layout with a tall plant (`flowering`) → framing test at the 150% layout (Task 2 adds bean srcs to the framing list).
5. Unknown bean stage in content (`stage=flower` typo) → `parseSpecimenSrc` returns `unknown` with a clear reason (Task 1 test), surfaced as `loadError`.

---

### Task 1: Specimen kinds, anchors and backdrop (pure)

**Files:**
- Modify: `src/scene/specimen/specimen-src.ts`
- Test: `src/scene/specimen/specimen.test.ts` (extend `parseSpecimenSrc` describe; add `specimenBackdrop` describe)

**Interfaces — Produces:**
- `export type BeanStage = 'seed' | 'germinating' | 'sprout' | 'seedling' | 'flowering' | 'fruiting'`; `export const BEAN_STAGES: readonly BeanStage[]` (that order).
- `SpecimenSpec` gains `{ kind: 'bean'; stage: BeanStage; color: string | null; scale: number }`, `{ kind: 'fish'; color; scale }`, `{ kind: 'bird'; color; scale }`.
- `specimenAnchors(spec)` returns, per the spec table:
  - bean seed `seed, seed-coat, hilum`; germinating `seed-coat, root, soil`; sprout `seed-coat, root, cotyledons, stem, soil`; seedling `root, stem, cotyledons, leaves, soil`; flowering `root, stem, leaves, flowers, soil`; fruiting `root, stem, leaves, pods, seeds, soil`
  - fish `head, eyes, mouth, gills, body, scales, fins, fin-dorsal, fin-pectoral, fin-pelvic, fin-anal, fin-tail`
  - bird `head, eyes, beak, body, feathers, wings, wing-l, wing-r, tail, legs, leg-l, leg-r, feet`
  (all prefixed `node:`).
- `export type SpecimenBackdrop = 'floor' | 'water'`; `export function specimenBackdrop(spec: SpecimenSpec): SpecimenBackdrop` — `'water'` only for `fish`.
- Re-export the new names from `src/scene/specimen/` the same way `InsectVariant` is exported (check `src/scene/index.ts`).

- [ ] **Step 1: Write failing tests**
```ts
expect(parseSpecimenSrc('procedural:bean')).toEqual({ kind: 'bean', stage: 'seed', color: null, scale: 1 });
expect(parseSpecimenSrc('procedural:bean?stage=flowering')).toMatchObject({ kind: 'bean', stage: 'flowering' });
expect(parseSpecimenSrc('procedural:bean?stage=flower')).toEqual({ kind: 'unknown', src: 'procedural:bean?stage=flower', reason: 'unknown bean stage "flower"' });
expect(parseSpecimenSrc('procedural:fish')).toEqual({ kind: 'fish', color: null, scale: 1 });
expect(parseSpecimenSrc('procedural:bird?scale=2')).toMatchObject({ kind: 'bird', scale: 2 });
expect(specimenAnchors(parseSpecimenSrc('procedural:bean?stage=germinating'))).toEqual(['node:seed-coat', 'node:root', 'node:soil']);
expect(specimenBackdrop(parseSpecimenSrc('procedural:fish'))).toBe('water');
for (const src of ['procedural:insect', 'procedural:spider', 'procedural:bird', 'procedural:bean?stage=sprout', 'x.glb', 'procedural:snail'])
  expect(specimenBackdrop(parseSpecimenSrc(src))).toBe('floor');
```
- [ ] **Step 2:** `pnpm vitest run src/scene/specimen/specimen.test.ts` → FAIL (unknown kinds).
- [ ] **Step 3:** Implement in `specimen-src.ts` (same color/scale parsing as insect; default stage `seed`).
- [ ] **Step 4:** Same command → the new parse tests PASS (`buildSpecimen` returns null for new kinds until Tasks 2–3; the content-hotspot test still passes because no content uses them yet).
- [ ] **Step 5:** Propose commit `feat(scene): add bean, fish and bird specimen kinds`.

### Task 2: Procedural bean plant (6 stages)

**Files:**
- Create: `src/scene/specimen/specimen-bean.ts` (keeps `specimen-geometry.ts` from growing; reuse its helpers by exporting `material`, `ellipsoid`, `segment`, `group` from `specimen-geometry.ts` or moving them to `specimen-shapes.ts`)
- Modify: `src/scene/specimen/specimen-geometry.ts` (`buildSpecimen` dispatches `bean`)
- Test: `src/scene/specimen/specimen-bean.test.ts`; `specimen-framing.test.ts` (add the 6 bean srcs to both src lists)

**Interfaces:** Consumes Task 1 `BeanStage`. Produces `export function bean(spec: Extract<SpecimenSpec, { kind: 'bean' }>): Group`.

Model notes: `soil` = translucent brown block (opacity ≈ 0.35, `depthWrite: false`) whose top face is y = 0, sized to contain the roots; `seed` stage has no soil (just the enlarged kidney-shaped seed with a pale `hilum` on the concave side). `germinating`: seed just below y = 0, coat split, root curving down, nothing above y = 0. `sprout`: hooked stem lifting two thick `cotyledons` just above soil, empty `seed-coat` beside. `seedling`: straight stem, cotyledons lower, one opposite pair of simple heart-shaped true leaves. `flowering`: taller stem, 3-leaflet leaves, small white/pink `flowers` in leaf axils. `fruiting`: hanging `pods` (some flowers optional), one pod open showing 3–5 `seeds`.

- [ ] **Step 1: Write failing tests** (one `describe` per assertion group, each over `BEAN_STAGES` where relevant):
  - every stage: `missingAnchors(g, specimenAnchors(spec))` → `[]`.
  - `germinating`: no anchor object for `node:stem` / `node:cotyledons`; `anchorBounds(g, ['node:root']).max.y <= 0.01` (root entirely below soil surface).
  - `sprout`, `seedling`: `anchorBounds(g, ['node:cotyledons']).min.y > 0` (epigeal).
  - stages with `soil`: `anchorBounds(g, ['node:root']).min.y < 0` and `anchorBounds(g, ['node:soil']).max.y` ≈ 0 (±0.01).
  - `seedling`: `node:leaves` has exactly 2 leaf meshes (tag leaves with `userData.leaflets = 1`); `flowering`/`fruiting`: every leaf has `userData.leaflets === 3`.
  - `fruiting`: `node:seeds` has 3–5 children, each within the bounds of `node:pods`.
  - heights grow: `anchorBounds(g).max.y` strictly increases sprout → seedling → flowering.
- [ ] **Step 2:** `pnpm vitest run src/scene/specimen/specimen-bean.test.ts` → FAIL.
- [ ] **Step 3:** Implement `bean()` and the dispatch; set `LABEL_PART`/`LABEL_CANDIDATES` so `leaves`, `flowers`, `pods`, `seeds` label a real mesh.
- [ ] **Step 4:** `pnpm vitest run src/scene/specimen` → PASS, including framing (50–72%, 150% layout) and label-on-geometry for the bean srcs.
- [ ] **Step 5:** Propose commit `feat(scene): add procedural bean plant life-cycle stages`.

### Task 3: Procedural fish and bird

**Files:**
- Create: `src/scene/specimen/specimen-animals.ts`
- Modify: `src/scene/specimen/specimen-geometry.ts` (dispatch `fish`, `bird`)
- Test: `src/scene/specimen/specimen-animals.test.ts`; `specimen-framing.test.ts` (add `procedural:fish`, `procedural:bird`)

**Interfaces:** Produces `export function fish(spec): Group`, `export function bird(spec): Group` (spec narrowed like `bean`).

Model notes: fish — carp-like spindle body, `scales` = overlapping flattened discs or a pattern mesh on the body flank, `gills` = curved gill-cover plate behind the eye, `fins` group containing the five named fins (pectoral/pelvic as pairs inside one group each). Bird — small songbird, standing, wings half-open, `feathers` = layered plates on body/wing surface, `legs` group with `leg-l`/`leg-r`, `feet` group with 3 front toes + 1 back toe per foot. Both use the insect orientation (head +X).

- [ ] **Step 1: Write failing tests:**
  - both: `missingAnchors(g, specimenAnchors(spec))` → `[]`; `anchorCentre(head).x > anchorCentre(body).x`.
  - fish: `anchorCentre('node:mouth').x` is the max x of all anchors; `gills` centre x between `eyes` x and `body` centre x; `node:fins` contains exactly the five `fin-*` nodes; `fin-tail` centre x is the min.
  - bird: `node:legs` has exactly 2 leg children; `node:wings` has exactly 2; `node:feet` min y ≈ 0 and is the lowest anchor; `beak` centre x is the max; `node:beak` has no descendant named `teeth`.
- [ ] **Step 2:** `pnpm vitest run src/scene/specimen/specimen-animals.test.ts` → FAIL.
- [ ] **Step 3:** Implement and dispatch.
- [ ] **Step 4:** `pnpm vitest run src/scene/specimen` → PASS (incl. framing + label-on-geometry for fish and bird).
- [ ] **Step 5:** Propose commit `feat(scene): add procedural fish and bird specimens`.

### Task 4: Water backdrop for the fish

**Files:**
- Modify: `src/scene/WorkspaceScene.tsx` (new optional props), `src/scene/specimen/SpecimenWorkspace.tsx`, `src/styles/*.css` token if the viewport colour comes from CSS (keep the JS constant and CSS in sync as today)
- Test: `src/scene/WorkspaceScene.test.tsx` (create if absent, or the nearest existing scene test)

**Interfaces:**
- Consumes Task 1 `specimenBackdrop`.
- `WorkspaceSceneProps` gains `readonly backdrop?: 'floor' | 'water'` (default `'floor'`). `'water'`: no `work-plane`, no grid, no `shadow-catcher`; background colour `WATER_BG` (normal) / `WATER_BG_HC` (high contrast); lights unchanged.
- `SpecimenWorkspace` passes `backdrop={specimenBackdrop(spec)}` and sets `data-backdrop` on its root div (for e2e).
- With `'water'`, the specimen is centred vertically instead of resting on y = 0 (fish floats): holder y = `-(b.min.y + b.max.y) / 2 + <half height>` so framing tests still hold — builder picks the exact offset, but the fish must not touch where the floor was.

- [ ] **Step 1: Write failing test:** render `<WorkspaceScene backdrop="water" />` inside R3F test renderer (follow `Assembly.test.tsx`/`SimVisuals.test.tsx` setup) → scene has no object named `work-plane` or `shadow-catcher`; default render still has `work-plane`.
- [ ] **Step 2:** `pnpm vitest run src/scene/WorkspaceScene.test.tsx` → FAIL.
- [ ] **Step 3:** Implement. Pick `WATER_BG` light blue and `WATER_BG_HC` so label text on overlays keeps ≥ 4.5:1 (check against `docs/ui-design-guide.md` overlay colours).
- [ ] **Step 4:** `pnpm vitest run src/scene` → PASS.
- [ ] **Step 5:** Propose commit `feat(scene): water backdrop for fish specimens`.

### Task 5: Plant lab + `plant/bean-life-01` content

**Files:**
- Create: `content/labs/plant/lab.json`, `content/labs/plant/bean-life-01.json`
- Modify: `content/concepts.json` (add `plant-life-cycle`, labIds `["plant"]`, bands `["g1-2","g3-4"]`, name `{ "g1-2": "식물이 자라는 과정", "all": "식물의 한살이" }`), `src/app/app.test.tsx` (plant card now enabled in dev/test)
- Test: existing content-loader + `specimen.test.ts` content-hotspot walk; `src/app/app.test.tsx`

**Interfaces:** Consumes Task 1 anchor table (the content can be written before Tasks 2–3 land; the hotspot test turns green once `buildSpecimen` handles bean).

Content (model on `content/labs/insect/insect-body-01.json`; wording per `docs/content-authoring-guide.ko.md`):
- lab.json: id `plant`, title 「식물 실험실」, capabilities `["specimenObserve"]`, lessonOrder `["plant/bean-life-01"]`, status `draft`.
- lesson: title 「강낭콩이 자라요」, bands `g1-2`, `g3-4`; key questions and misconceptions exactly as in the spec; curriculum links g3-4 과학 생명 core + g1-2 슬기로운 생활 enrichment (unverified codes); safety: none for screen + optional real-bean note.
- steps & minutes: `intro` 3 · `observe-seed` 4 · `observe-germinating` 4 · `observe-sprout` 5 · `observe-seedling` 5 · `observe-flowering` 5 · `observe-fruiting` 5 · `explain` 4 · `quiz` 3 · `wrap` 2 (= 40). 60-min `sessionPlans` with overrides of your choice summing to 60.
- `observe-seed` prediction: 「씨에서 무엇이 먼저 나올까요?」 뿌리 / 잎 / 꽃; `observe-flowering` prediction: 「꽃이 진 자리에는 무엇이 생길까요?」. Wrap prompt closes the cycle (꼬투리 속 씨를 다시 심으면?).
- Hotspot labels: 씨껍질, 배꼽, 뿌리, 떡잎, 줄기, 본잎, 꽃, 꼬투리, 씨, 흙.

- [ ] **Step 1:** Update `app.test.tsx` expectation: 식물 실험실 is a link to `/labs/plant`; run `pnpm vitest run src/app/app.test.tsx` → FAIL.
- [ ] **Step 2:** Write the JSON + concept.
- [ ] **Step 3:** `pnpm test` → PASS (content validation, hotspot anchors, app smoke). If Task 2 is not merged yet, only the hotspot test fails — report and wait.
- [ ] **Step 4:** Propose commit `feat(content): add plant lab with bean life-cycle draft lesson`.

### Task 6: Animal lab + `animal/fish-bird-01` content

**Files:**
- Create: `content/labs/animal/lab.json`, `content/labs/animal/fish-bird-01.json`
- Modify: `content/concepts.json` (add `animal-habitat-features`, labIds `["animal"]`, bands `["g1-2","g3-4"]`, name `{ "g1-2": "사는 곳과 생김새", "all": "사는 곳에 따른 동물의 생김새" }`; add `"animal"` to `animal-classification.labIds`), `src/app/app.test.tsx` (animal card enabled; after this no lab is "곧 만나요" — replace the loop)

Content:
- lab.json: id `animal`, title 「동물 실험실」, as Task 5.
- lesson: title 「물고기와 새, 어떻게 다를까?」, bands `g1-2`, `g3-4`; steps `intro` 4 · `observe-fish` 10 · `observe-bird` 10 · `explain` 8 · `quiz` 5 · `wrap` 3 (= 40); explain compares 사는 곳 · 움직이는 방법 · 몸을 덮은 것 · 숨 쉬는 곳.
- Fish hotspots: 머리, 눈, 입, 아가미 (description 「이 덮개 안쪽에 아가미가 있어요. 물속에서 숨을 쉬어요.」), 비늘, 지느러미 (g3-4 may split to 등·가슴·배·뒷·꼬리지느러미). Bird hotspots: 머리, 눈, 부리, 깃털, 날개, 꼬리, 다리, 발.
- Misconceptions as in the spec (ids `mc-fish-breathe-air`, `mc-wings-means-bird`, `mc-bird-four-legs`, `mc-water-animals-are-fish`), each addressed in explain or quiz feedback.

- [ ] **Step 1:** Update `app.test.tsx`; `pnpm vitest run src/app/app.test.tsx` → FAIL.
- [ ] **Step 2:** Write the JSON + concepts.
- [ ] **Step 3:** `pnpm test` → PASS.
- [ ] **Step 4:** Propose commit `feat(content): add animal lab with fish-bird draft lesson`.

### Task 7: Docs, records and e2e

**Files:**
- Create: `docs/lesson-designs/bean-life-01.md`, `docs/lesson-designs/fish-bird-01.md` (Appendix A template, filled from the JSON, like `insect-body-01.md`)
- Modify: `docs/lesson-designs/README.md`, `src/features/shared/help-links.ts` (add both slugs under a `// drafts (plant / animal labs)` comment), `docs/making-lab-curriculum.md` (hotspot contract + accuracy checklist section per lesson, status-table rows, like §12 for insect), `docs/content-authoring-guide.ko.md` §「3D 표본」 table (rename heading to cover all specimen labs; add 강낭콩 6단계 / 물고기 / 새 rows with labelable parts)
- Create: `tests/e2e/stage6-plant-animal.spec.ts` (pattern: `stage5-insect.spec.ts`)

- [ ] **Step 1:** Write the e2e: for each lesson, open `./#/labs/<lab>/lessons/<slug>`, step through every observe step, assert `[data-testid="specimen-workspace"]` has the expected `data-specimen` (`bean`/`fish`/`bird`), no `anchorsMissing` console error, `V` reveals each hotspot; on `observe-fish` assert `data-backdrop="water"`; screenshots (normal + high contrast + 150%) to `docs/qa/stage6-plant-animal-screenshots/`.
- [ ] **Step 2:** `pnpm test:e2e tests/e2e/stage6-plant-animal.spec.ts` → PASS (stop any `vite preview` on 4173 first). Then `git checkout -- docs/qa/` for screenshots rewritten by *other* specs only.
- [ ] **Step 3:** Write the docs; `pnpm test` (help-links test checks slugs vs docs).
- [ ] **Step 4:** Science check: go through every hotspot, prompt, prediction, explain line and quiz answer in both lessons against the spec's anti-goals; record ✅/❌ in the accuracy checklists. Any ❌ goes back to the content owner.
- [ ] **Step 5:** `pnpm verify` → PASS. Propose commit `docs(labs): plant and animal lesson designs, records and e2e`.
