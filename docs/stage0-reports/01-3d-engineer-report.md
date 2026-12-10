# Stage 0 Report — A01 3D Simulation Engineer

Status: submitted for Leader review. Companion contract: `docs/simulation-contract.md` (Draft).
Verified: read `00-leader-baseline.md`, `agent-team-contract.md`, `agent-responsibilities.md`, `development-roadmap.md`. No web lookups were needed; library API claims below (Drei `CameraControls`, `Instances`, R3F `frameloop="demand"`, `@react-three/test-renderer`) are from prior knowledge and **must be re-checked against R3F 9.8 / Drei 10.7 at Stage 2 start**.

---

## 1. Layering

```
content/catalogs/*.json ──zod (contracts)──► PartCatalog
                                               │
src/engine  (pure TS, Node)                    ▼
  math/        tuple vec3/quat, 24-orientation table, OBB
  catalog/     index PartCatalog, port compatibility lookup
  assembly/    reducer(state, cmd) → state, rigid clusters, derived meshes/rotation groups
  snap/        spatial hash of world ports, querySnap, collision
  history/     snapshot stack, transactions
  validate/    StepGoal matcher (binding search)
  sim/         kinematic solver implementing Simulation
  store.ts     zustand/vanilla createStore<EngineSnapshot>
  index.ts     createAssemblyEngine, createKinematicSimulation, types
        ▲ dispatch(cmd) / querySnap()          │ store subscribe (selectors), events
        │                                      ▼
src/scene   (R3F/Drei)
  Workspace.tsx  Canvas, lights, work plane, camera rig
  parts/         PartMesh (geometry cache), Ghost, PortMarkers
  interaction/   pointer state machine (idle/dragging/rotating), tray drop
  anim/          GSAP script player
  sim/           SimDriver: useFrame → simulation.step(dt) → apply frame to object refs
```

**Decision: engine does not import `three`, not even its math.** Own `engine/math` (~200 LOC). Reasons:
- State must be immutable, JSON-serializable, structurally shared (zustand selectors, snapshot undo). three's `Vector3`/`Quaternion` are mutable classes; mixing them into reducers invites aliasing bugs.
- With grid positions (0.5 U) and 24 discrete orientations, most math is table lookups and exact arithmetic — three's general math buys little.
- Decouples engine tests from three version bumps.
Rule 1 of the baseline would technically allow three's math (it's Node-safe), so this is a choice, not a constraint. Escape hatch: if Stage 2 needs OBB/SAT or matrix decomposition that's costly to hand-write, permit `import { Matrix4, Quaternion } from 'three'` **inside engine function bodies only**, never in state/contract types. Scene converts tuples ↔ three objects at the boundary (`obj.quaternion.fromArray(q)`).

**State subscription.** Engine owns a `zustand/vanilla` store (`EngineSnapshot`: assembly, history flags, lock, revision). Scene/features use `useStore(engine.store, selector)` with fine-grained selectors (per-instance pose, `order` with shallow equality) so placing one part re-renders one `PartMesh`.
**Per-frame data never goes through zustand or React state.** Drag ghost pose, snap candidate and simulation angles live in refs; `useFrame` reads `simulation.frame()` (reused `Float32Array`) and writes `group.rotation` directly. This is the single most important performance rule for tablets.
**Commands in, events out.** Scene calls `engine.dispatch(cmd)`; transient queries (`querySnap`) are pure function calls. Discrete events (`connected`, `meshFormed`, `simulationWarning`) feed sounds/toasts in features.

**Generic for later labs.** Port types, categories and compatibility are catalog data (open string sets), not engine enums. A plant/insect lab can reuse workspace, camera, picking, commands, history and goals (`hasPart`, `connected` = "petal attached to receptacle"). Dissection-like actions (cut, peel, magnify) are not assembly; I propose a later `WorkspaceModule` extension point (`{ id, commands, reducer, sceneOverlay }`) — **not** built in MVP, only reserved by keeping `EngineCommand` a discriminated union that modules can extend. Cost now: zero.

## 2. Part model

