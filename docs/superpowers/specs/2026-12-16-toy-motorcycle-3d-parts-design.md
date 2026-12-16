# Toy motorcycle 3D mechanical parts — design

Date: 2026-12-16 · Branch: `feature/stage-6-motor-bike-lesson` · Status: builder-checked, awaiting owner approval · Size: project

## Intent
The owner is building a new Making lesson, a motor-driven MDF toy motorcycle (analysis and content spec:
`docs/making/toy-motorcycle/`). The owner decided: 3D only for the **mechanical** parts (MDF body, MDF
wheels, axles, axle stoppers); electrical parts (battery holder, switch, motor, wires, motor pulley) are
never 3D and there is no circuit simulation. The owner has **no physical kit**. This step builds only the
3D parts, so the owner can see and assemble a convincing 3D motorcycle before any lesson steps are written.
The lesson JSON comes later.

## Goals
1. A new procedural primitive that extrudes a 2D outline (with round holes) into a flat plate, so a
   motorcycle-shaped side plate can be a real kit part with exact ports.
2. New Making catalog parts for the motorcycle: side plate, tabbed cross piece(s), MDF wheel; reuse
   existing `axle-*` and `bushing` parts where they fit.
3. The parts assemble in the engine: axle through both side plates and a wheel between them (front and
   rear), cross pieces joining the two side plates; stoppers on the axle ends.
4. The owner can open the assembled motorcycle in the dev workspace and also assemble it by hand there;
   a Playwright screenshot shows it.

