# Toy Motorcycle 3D Parts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an outline-extruded `profile` primitive and the MDF toy-motorcycle mechanical parts so a full 3D motorcycle assembles in the engine and shows in the dev workspace.

**Architecture:** CR-8 extends the procedural `GeometryRef` with `outline`/`holes`; `src/scene/geometry.ts` extrudes them. New catalog parts (side plate, cross piece, MDF wheel, short axle) use new `tab`/`slot` port types. A command-list fixture builds the motorcycle in Node tests and in `#/dev/workspace?assembly=toy-motorcycle`.

**Tech Stack:** TypeScript 6 strict, zod, three.js (`Shape`, `ExtrudeGeometry`), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-toy-motorcycle-3d-parts-design.md`

## Global Constraints
- ADR-08: Making parts are procedural; no GLB.
- Side-plate outline is our own simple silhouette; never traced from `lesson-sources/` images; nothing from `lesson-sources/` is committed.
- Existing 21 parts, port types, compatibility rows and 7 published lessons render and validate unchanged; `pnpm validate:content` passes.
- New port types are catalog data: `portTypes` += `tab`, `slot`; `compatibility` += `{ male: 'tab', female: 'slot', joint: 'rigid' }`.
- `catalogVersion` → `0.4.0`.
- Cross-layer imports only via `index.ts`; engine stays free of React/DOM/three.
- Agents do not `git commit`; each commit step = propose the message.
- Done = `pnpm verify` green.

## Frame and dimensions (computed so loops close)
Plate local frame: outline in X/Y, thickness `t = 0.5` along Z centred on z = 0. Rear axle hole at (0, 0), front at (11, 0), hole radius 0.3. Port pattern copies beam holes: female `through`, position `[x, y, 0.25]`, axis `[0,0,-1]`, depth 0.5. MDF wheel: radius 2, width 1, hub port like `wheel-m` (`[0,0,0.5]`, axis −Z, depth 1). Plate centre gap: plate A at z = 0, plate B at z = −2.5 (0.75 clearance each side of the wheel). `axle-4`: length 4 (0.5 stopper + 0.5 + 2 + 0.5 + 0.5 stopper), shaft port like `axle-8` with depth/capacity 4. Cross piece: body 2 × 0.5 × 1 (spans the 2 U face gap) with `tab` male ports at both ends (`depth 0.5`, axis ±Z) entering `slot` female `through` ports on the plates at y ≥ 3 (above the wheels). Exact outline, slot count/positions are the implementer's, inside this frame.

## Review Focus
1. **Existing catalog consumers after the schema change** (lessons, tray, specimen catalogs) → load exactly as before; `outline` on a non-profile primitive is rejected, not silently dropped. Test in Task 1.
2. **Profile with holes outside the outline or degenerate outline** (< 3 points) → schema error with a path, never a three.js crash. Test in Task 1 (schema) and Task 2 (builder guards).
3. **Cache collision**: two profile parts with same params but different outlines → different geometries. Test in Task 2.
4. **Loop closure drift**: closing connect for side B / second tab fails on float error → dimensions on 0.5 grid, replay test asserts every connect ok. Test in Task 3.
5. **Dev route without/unknown `assembly` param** → today's demo unchanged; unknown id ignored. Test in Task 4.

---

### Task 1: CR-8 contract — `profile` primitive with outline and holes

**Files:**
- Modify: `src/contracts/assembly/catalog.ts`, `docs/change-requests.md` (append CR-8), `docs/simulation-contract.md` §3 (`ProceduralPrimitive`, `GeometryRef`)
- Test: `src/contracts/contracts.test.ts`

**Interfaces:**
- Produces: `ProceduralPrimitive` includes `'profile'`; procedural `GeometryRef` = `{ kind: 'procedural'; primitive; params: Record<string, number>; outline?: [number, number][]; holes?: { x: number; y: number; r: number }[] }`.

- [ ] **Step 1: Failing tests** in `contracts.test.ts` (`PartDefinition.safeParse` on a minimal part):
  - `profile` with `outline` of 3 points and `holes: [{x:0,y:0,r:0.3}]` → success, and parsed value still has `outline` and `holes`.
  - `profile` without `outline` → failure with issue path containing `geometry`.
  - `profile` with 2-point outline → failure.
  - `plate` with `outline` → failure.
  - hole with `r <= 0` → failure.
- [ ] **Step 2:** `pnpm vitest run src/contracts` → FAIL.
- [ ] **Step 3:** Implement in `catalog.ts`: tuple `z.tuple([z.number(), z.number()])`, `outline: z.array(...).min(3).optional()`, `holes: z.array(z.object({ x, y, r: positive })).optional()`, plus a refine on the procedural variant: `profile` ⇔ `outline` present; `holes` only with `profile`. Append CR-8 line to `docs/change-requests.md` (decision: accepted 2026-12-16, owner approved design; breaking: n) and update `simulation-contract.md` §3 types.
- [ ] **Step 4:** `pnpm vitest run src/contracts && pnpm typecheck && pnpm validate:content` → PASS, 0 errors.
- [ ] **Step 5:** Propose commit: `feat(contracts): add profile primitive with outline and holes (CR-8)`

### Task 2: Scene geometry — extruded profile, flat MDF wheel, wood colour

**Files:**
- Modify: `src/scene/geometry.ts`, `src/scene/palette.ts`
- Test: `src/scene/geometry.test.ts` (new, node environment)

**Interfaces:**
- Consumes: Task 1 `GeometryRef`.
- Produces: `partGeometry(def)` handles `profile`; `wheel` accepts numeric param `tyre` (default 1; `0` = flat disc, no torus); `PART_COLORS.wood` (`#d8b98a`).