See contract §3. Key choices:
- **Unit = hole pitch (U)**; positions snap at 0.5 U. Gear pitch radius `teeth/16` U so the common pairs (8/24, 16/16, 12/20 at 2 U; 24/24, 8/40 at 3 U) mesh exactly on the hole grid. A03 should pick gear sizes from this set.
- **Procedural geometry first** for every Making MVP part (beam, plate, axle, pin, gear, wheel, pulley, crank, baseplate are all parametric). Benefits: zero asset pipeline, one geometry per `(primitive, params)` cached and shared, exact port positions derived from the same params. GLB only for organic shapes (later labs) and maybe the tire tread. `public/assets/models/` stays mostly empty in MVP.
- Ports carry `depth` so an axle can pass through several holes (`axialOffset` on the connection); joint kind (`rigid`/`revolute`) comes from a catalog compatibility table, not hardcoded.
- `portSymmetry` lets goals say "pin in either end hole of beam-5" without the author enumerating holes.
- **IP note:** avoid LEGO/Technic names, logos, exact stud-and-tube look. Generic grid kits are fine; branding and trade dress are not. A03 naming should be descriptive Korean ("구멍 막대", "톱니바퀴 24").

## 3. Assembly state, serialization, validation

- State: `instances`, `connections`, `order` records (contract §4). Gear meshes and rotation groups are **derived** and memoized per revision — never stored, so they can't go stale.
- Movement rule: moving a connected part moves its rigid cluster; detaching is an explicit command. This keeps the invariant "all connections geometrically valid" trivially true and avoids a constraint solver.
- Serialization: `SavedAssembly { format, version, catalogId, catalogVersion, ... }`, zod schema in contracts, migration chain. Used for localStorage autosave (≈ 100 parts ≈ 30 KB) and for lesson `startAssembly`s.
- Validation: topology-only, with **binding variables** (`bind: 'gearA'`) and injective backtracking search. Never compares poses. Supports `hasPart`, `connected` (direct or via graph), `meshes`, `coaxial`, `simOutput` (e.g. "output turns faster than input"), `all/any`. Returns per-goal results + progress for the teacher panel and hint keys. Partial credit: a goal set reports the best assignment found.

## 4. Interaction

**Two placement modes** (recommend both; mode B is the default for grades 1–2):
- **A. Drag**: pointer down on tray item → ghost spawns under pointer → ray hits work plane (y=0, or the top face of the part under the pointer, so stacking works) → `querySnap` each animation frame (throttled to rAF, spatial hash keeps it < 0.2 ms) → ghost shows snapped pose (green) / free (white) / collision (red) → release = `placeAndConnect` or `addPart`.
- **B. Tap-to-attach**: tap tray item → all compatible free ports in the scene light up as large tappable markers (≥ 44 px screen-space hit area) → tap a marker → part placed via the best snap at that port; rotate buttons cycle valid orientations. Far more reliable than drag precision for 7-year-olds on a tablet and for a teacher on a projector.
- Rotation: 90° steps via on-screen buttons (X/Y/Z ↻) shown next to the selection; keys `R` (Y), `T` (X), `Shift+R` reverse. Rotation of a snapped part rotates about the primary connection axis when `spin` allows.
- Detach: long-press (touch) / drag with `Alt` or a "떼기" button → `detachPart`.
- **Mouse/touch parity**: R3F pointer events unify both. Gesture arbitration: 1-finger on a part = part drag; 1-finger on empty space = orbit; 2-finger = pinch zoom + pan. `touch-action: none` on the canvas. Snap radius larger for touch (1.0 vs 0.75 U).
- **Collision**: recommend coarse OBB rejection (shrunk 0.1 U, connected pairs exempt), with a teacher toggle to disable. "No collision" lets kids build impossible machines that then simulate nonsensically; full mesh collision is overkill.
- **Camera**: Drei `CameraControls` (camera-controls) rather than `OrbitControls` — it has animated `setLookAt`, `fitToBox`, and smooth transitions needed for focus-on-part and presets. Limits: polar 10°–85° (never under the table), distance 4–60 U, pan clamped to workspace bounds. Presets `overview/front/top/side/closeup` computed from the assembly bounding box, so they work for any lesson. Camera is disabled while a part drag is active.

## 5. Commands, undo/redo, teacher scripting

