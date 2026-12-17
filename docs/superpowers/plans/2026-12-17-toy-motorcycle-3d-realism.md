# Toy motorcycle 3D realism Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the toy motorcycle's in-app 3D read as the real kit — wide drum wheels, a box body, engraved side plates — by changing dimensions and shape only.

**Architecture:** One optional contract field (CR-9 `marks`) lets a `profile` plate carry decorative line art; the scene draws it and a new MDF drum style for `wheel`. Catalog data widens the wheel, lengthens the cross piece and adds `axle-5`; the demo assembly and lesson steps 12–13 move to the new offsets.

**Tech Stack:** TypeScript 6 strict, zod, three.js (`src/scene/geometry.ts`), Vitest, Playwright, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-17-toy-motorcycle-3d-realism-design.md`

## Global Constraints

- Branch `feature/stage-6-motorcycle-3d-realism`. Agents never `git commit`/`git push`: each "Commit" step = stage the files and **propose** the message to the owner.
- `src/contracts/**` changed only in Task 1 (CR-9, accepted by the owner's design approval; main session acts as Leader).
- Do not change `axle-4` or any other existing part's behaviour; `gear-spinner-01` and every other lesson validate unchanged.
- No electrical parts, no engine/motor shape in the line art, no GLB. Outline and line art are our own design, never traced from `lesson-sources/` (never commit anything from there).
- Code/docs English; student-facing text Korean in `content/`.
- Done only after `pnpm verify` passes (it runs typecheck, lint, test, validate:content, build, check:size, test:e2e).
- Commit message footer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Bad `marks` data (NaN point, 1-point polyline) must not crash the scene — it is skipped, like a bad hole. → Task 2 test `skips invalid marks`.
2. A mark point outside the plate outline is a content mistake and must fail validation, not draw in mid-air. → Task 1 test `rejects marks outside the outline`.
3. Line art must stay cheap on the `low` quality profile: `mdf-side` geometry stays under 20 000 vertices. → Task 3 test `mdf-side geometry stays under the vertex budget`.
4. Wider wheels must not touch the side plates (the video's "바퀴가 양옆에 닿지 않도록") — 0.5 U clearance each side and no collision. → Task 3 test `wheel clears both plates by 0.5 U`.
5. An old `axle-4` dragged into the motorcycle step is simply the wrong part: the lesson goal names `axle-5`, and `gear-spinner-01` still lists `axle-4`. → Task 4 test `kits: motorcycle uses axle-5, gear-spinner keeps axle-4`.

---

### Task 1: CR-9 contract — `marks` on `profile`

**Files:**
- Modify: `src/contracts/assembly/catalog.ts:45-75` (procedural `GeometryRef` object + `superRefine`)
- Modify: `docs/change-requests.md` (append CR-9 row after CR-8, same one-line format)
- Modify: `docs/simulation-contract.md` §3 (type block near line 67: add the `marks` line)
- Test: `src/contracts/contracts.test.ts` (new `describe('profile marks (CR-9)')` after the CR-8 block)

**Interfaces:**
- Produces: `GeometryRef` procedural variant field `marks?: { points: [number, number][]; closed?: boolean }[]`, typed via zod inference and exported as before.

- [ ] **Step 1: Write the failing tests** (reuse the CR-8 block's `part()` helper and a square outline `[[0,0],[4,0],[4,3],[0,3]]`)

```ts
it('accepts marks on a profile and keeps them', () => {
  const marks = [{ points: [[1, 1], [3, 1]] }, { points: [[1, 2], [2, 2.5], [3, 2]], closed: true }];
  const r = PartDefinition.safeParse(part({ ...profile, outline: SQ, marks }));
  expect(r.success).toBe(true);
  if (r.success) expect(r.data.geometry.marks).toEqual(marks);
});
it('rejects marks on non-profile primitives', () => {
  expect(PartDefinition.safeParse(part({ kind: 'procedural', primitive: 'wheel', params: { radius: 2 }, marks: [{ points: [[0, 0], [1, 0]] }] })).success).toBe(false);
});
it('rejects a mark with fewer than 2 points', () => {
  expect(PartDefinition.safeParse(part({ ...profile, outline: SQ, marks: [{ points: [[1, 1]] }] })).success).toBe(false);
});
it('rejects marks outside the outline', () => {
  expect(PartDefinition.safeParse(part({ ...profile, outline: SQ, marks: [{ points: [[1, 1], [9, 1]] }] })).success).toBe(false);
});
```

- [ ] **Step 2: Run, expect FAIL** — `pnpm vitest run src/contracts/contracts.test.ts` → the accept test fails (`marks` stripped → `undefined`).

- [ ] **Step 3: Implement** — add `marks: z.array(z.object({ points: z.array(z.tuple([z.number(), z.number()])).min(2), closed: z.boolean().optional() })).optional()` with a `/** CR-9 … */` comment; in `superRefine`: issue `'marks are only valid on profile'` when not profile; after the outline check, issue `['marks', i]` `'mark must lie inside the outline'` when any point fails `pointInPolygon`. Write the CR-9 row (contract, change, reason "toy-motorcycle side plate line art", consumers `src/scene/geometry.ts` + making catalog, breaking n, decision accepted 2026-12-17) and the §3 line.

- [ ] **Step 4: Run, expect PASS** — same command; then `pnpm typecheck`.

- [ ] **Step 5: Commit (propose)** — stage the four files; message `feat(contracts): add profile marks for plate line art (CR-9)`.

---

### Task 2: Scene — draw `marks` and the MDF drum wheel

**Files:**
- Modify: `src/scene/geometry.ts` (`profile()` ~line 167, `wheel()` ~line 124, `build()` cases `wheel`/`profile`, cache key ~line 224)
- Test: `src/scene/geometry.test.ts` (`profile geometry` and `wheel geometry` blocks)

**Interfaces:**
- Consumes: `ref.marks` from Task 1.
- Produces: `profile(outline: Outline, holes: Hole[], thickness: number, marks: Mark[]): BufferGeometry`; `wheel(radius: number, width: number, tyreOn?: boolean, drum?: boolean): BufferGeometry`; wheel param `drum` (`1` = MDF drum, read only when `tyre` is `0`).

- [ ] **Step 1: Write the failing tests**

```ts
it('marks add strokes on both faces without leaving the plate', () => {
  const plain = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE }));
  const marked = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, marks: [{ points: [[1, 1], [3, 1]] }] }));
  expect(marked.getAttribute('position').count).toBeGreaterThan(plain.getAttribute('position').count);
  const b = box(marked);
  expect(b.max.z).toBeLessThanOrEqual(0.25 + 0.03);
  expect(b.min.z).toBeGreaterThanOrEqual(-0.25 - 0.03);
});
it('cache key includes marks', () => {
  const a = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, marks: [{ points: [[1, 1], [3, 1]] }] }));
  const b = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, marks: [{ points: [[1, 2], [3, 2]] }] }));
  expect(a).not.toBe(b);
});
it('skips invalid marks', () => {
  const plain = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE }));
  const bad = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, marks: [{ points: [[NaN, 1], [3, 1]] }, { points: [[1, 1]] }] }));
  expect(bad.getAttribute('position').count).toBe(plain.getAttribute('position').count);
});
// wheel geometry block
it('drum: 1 is a layered MDF drum of full width', () => {
  const disc = partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 2, tyre: 0 } }));
  const drum = partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 2, tyre: 0, drum: 1 } }));
  const b = box(drum);
  expect(b.max.x).toBeLessThanOrEqual(2.0001);
  expect(b.max.z).toBeCloseTo(1.01, 1);
  expect(b.min.z).toBeCloseTo(-1.01, 1);
  expect(drum.getAttribute('position').count).toBeGreaterThan(disc.getAttribute('position').count);
});
```

- [ ] **Step 2: Run, expect FAIL** — `pnpm vitest run src/scene/geometry.test.ts`.

- [ ] **Step 3: Implement** — marks: each segment of each valid polyline (all points finite, ≥ 2 points; `closed` adds last→first) becomes a thin box (width 0.06 U, 0.02 U proud) laid on each face at `z = ±(thickness/2 + 0.01)`, shaded `SHADE_DARK`, merged with the plate. Drum: two face discs (0.25 U thick, full radius, `SHADE_BODY`) at the ends, a core cylinder (radius − 0.3, `SHADE_DARK`) between them, the existing hub cylinder, and 5 small dark slot boxes on each outer face (evenly around radius × 0.55). Add `marks` to the cache key alongside outline/holes.

- [ ] **Step 4: Run, expect PASS** — same command, plus `pnpm typecheck && pnpm lint`.

- [ ] **Step 5: Commit (propose)** — `feat(scene): draw plate line art and mdf drum wheels`.

---

### Task 3: Catalog 0.5.0 and demo assembly

**Files:**
- Modify: `content/catalogs/making-parts.json` (`catalogVersion`, `mdf-wheel`, `mdf-cross`, `mdf-side`, new `axle-5` after `axle-4`)
- Modify: `content/catalogs/making-parts.ko.json` (add `axle-5` name, same pattern as `axle-4`, e.g. 「축 (5)」 matching existing naming)
- Modify: `src/engine/demo-assemblies.ts`
- Test: `src/engine/toy-motorcycle.test.ts`, `src/engine/catalog-v3.test.ts:36`, `src/scene/geometry.test.ts` (vertex budget)

**Interfaces:**
- Consumes: `marks` (Task 1), `drum` param (Task 2).
- Produces (exact catalog values later tasks rely on):
  - `mdf-wheel`: params `{ radius: 2, width: 2, tyre: 0, drum: 1 }`, size `[4, 4, 2]`, cylinder collider length 2, `hub` port position `[0, 0, 1]`, depth 2; `mechanics.wheel.radius` 2.
  - `mdf-cross`: params depth 3 (`width` 1, `height` 0.5 unless the builder widens it), size `[w, h, 3]`, box collider centre `[0, 0, 1]` size depth 3, `tab-a` at `[0, 0, 2.5]`, `tab-b` at `[0, 0, -0.5]`.
  - `axle-5`: copy of `axle-4` with length 5 (size, collider centre `[0, 0, -2.5]`, length 5, shaft depth 5, capacity ≥ 8).
  - `mdf-side`: refined own outline; axle holes stay at `(0,0)` and `(11,0)`, slots stay at `(2,3)` and `(9,3.5)`; `marks`: wheel-arch ring arcs, tank/seat line, slot outlines — no engine shape.
  - Assembly layout along `axle-5` (0 = outer end): side A 0.5, wheel 1.5, side B 4, stoppers 0 and 4.5. Side B world z = −3.5.

- [ ] **Step 1: Update the tests to the new layout (they fail first)**
  - `catalog-v3.test.ts:36` and `toy-motorcycle.test.ts` → `'0.5.0'`; `NEW_PARTS` adds `'axle-5'`; describe title `catalog 0.5.0`.
  - Every `'axle-4'` in `toy-motorcycle.test.ts` → `'axle-5'`.
  - Side B pose `[0, 2, -3.5]`; tab-b z `-3.25`; sides mid `-1.75`; wheels at mid.
  - Add:

```ts
it('wheel clears both plates by 0.5 U', () => {
  const e = buildMotorcycle();
  const a = e.store.getState().assembly;
  for (const w of Object.values(a.instances).filter((i) => i.partId === 'mdf-wheel')) {
    const z = w.pose.position[2];
    expect(0 - 0.25 - (z + 1)).toBeCloseTo(0.5, 6);   // side A inner face (z −0.25) to wheel face
    expect((z - 1) - (-3.5 + 0.25)).toBeCloseTo(0.5, 6); // wheel face to side B inner face (z −3.25)
  }
});
```
  - In `src/scene/geometry.test.ts` (the engine must not import the scene), load `content/catalogs/making-parts.json` and add:

```ts
it('mdf-side geometry stays under the vertex budget', () => {
  const side = catalog.parts.find((p) => p.id === 'mdf-side')!;
  expect(side.geometry.kind === 'procedural' && side.geometry.marks?.length).toBeGreaterThan(0);
  expect(partGeometry(side).getAttribute('position').count).toBeLessThan(20_000);
});
```

- [ ] **Step 2: Run, expect FAIL** — `pnpm vitest run src/engine`.

- [ ] **Step 3: Implement** — catalog values above; `demo-assemblies.ts`: `axle-5`, offsets `0.5 / 1.5 / 4 / 0 / 4.5`, update the header comment layout line and "side B at z = −3.5".

- [ ] **Step 4: Run, expect PASS** — `pnpm vitest run src/engine src/scene && pnpm validate:content`.

- [ ] **Step 5: Commit (propose)** — `feat(making): widen motorcycle wheels and body to match the kit`.

---

### Task 4: Lesson steps 12–13 on the new parts

**Files:**
- Modify: `content/labs/making/toy-motorcycle-01.json` (`version` 0.1.0 → 0.1.1, `updatedAt` 2026-12-17, `kit.parts` `axle-4` → `axle-5`, steps `build-12-rear-wheel-body` and `build-13-front-axle`)
- Test: `src/content-loader/toy-motorcycle-lesson.test.ts` (`FINAL_PARTS` line 38 and any `axle-4`)

**Interfaces:**
- Consumes: catalog values from Task 3.

- [ ] **Step 1: Update tests** — `FINAL_PARTS` uses `'axle-5': 2`; add:

```ts
it('kits: motorcycle uses axle-5, gear-spinner keeps axle-4', () => {
  const ids = (l: { kit: { parts: { partId: string }[] } }) => l.kit.parts.map((p) => p.partId);
  expect(ids(motorcycle)).toContain('axle-5');
  expect(ids(motorcycle)).not.toContain('axle-4');
  expect(ids(gearSpinner)).toContain('axle-4');
});
```
  (load `gear-spinner-01.json` the same way the file loads the motorcycle lesson.)

- [ ] **Step 2: Run, expect FAIL** — `pnpm vitest run src/content-loader/toy-motorcycle-lesson.test.ts`.

- [ ] **Step 3: Implement** — in both steps: `partId` `axle-5`; `axialOffset` side-a 0.5, wheel 1.5, side-b **4**, stop-a 0, stop-b **4.5**. Change step text only if it states a size (it does not today — check and leave it).

- [ ] **Step 4: Run, expect PASS** — `pnpm vitest run src/content-loader && pnpm validate:content`.

- [ ] **Step 5: Commit (propose)** — `fix(making): move motorcycle axle steps to axle-5`.

---

### Task 5: Re-analysis notes, screenshots, full verify

**Files:**
- Modify: `docs/making/toy-motorcycle/video-analysis.md` §7 rows Q6, Q7, Q9 (add the 2026-12-17 findings from the spec's "Re-analysis" section, marked 추정 where uncertain; no images)
- Modify: `docs/qa/toy-motorcycle-3d.png`, `docs/qa/toy-motorcycle-3d-side.png` (regenerated)
- Test: `tests/e2e/toy-motorcycle-3d.spec.ts` (unchanged unless the part count changes — it stays 12)

- [ ] **Step 1: Update the three Q rows.**
- [ ] **Step 2: Regenerate screenshots** — `pnpm exec playwright test tests/e2e/toy-motorcycle-3d.spec.ts --project=chromium` → PASS, two PNGs rewritten. Look at both: drums visible below and between the plates, box body, line art on the plate.
- [ ] **Step 3: Full verify** — `pnpm verify` (typecheck, lint, test, validate:content, build, check:size, chromium E2E) → all green; then `pnpm test:e2e:all` (3 browsers) → PASS.
- [ ] **Step 4: Commit (propose)** — `docs(making): record drum wheels and drive in video analysis` and hand the owner the screenshots for side-by-side sign-off with local video frames.