- [ ] **Step 1: Failing tests** in `geometry.test.ts`:
  - profile square outline `[[0,0],[4,0],[4,2],[0,2]]`, thickness 0.5 → bounding box min/max ≈ `[0,0,-0.25]`/`[4,2,0.25]`.
  - same outline with a hole → more position vertices than without.
  - two defs, same params, different outlines → `partGeometry` returns different objects.
  - `wheel` with `tyre: 0` → bounding box z extent ≈ width and xy radius ≈ radius (no torus overshoot); default wheel unchanged (bounding box equals current `wheel-m` box).
  - `partColor('wood')` === `'#d8b98a'`.
- [ ] **Step 2:** `pnpm vitest run src/scene/geometry.test.ts` → FAIL.
- [ ] **Step 3:** Implement `profile(outline, holes, thickness)` with `Shape`/`Path.absarc` + `ExtrudeGeometry({ depth: thickness, bevelEnabled: false })`, translate z by −thickness/2, `shade(..., SHADE_BODY)`; holes outlined dark is optional. Cache key: `primitive:params:outline:holes` JSON. Guard: fewer than 3 points → fall back to the size box (schema already rejects; no throw).
- [ ] **Step 4:** Re-run → PASS; `pnpm vitest run src/scene` → PASS.
- [ ] **Step 5:** Propose commit: `feat(scene): render profile plates and flat wheels`

### Task 3: Catalog parts and the motorcycle fixture

**Files:**
- Modify: `content/catalogs/making-parts.json` (version 0.4.0, port types, compatibility, parts, `bushing.colorOptions: ["gray","orange"]`), `content/catalogs/making-parts.ko.json`, `src/engine/catalog-v3.test.ts` (version expectation)
- Create: `src/engine/demo-assemblies.ts`, export from `src/engine/index.ts`
- Test: `src/engine/toy-motorcycle.test.ts`

**Interfaces:**
- Produces: part ids `mdf-side` (category `plate`, `profile`, colour `wood`, ports `axle-rear`, `axle-front`, `slot-1`…`slot-N`), `mdf-cross` (category `plate`, `plate` primitive, `wood`, ports `tab-a`, `tab-b`), `mdf-wheel` (category `wheel`, `wheel` primitive `tyre: 0`, `wood`, port `hub`, `mechanics.wheel.radius: 2`), `axle-4` (category `axle`, port `shaft`).
  `export const DEMO_ASSEMBLIES: Readonly<Record<'toy-motorcycle', () => EngineCommand[]>>` in `demo-assemblies.ts`.