- Commands are plain serializable data (contract §5). Reducer: `apply(state, cmd, catalog) → Result`.
- **Undo via state snapshots**, not inverse commands. Immutable state with structural sharing makes a snapshot nearly free (only changed records copied); 100 entries of a 100-part assembly is well under 1 MB. Inverse commands are error-prone (e.g. `detachPart` → restoring N connections) and give no benefit at this scale. Commands still matter for scripts, logging and tests.
- `transaction` groups commands into one undo entry (e.g. tap-to-attach that also rotates).
- **Reset step**: `loadAssembly(step.startAssembly)` — one undoable entry so a teacher's accidental reset is reversible. `startAssembly` is either authored or generated at build time by replaying previous steps' solutions (recommend generated — single source of truth; content-loader test asserts it).
- **Show solution**: `step.solution: EngineCommand[]` with explicit `instanceId`s. `WorkspaceHandle.playScript` animates each command with a GSAP timeline (part flies from tray to the snapped pose, small "click" bounce, connection pulse), then dispatches it with `source: 'script'`. Engine stays synchronous; animation is purely scene-side. Pause/resume/skip (skip = remaining commands as one transaction). If the student's current state differs, solution playback starts from `startAssembly` (with confirmation in UI — A02).

## 6. Simulation

**Kinematic first; Rapier deferred.** Making-Lab MVP outcomes are ratios, directions and speeds — exactly computable by graph propagation (contract §11): rigid connections form rotation groups, gear meshes and belts are ratio edges, BFS from drivers, inconsistency ⇒ `jammed` (a great teaching moment: "톱니가 서로 막혀요"). Deterministic, O(groups) per frame, trivially unit-testable against hand-computed fixtures, no WASM.
- Car: vehicle mode — assumes flat ground; root translation = ω·r of drive wheel.
- Windmill/crank: driver input on rotor/crank group.
- Lever / pulley lift: **analytic lesson models** (balance equation, mechanical advantage = supporting rope segments) behind the same `Simulation` interface, parameterised from the assembly (pivot position, weight positions). A rope is not a rigid part; modelling it generally is out of MVP scope.

**Rapier becomes justified when a lesson's learning goal depends on emergent dynamics**: tipping/stability ("why did the tower fall?"), rolling on ramps with friction, collisions between moving parts, free-form sandbox where outcomes aren't pre-modelled, or real rope/spring behaviour. Then: lazy-load `@react-three/rapier` in a separate chunk (WASM ~1.5–2 MB), implement `Simulation` with `kind: 'physics'`, and build colliders from `colliders`/`size` + joints from connections (`rigid` → fixed joint, `revolute` → revolute joint).

## 7. Performance & testing

**Budget (reference: integrated-GPU laptop, ~2019 iPad / Galaxy Tab A class):**
| Item | Target |
|---|---|
| FPS | ≥ 50 laptop / ≥ 30 tablet with 60 parts (roadmap gate); 60 on teacher PC typical |
| Parts | typical lesson 10–40; hard cap 150 per workspace |
| Draw calls | ≤ 150 (≈ 1 per part + ≤ 20 overhead) |
| Triangles | ≤ 300 k (gear-40 ≈ 3 k, beam ≈ 0.5 k; LOD unnecessary) |
| DPR | clamp `[1, 1.5]`; `quality: 'low'` → 1 |
| Lights/shadows | hemisphere + 1 directional, **no shadow maps**; one baked `ContactShadows` (`frames={1}`, re-baked on revision change) |
| Render loop | `frameloop="demand"`, `invalidate()` on store change/drag/camera; switch to continuous only during sim/animation — big win for battery and fanless projector PCs |
| Contexts | exactly one WebGL canvas; tray uses pre-rendered icons (generated once by a dev script into `public/assets/models/thumbs/`), not mini-canvases |
| Postprocessing | none in MVP |

Geometry & material caches keyed by `(primitive, params)` / `(color)`; one `MeshStandardMaterial` per palette colour. Plain meshes with shared geometry are fine up to ~150 parts; switch identical parts to `InstancedMesh` only if profiling shows draw-call pressure (instancing complicates per-part picking/animation).