## Non-goals
- No lesson JSON, steps, media, webtoon, or production-visible change (new parts appear only where a
  lesson's kit lists them; the dev route is not in production builds).
- No electrical parts, no circuit or motor simulation, no `vehicle` sim for this model (content-spec D5).
- No per-disc wheel modelling: one MDF wheel = one part (discs and rings are layered on the real kit).
- No crown hub (not on the sheet; Q6/Q11 open).

## Anti-goals
- **Do not trace the kit maker's outline.** The side profile is our own simplified motorcycle silhouette,
  using only the measured proportions (side plate length ≈ 3.7 × wheel diameter, oval cut-out near the
  rear wheel); the hi-res capture of a third-party video stays local and is never committed.
- Do not break existing parts, lessons, snapping or tests; existing 21 parts and 7 published lessons render
  and validate exactly as before (7 published lessons in 4 labs).
- No GLB or asset pipeline (ADR-08: Making parts are procedural).

## Constraints
- `src/contracts/**` is Leader-owned: the geometry change is recorded as **CR-8** in
  `docs/change-requests.md` (format there) and in `docs/simulation-contract.md` §3.
- Engine stays UI-independent; cross-layer imports through `index.ts` (CLAUDE.md rules 2, 5).
- Port types are catalog data (open set): new ones are declared in `making-parts.json` `portTypes` and
  `compatibility`, no contract change.
- Units: 1 U = hole spacing; existing `wheel-m` has radius 2.5 U, axles `axle-8`/`axle-10` are 8/10 U.
- `pnpm verify` green; `pnpm validate:content` passes; bundle size check passes.

## Approaches (owner picked A)
- **A. New outline-plate primitive (chosen).** Extrude a 2D polygon with holes; keeps ADR-08, reusable by
  later lessons; needs a contract change (CR-8).
- B. Rectangular plates only: no engine change, but it does not read as a motorcycle for children.
- C. GLB body: free shape, but no asset pipeline, ports hand-aligned, against ADR-08.

## Design
### Contract (CR-8)
`GeometryRef` procedural variant gains optional shape data, used only by the new primitive:
```ts
ProceduralPrimitive: add 'profile'
procedural: { kind, primitive, params: Record<string, number>,
              outline?: [number, number][]          // ≥ 3 points, plate's local X/Y, U
              holes?: { x: number; y: number; r: number }[] }
```
`params.thickness` = extrusion along local Z, centred on z = 0 so the plate is symmetric through its
thickness. `GeometryRef` is a `z.object` that strips unknown keys (`src/contracts/assembly/catalog.ts:16-19`),
so `outline`/`holes` must be added to the schema itself or they silently disappear. Validation: `primitive === 'profile'` requires `outline`
(≥ 3 points, non-self-intersecting is the author's job); other primitives must not carry `outline`/`holes`.
Breaking: no (optional fields). Consumers: `src/scene/geometry.ts` (build + cache key must include
outline/holes), content validation, docs.

**Ownership (answered):** the owner's approval of this design accepts CR-8. The main session acts as
Leader: it writes CR-8 in `docs/change-requests.md`, `docs/simulation-contract.md` §3 and
`src/contracts/assembly/catalog.ts`; the implementer may then edit `src/scene/**`, `src/engine/**` (tests,
fixtures) and `content/catalogs/**` as the plan says.

### Scene
`geometry.ts` builds `profile` with three `Shape` + `ExtrudeGeometry` (holes as `Path` circles), shaded like
other parts. The geometry cache key includes the outline and holes.

### Catalog parts (in `content/catalogs/making-parts.json`, plus Korean names in `making-parts.ko.json`)
| id (proposed) | primitive | role | ports |
|---|---|---|---|
| `mdf-side` | `profile` | motorcycle side plate; used twice **in the same orientation, offset along Z** (a flat plate centred on its thickness is its own mirror image: no flip, no left/right variants) | 2 axle holes (front, rear) as `pin-hole` female `through` (axle turns freely: existing axle→pin-hole revolute), N `slot` female ports for cross pieces |
| `mdf-cross` (1–2 sizes) | `plate` | tabbed piece joining the two side plates | 2 `tab` male ports (one per end) |
| `mdf-wheel` | `wheel` | MDF wheel (wood colour) | `hub` `axle-hole` female `through`, rigid on the axle like `wheel-m` |
| reuse `axle-8`/`axle-10` or add one length | `axle` | front and rear axle through side–wheel–side | existing |
| reuse `bushing`, adding `colorOptions: ["gray", "orange"]` (additive; default stays gray) | `bush` | axle stopper (축 고정 부품) | existing |

New catalog data: `portTypes` += `tab`, `slot`; `compatibility` += `{ male: 'tab', female: 'slot', joint: 'rigid' }`.
New colour token for MDF wood if the palette lacks one (check the scene palette; add a token, not a hex).
Categories: `plate` for side/cross, `wheel` for the wheel. Bump `catalogVersion` (minor).

### Dimensions (our call, proportions from `docs/making/toy-motorcycle/materials.md` §5)
MDF wheel diameter ≈ 4 U (radius 2), side plate length ≈ 15 U, wheel centres ~11 U apart near the plate's
bottom edge, plate thickness 0.25–0.3 U, gap between side plates = wheel width + small clearance, axle
length = gap + 2 × plate thickness + stopper room. Real sizes are unknown (확인 필요); these are scene sizes.

### Closing loops (our call)
The engine closes a connection inside one cluster only if the ports are already aligned
(`src/engine/assembly/reducer.ts` ~150–229, `invalid-pose: ports are not aligned`). Side A → axle → side B and
side A → cross piece → side B are such loops, so dimensions are **computed, not tuned**: slot/tab and hole
positions on the grid, plate gap = cross-piece length between tabs, axle length and wheel offset multiples of
the axle's `axialSteps` 0.5 U. The fixture is produced by replaying engine `connect` commands in a test (poses
derived by the engine), then saved; the test fails if any connect returns an error.

### Seeing it
- A fixture `SavedAssembly` of the finished motorcycle (2 side plates, cross pieces, 2 wheels, 2 axles,
  4 stoppers), validated against the catalog in a unit test.
- Dev route `#/dev/workspace?assembly=toy-motorcycle` loads that fixture into the demo workspace
  (dev and `dist-e2e` builds only, like the existing route); without the param it behaves as today.
- Playwright: open that URL, wait for the canvas, save a screenshot under `docs/qa/` (owner reviews it).

## Tests
- Contract: schema accepts a `profile` part with outline/holes; rejects `profile` without outline and
  `outline` on other primitives.
- Scene: `profile` geometry has the expected bounding box, includes holes (vertex count differs from no-hole
  version), and cache keys differ for different outlines.
- Engine: in Node, connect axle → side plate A hole → wheel hub → side plate B hole (revolute/rigid as
  designed) and tab → slot for each cross piece; `checkCollision` (`src/engine/create-engine.ts` ~174) reports nothing for any instance of the finished assembly (box colliders for the side plate are fine: the wheel sits in the Z gap between the plates); the fixture
  replays without errors.
- Catalog: `pnpm validate:content` passes; existing lessons unchanged.
- E2E: dev assembly screenshot; the 3-browser suite still passes.

## Left to the builder
- Exact outline points (our own simple silhouette), slot/tab positions and counts, cross-piece sizes.
- Whether to add a new axle length or reuse `axle-10`.
- Fixture file location and how `WorkspaceDemo` receives it (prop vs loader).
- Collider shapes for the profile (box approximation is acceptable).