- Korean names (`names`): `mdf-side` `{ g1-2: '오토바이 옆판', all: '오토바이 옆판(MDF)' }`, `mdf-cross` `{ g1-2: '연결 조각', all: '연결 조각(MDF)' }`, `mdf-wheel` `{ g1-2: '나무 바퀴', all: 'MDF 바퀴' }`, `axle-4` `{ g1-2: '짧은 축', all: '짧은 축' }`.

- [ ] **Step 1: Failing tests** in `toy-motorcycle.test.ts` (pattern: `catalog-v3.test.ts` `build()` with `add`/`link` from `test-fixtures.ts`):
  - `PartCatalog.safeParse(MAKING).success` and version `0.4.0`; all 21 old ids still present; new ids present.
  - `DEMO_ASSEMBLIES['toy-motorcycle']()` dispatched as one transaction → `ok` (any failing connect fails the test).
  - finished assembly: 2 `mdf-side`, ≥ 2 `mdf-cross`, 2 `mdf-wheel`, 2 `axle-4`, 4 `bushing`; for every instance `checkCollision({ moving: { instanceIds: [id] }, pose })` is `false`.
  - wheel hub world positions: rear and front wheel centres 11 U apart on X, same Y, Z midway between the plates (≈ −1.25).
  - axle–side joints are revolute, axle–wheel joints rigid (assert via the connection/joint data the engine exposes, as other tests do).
- [ ] **Step 2:** `pnpm vitest run src/engine/toy-motorcycle.test.ts` → FAIL.
- [ ] **Step 3:** Add the catalog data within the "Frame and dimensions" section; write `DEMO_ASSEMBLIES` (add side A at origin, axles, wheels, side B, crosses, stoppers in an order where each loop closes on already aligned ports); update `catalog-v3.test.ts` version line only.
- [ ] **Step 4:** `pnpm vitest run src/engine && pnpm validate:content` → PASS, 0 errors (a warning-free names file).
- [ ] **Step 5:** Propose commit: `feat(catalog): add MDF motorcycle parts and demo assembly`

### Task 4: Dev route, e2e screenshot, docs

**Files:**
- Modify: `src/scene/WorkspaceDemo.tsx`, `docs/making/toy-motorcycle/content-spec.md` (G1 status), `docs/simulation-contract.md` (part list note if it enumerates parts)
- Test: `src/scene/WorkspaceDemo.test.tsx`, `tests/e2e/toy-motorcycle-3d.spec.ts` (new)

**Interfaces:**
- Consumes: `DEMO_ASSEMBLIES` (Task 3) via `@/engine`.

- [ ] **Step 1: Failing tests:**
  - `WorkspaceDemo.test.tsx`: hash `#/dev/workspace?assembly=toy-motorcycle` → the demo's part-count readout shows the fixture's instance count; `?assembly=nope` → 0 parts, no error.
  - `toy-motorcycle-3d.spec.ts` (chromium, 1366×768): open `./#/dev/workspace?assembly=toy-motorcycle`, canvas visible, no page errors, screenshot to `docs/qa/toy-motorcycle-3d.png`.
- [ ] **Step 2:** Run them → FAIL.
- [ ] **Step 3:** In `AssemblyDemo`, read `assembly` from the hash like `specimenFromHash`; if it names a `DEMO_ASSEMBLIES` key, dispatch its commands once (`source: 'script'`) and frame the camera on the assembly. Update content-spec G1 to "3D 부품 구현됨 (dev 화면)".
- [ ] **Step 4:** `pnpm vitest run src/scene && pnpm exec playwright test tests/e2e/toy-motorcycle-3d.spec.ts --project=chromium` → PASS; look at the screenshot.
- [ ] **Step 5:** `pnpm verify` → green; `git checkout -- docs/qa/` except the new screenshot.
- [ ] **Step 6:** Propose commit: `feat(scene): show toy motorcycle in dev workspace`