**Testing:**
- Engine (Vitest, `environment: 'node'`): math table (24 orientations closed under composition), port world transforms, every command incl. failure reasons, undo/redo laws (`undo(apply(s)) == s`), cluster movement keeps connections aligned, snap scoring determinism, collision, validator binding search, serialization round-trip + migration fixtures, kinematic fixtures (8→24 = 1/3 reverse; idler gear keeps direction; triangle of three gears ⇒ jammed; belt same direction).
- **Content golden tests**: for every lesson, replay each step's `solution` from `startAssembly` and assert the step goals pass and the sim outputs match the lesson's stated result. Catches content/engine drift on every PR. (Needs content-loader + engine in one test — Leader to place it.)
- Optional `fast-check` property tests on reducer invariants (dependency request later).
- Scene: `@react-three/test-renderer` smoke tests (Workspace mounts, N instances → N meshes, ghost visible during drag state). Verify v9-compatible release exists at Stage 2.
- E2E (A04): Playwright with Chromium WebGL (SwiftShader). Expose `window.__sciplay` (dev/test builds only) with `dispatch`/`serialize` so tests drive state deterministically; keep pixel-drag tests to a few smoke paths; screenshot preset views with tolerance.
- Perf check: scripted 60-part scene + `r3f-perf`-style fps sampling in a dev route, run manually on reference devices.

## 8. Disagreements / proposed changes to baseline

1. **Contract placement nuance**: put only *data-crossing* types (catalog, ports, saved assembly, step goals, commands) in `src/contracts` with zod. Runtime-only types (`AssemblyEngine`, `Simulation`, events, `SimFrame`) should live in `src/engine` and be exported from its barrel — putting them in contracts forces the Leader to own fast-churning engine internals and makes contracts depend on `zustand` types.
2. **`public/assets/models/` mostly unnecessary for Making Lab** — procedural geometry. Keep the folder for later labs and tray thumbnails.
3. **`docs/simulation-contract.md` covers more than simulation** (assembly, snap, goals, integration). Suggest renaming to `engine-contract.md` or accepting the broader scope explicitly.
4. **Step `startAssembly` should be derived**, not authored by A03, to avoid drift (affects `content-schema.md`).
5. **TypeScript 7.0** (native compiler): fine for `tsc --noEmit`, but confirm Vite 8 / Vitest 5 / ESLint typed-lint plugins support it; fallback is TS 6.x for typed lint. Leader's call.
6. Roadmap Stage 2 gate "≥ 90% line coverage on assembly, snap and command modules" — agree; add kinematic `sim/` to that list.

## 9. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Young children can't drag-and-snap precisely on tablets | Core UX fails | Tap-to-attach mode (B), large snap radius, teacher-driven default |
| Snap ambiguity (many identical holes) picks "wrong" hole | Frustration, invalid goals | Deterministic scoring, tolerant goals via symmetry/binding, visible ghost before release |
| Multi-hole axles / secondary connections make the reducer complex | Bugs in core | Strong invariants + property tests; MVP may limit axles to ≤ 2 connected parts if needed |
| Pulley/rope and lever lessons don't fit the gear graph | Lessons slip | Analytic per-lesson models; A03 to confirm exact lessons early |
| Authoring solution command lists by hand is tedious and error-prone | Content bottleneck | Dev-only "author mode" in the workspace that records commands and exports step JSON (Stage 2–3, A01) |
| Old tablets/GPU blacklists (WebGL2 absent, low memory) | Blank screen | `quality: 'low'` auto-detect by fps sampling; static fallback image + message |
| OBB false positives (gears overlapping slightly by design) | Legit builds rejected | Cylinder colliders for gears/wheels, connected-pair exemption, teacher toggle |
| Library drift (R3F 9 / Drei 10 APIs differ from memory) | Rework | Verify `CameraControls`, `ContactShadows`, test-renderer at Stage 2 kickoff |

## 10. Open questions for the Team Leader

1. Is **free-build (sandbox)** in MVP, or only guided step building? (Changes tray quantities, collision strictness, and whether Rapier is ever needed.)
2. Who builds in class — teacher demo on the projector, or students on tablets? Determines default placement mode and snap radius.
3. Exact **reference devices** for the fps gate (model of tablet and laptop GPU)?
4. Should students see numbers (rpm, ratio) or qualitative output ("2배 빨라요", "반대로 돌아요")? Engine provides both; A02/A03 decide display per grade.
5. Approve: own math module (no `three` in engine), snapshot-based undo, kinematic-only MVP, OBB collision with toggle, procedural geometry?
6. Approve the contract split in §8.1 and the possible rename in §8.3?
7. Autosave assembly to localStorage per lesson step (≈ 30 KB) — acceptable under the "teacher preferences + last position" persistence scope?
8. Need for a dev "author mode" tool for A03 — schedule it in Stage 2 or 3?
