# Simulation & Assembly Engine Contract

Status: **Accepted with amendments** (was: Draft)
> **Leader amendments (Stage 0):** accepted with changes — see `docs/stage0-contract.md` §2 (R1–R8, R16, R20) and `docs/architecture.md`. Where they disagree with this draft, they win.

Drafted by: A01 (3D Simulation Engineer), Stage 0
Owner after approval: Leader (A01 drafts edits via CR)

Scope: types and behavioural rules shared between `content/` (A03), `src/contracts` (Leader), `src/engine` + `src/scene` (A01) and `src/features` (A02). Rationale lives in `docs/stage0-reports/01-3d-engineer-report.md`.

Type placement (proposal):
- **`src/contracts`** (zod-backed, data that crosses a file/serialization boundary): §2 units, §3 `PartDefinition`/`ConnectorPort`/`PortCompatibility`, §4 `SavedAssembly`, §6 `StepGoal`, §5 `EngineCommand` (because lesson solutions in content are command lists).
- **`src/engine`** (runtime-only, re-exported from `src/engine/index.ts`): `AssemblyState` internals, `AssemblyEngine`, events, `Simulation`.

---

## 1. Invariants (normative)

1. `src/engine` imports nothing from React, DOM, `three`, R3F, Drei, GSAP. It runs in Node under Vitest.
2. Assembly state is **immutable** and **JSON-serializable** (plain objects, tuples, strings, numbers). No class instances, no `Map`/`Set` in state.
3. The only way to change assembly state is `engine.dispatch(cmd)`. UI/scene never write to the store.
4. Every successful mutating command produces exactly one undo entry (transactions = one entry). Previews (drag ghost, snap candidate) and simulation frames are **not** state and never enter history.
5. Every `Connection` references two existing instances and two existing ports whose types are compatible per the catalog's `PortCompatibility` table; a port with `capacity: 1` has at most one connection.
6. Dispatch is synchronous and deterministic: same state + same command + same catalog ⇒ same result. IDs are supplied by the caller or generated from an injected `idFactory` (tests inject a counter).
7. While a simulation is running the assembly is locked: mutating commands return `{ ok: false, reason: 'simulation-running' }`.
8. Content references parts, ports and roles by string ID only.
9. `serialize(load(x))` is deep-equal to `x` for any valid `SavedAssembly` of the current version.

---

## 2. Coordinates & units

| Quantity | Convention |
|---|---|
| Handedness / up | Right-handed, **+Y up** (matches three.js). Work plane = XZ at `y = 0`. |
| Length unit | **1 U = one hole pitch** (notional 8 mm). All lengths in content and engine are in U. Scene scale: 1 U = 1 three.js world unit. |
| Grid | Snapped positions are multiples of **0.5 U** on X/Z; Y multiples of `PLATE_HEIGHT` (1/3 U) or 0.5 U (ports decide; see §7). |
| Rotation (state) | Unit quaternion tuple `[x, y, z, w]`. Placement orientations are restricted to the **24 axis-aligned orientations** (`OrientationIndex 0..23`) in MVP; quaternion is canonicalized to the table entry after every command. |
| Rotation (content) | Quarter-turns as integers (`{ y: 1 }` = +90° about +Y) or `OrientationIndex`. Never degrees as floats. |
| Angles (simulation) | Radians, angular velocity rad/s internally; UI-facing outputs in rpm and `'cw' \| 'ccw'` as seen looking **down the axis toward −axis** (i.e. from the axis tip). |
| Epsilon | `EPS_POS = 1e-3 U`, `EPS_DOT = 1e-3` (axis alignment), `EPS_GEAR = 0.05 U` (mesh distance). |
| Gear pitch radius | `r = teeth / 16` U (8T→0.5, 16T→1, 24T→1.5, 40T→2.5). Center distance of a valid mesh = `(tA + tB) / 16` U, so 8+24, 16+16, 12+20 mesh at 2 U; 24+24, 8+40 at 3 U. |

```ts
export type Vec3 = readonly [number, number, number];
export type Quat = readonly [number, number, number, number]; // x, y, z, w
export type OrientationIndex = number; // 0..23, index into ORIENTATIONS table (engine/math)
export interface Pose { readonly position: Vec3; readonly rotation: Quat }
```

---

## 3. Part catalog (content data)

```ts
export type PartId = string;        // 'beam-5', 'gear-24', 'axle-4', 'pin-friction'
export type PortId = string;        // unique within a PartDefinition: 'hole-0', 'axle-end-a'
export type PortType = string;      // open set, declared in catalog.portTypes (e.g. 'pin','pin-hole','axle','axle-hole','stud','stud-socket','belt-groove')

export type PartCategory =
  | 'beam' | 'plate' | 'connector' | 'axle' | 'wheel' | 'gear'
  | 'pulley' | 'crank' | 'base' | 'decor' | 'specimen'; // 'specimen' reserved for later labs

export type GeometryRef =
  | {
      kind: 'procedural'; primitive: ProceduralPrimitive; params: Record<string, number>;
      outline?: [number, number][];                   // CR-8: closed polygon in U, >= 3 points; required iff primitive === 'profile'
      holes?: { x: number; y: number; r: number }[];  // CR-8: circular through-holes, r > 0; only with 'profile'
      marks?: { points: [number, number][]; closed?: boolean }[]; // CR-9: decorative polylines (>= 2 points, inside outline), both faces; only with 'profile'
    }
  | { kind: 'glb'; url: string; node?: string; scale?: number }; // url relative to /assets/models/

export type ProceduralPrimitive =
  | 'beam' | 'plate' | 'axle' | 'pin' | 'gear' | 'wheel' | 'pulley' | 'crank' | 'baseplate' | 'bush' | 'profile'
  | 'motor'   // CR-10: display-only motor model (can + shaft + wheel), own vertex colours; no wires, no circuit
  | 'switch' | 'holder'; // CR-11: display-only rocker switch (2 pins) and empty 2-bay battery holder, own vertex colours

export interface PartDefinition {
  readonly id: PartId;
  readonly schemaVersion: 1;
  readonly category: PartCategory;
  readonly nameKey: string;                  // i18n key; Korean label lives in content strings
  readonly geometry: GeometryRef;
  readonly size: Vec3;                       // local AABB extents in U (used for tray, collision, framing)
  readonly colliders?: readonly ColliderShape[]; // optional finer shapes; default = one box of `size`
  readonly defaultColor: string;             // palette token, e.g. 'red'; not a hex
  readonly colorOptions?: readonly string[];
  readonly ports: readonly ConnectorPort[];
  readonly portSymmetry?: readonly (readonly PortId[])[]; // equivalence classes for tolerant matching (e.g. beam ends)
  readonly mechanics?: PartMechanics;
  readonly tags?: readonly string[];          // free tags for goals: 'driver', 'wheel-large'
}

export type ColliderShape =
  | { kind: 'box'; center: Vec3; size: Vec3 }
  | { kind: 'cylinder'; center: Vec3; axis: Vec3; radius: number; length: number };

export interface PartMechanics {
  readonly gear?: { teeth: number; kind: 'spur' };   // MVP: spur only. 'bevel'|'worm' reserved
  readonly wheel?: { radius: number };                // rolling radius in U
  readonly pulley?: { radius: number };               // groove radius in U
  readonly crank?: { armLength: number };
  readonly massHint?: number;                          // reserved for Rapier / lever lessons
}

export interface ConnectorPort {
  readonly id: PortId;
  readonly type: PortType;
  readonly gender: 'male' | 'female';
  readonly position: Vec3;   // local, U — the port's origin (center of hole face / pin base)
  readonly axis: Vec3;       // local unit vector, pointing OUT of the part for male, INTO the hole for female
  readonly up?: Vec3;        // local unit vector ⟂ axis; required when spin is 'quarter' or 'none'
  readonly depth: number;    // U along axis this port occupies (hole depth / pin length). Enables axles through several holes
  readonly capacity?: number;            // default 1 (female); male ports with depth>1 may accept several females
  readonly spin: 'free' | 'quarter' | 'none'; // rotation allowed ABOUT axis when connected (placement); joint kind comes from compatibility
}

// Catalog-level table; engine never hardcodes port type pairs.
export interface PortCompatibility {
  readonly male: PortType;
  readonly female: PortType;
  readonly joint: 'rigid' | 'revolute';   // revolute = parts may rotate relative to each other about the axis (pin in hole, axle in round hole)
  readonly axialSteps?: number;           // allowed axial offsets granularity in U (default 1 → integer insertion depths)
}

export interface PartCatalog {
  readonly schemaVersion: 1;
  readonly catalogId: string;               // 'making-parts'
  readonly catalogVersion: string;          // semver; saved assemblies record it
  readonly portTypes: readonly PortType[];
  readonly compatibility: readonly PortCompatibility[];
  readonly parts: readonly PartDefinition[];
}
```

Example compatibility rows (A03 owns final data): `pin→pin-hole: revolute`, `axle→axle-hole: rigid`, `axle→pin-hole: revolute`, `stud→stud-socket: rigid`.

---

## 4. Assembly state & serialization

```ts
export type InstanceId = string;
export type ConnectionId = string;

export interface PartInstance {
  readonly id: InstanceId;
  readonly partId: PartId;
  readonly pose: Pose;                    // world pose at rest (simulation never writes here)
  readonly color: string;
  readonly role?: string;                 // optional label set by solution scripts ('left-wheel'); not required for validation
  readonly locked?: boolean;              // teacher-placed fixtures (base plate) can't be moved/removed by students
}

export interface Connection {
  readonly id: ConnectionId;
  readonly male: { instance: InstanceId; port: PortId };
  readonly female: { instance: InstanceId; port: PortId };
  readonly axialOffset: number;           // U, distance from male port origin to female port origin along male axis; 0..male.depth
  readonly joint: 'rigid' | 'revolute';   // denormalized from compatibility at creation time
}

// Derived relations (never stored; recomputed by engine selectors)
export interface GearMesh { a: InstanceId; b: InstanceId; ratio: number } // ratio = -teethA/teethB
export interface BeltLink { a: InstanceId; b: InstanceId; crossed: boolean } // stored as a Connection of type belt-groove in MVP+1

export interface AssemblyState {
  readonly instances: Readonly<Record<InstanceId, PartInstance>>;
  readonly connections: Readonly<Record<ConnectionId, Connection>>;
  readonly order: readonly InstanceId[];  // stable insertion order for deterministic iteration/serialization
}

export interface SavedAssembly {
  readonly format: 'sciplay.assembly';
  readonly version: 1;                    // bump + migration on breaking change
  readonly catalogId: string;
  readonly catalogVersion: string;
  readonly instances: readonly PartInstance[];   // in `order`
  readonly connections: readonly Connection[];   // sorted by id
}
```

Load procedure: zod-parse → run `migrations[version → current]` → resolve every `partId` in catalog (unknown → load error, never silently dropped) → check invariants §1.5 → canonicalize rotations.

---

## 5. Commands

```ts
export type EngineCommand =
  | { type: 'addPart'; instanceId?: InstanceId; partId: PartId; pose: Pose; color?: string; role?: string }
  | { type: 'movePart'; instanceId: InstanceId; pose: Pose }            // moves the instance's whole rigid cluster (movement rule below)
  | { type: 'rotatePart'; instanceId: InstanceId; axis: 'x' | 'y' | 'z'; quarterTurns: -1 | 1 | 2 }
  | { type: 'connect'; male: PortRef; female: PortRef; axialOffset?: number } // moves male's cluster to satisfy port alignment
  | { type: 'placeAndConnect'; instanceId?: InstanceId; partId: PartId; snap: SnapResult; color?: string; role?: string }
  | { type: 'disconnect'; connectionId: ConnectionId }
  | { type: 'detachPart'; instanceId: InstanceId }                    // removes all its connections, keeps it in place (lifted 0.5 U)
  | { type: 'removePart'; instanceId: InstanceId }
  | { type: 'setColor'; instanceId: InstanceId; color: string }
  | { type: 'setLocked'; instanceId: InstanceId; locked: boolean }    // teacher only
  | { type: 'loadAssembly'; assembly: SavedAssembly }                 // reset step / load solution state
  | { type: 'clear' }
  | { type: 'transaction'; label: string; commands: readonly EngineCommand[] }; // atomic, one undo entry

export interface PortRef { instance: InstanceId; port: PortId }

export type CommandResult =
  | { ok: true; state: AssemblyState; created?: InstanceId[] }
  | { ok: false; reason: CommandError; detail?: string };

export type CommandError =
  | 'unknown-part' | 'unknown-instance' | 'unknown-port' | 'incompatible-ports'
  | 'port-occupied' | 'collision' | 'locked' | 'simulation-running' | 'invalid-pose' | 'load-failed';
```

Movement rule: `movePart`/`rotatePart` on an instance that has connections move its whole **rigid cluster** (connected component over all connections). To move a single part out of an assembly, `detachPart` first (UI: long-press / "떼기" button). This keeps connections geometrically valid at all times (invariant: every connection's ports are aligned within EPS after every command).

---

## 6. Lesson step goals (tolerant validation)

```ts
export type PartSelector =
  | { partId: PartId }
  | { tag: string }
  | { category: PartCategory }
  | { role: string };                         // binds by role variable inside one goal set, see below

export interface PortSelector {
  ports?: readonly PortId[];                  // any of; omitted = any port
  useSymmetry?: boolean;                      // default true: portSymmetry classes expand the set
}

export type StepGoal =
  | { kind: 'hasPart'; bind?: string; part: PartSelector; count?: { min?: number; max?: number } }
  | { kind: 'connected'; a: { bind?: string; part: PartSelector; port?: PortSelector };
                         b: { bind?: string; part: PartSelector; port?: PortSelector };
                         joint?: 'rigid' | 'revolute'; direct?: boolean /* default true; false = same rigid cluster/graph path */ }
  | { kind: 'meshes'; a: { bind?: string; part: PartSelector }; b: { bind?: string; part: PartSelector } }
  | { kind: 'coaxial'; a: { bind?: string; part: PartSelector }; b: { bind?: string; part: PartSelector } } // same axle / rigid rotation group
  | { kind: 'simOutput'; output: SimOutputKey; target?: string; op: 'eq' | 'gt' | 'lt' | 'between'; value: number | readonly [number, number] | string }
  | { kind: 'all'; goals: readonly StepGoal[] }
  | { kind: 'any'; goals: readonly StepGoal[] };

export interface GoalReport {
  readonly satisfied: boolean;
  readonly results: readonly { goalIndex: number; satisfied: boolean; bindings?: Record<string, InstanceId>; hintKey?: string }[];
  readonly progress: number;                  // 0..1, fraction of leaf goals satisfied (for teacher UI)
}
```

Matching semantics: `bind` names are variables shared across goals of one step; the validator searches for an injective assignment `bind → InstanceId` that satisfies the maximum number of goals (backtracking; N ≤ 150 parts, ≤ 10 binds — bounded). Poses are **never** compared; only topology (connections, derived meshes, rotation groups) and simulation outputs. Extra parts not mentioned by goals are allowed unless `hasPart.count.max` forbids them.

---

## 7. Snap rules

Given a dragged part (or rigid cluster) at candidate pose `P` and the current state:

1. Collect **free** ports on the dragged side and the stationary side (capacity not exhausted; stationary parts not `locked` are still targets).
2. Candidate pair (m, f) requires: compatibility row exists for (m.type, f.type) in either direction of drag; world axes **anti-parallel or parallel as defined**: `dot(m.axisWorld, f.axisWorld) ≥ 1 − EPS_DOT` after the part's rotation is snapped to nearest of 24 orientations (male axis points into female hole direction).
3. Distance: `|m.posWorld + m.axisWorld·offset − f.posWorld| ≤ SNAP_RADIUS` (default **0.75 U**, touch: **1.0 U**) for some allowed `offset ∈ [0, m.depth]` in `axialSteps`.
4. Score = distance + 0.5·(1 − dot) + 0.25·(rotation change in quarter turns). Lowest wins; ties broken by stationary instance order then port id (deterministic).
5. After choosing the primary pair, the engine computes the snapped pose (align axis, apply spin rule: `quarter` → nearest 90° about axis using `up`, `free` → keep current spin rounded to the 24-table, `none` → exact `up` match), then **auto-collects secondary pairs**: every other free (m', f') pair coincident within `EPS_POS` and aligned becomes an extra connection in the same command (e.g. a beam laid across two pins).
6. Collision check on the snapped pose (§8). Fail → candidate rejected, next-best tried (max 8 candidates per query).
7. Gear meshes are **not** snaps; they are derived after each command: two spur gears with parallel axes, coplanar (|Δ along axis| ≤ 0.25 U) and center distance within `EPS_GEAR` of `(tA+tB)/16` mesh.

```ts
export interface SnapQuery {
  readonly moving: { instanceIds: readonly InstanceId[] } | { partId: PartId };   // existing cluster or tray part
  readonly pose: Pose;                // proposed pose of the moving reference instance
  readonly radius?: number;           // default by input device
}

export interface SnapResult {
  readonly pose: Pose;                // snapped pose for the moving reference instance
  readonly primary: { male: PortRef | { tray: PortId }; female: PortRef | { tray: PortId }; axialOffset: number };
  readonly extra: readonly { male: PortRef | { tray: PortId }; female: PortRef | { tray: PortId }; axialOffset: number }[];
  readonly score: number;
}
```

## 8. Collision policy (MVP)

- Coarse **OBB vs OBB** (from `colliders` or `size`) shrunk by **0.1 U** per side, evaluated only for the moving part/cluster vs the rest, at command time and for ghost colouring.
- Pairs connected by the candidate snap (or already connected) are exempt. Axles/pins (parts with a male port of type `pin` or `axle`) are exempt against parts they pass through; parts whose male ports are of other types (e.g. `tab` on `mdf-cross`) collide like any body part.
- Result: `'collision'` error; ghost shown red. Teacher setting `collision: 'off'` disables it (presentation fallback if false positives appear).
- No collision during simulation in MVP.

---

## 9. Assembly engine API

```ts
import type { StoreApi } from 'zustand/vanilla'; // Node-safe, no React

export interface EngineOptions {
  readonly catalog: PartCatalog;
  readonly initial?: SavedAssembly;
  readonly idFactory?: (prefix: 'p' | 'c') => string;
  readonly historyLimit?: number;            // default 100
  readonly collision?: 'obb' | 'off';
}

export interface EngineSnapshot {                // what the zustand store holds
  readonly assembly: AssemblyState;
  readonly history: { readonly canUndo: boolean; readonly canRedo: boolean; readonly undoLabel?: string; readonly redoLabel?: string };
  readonly locked: boolean;                       // simulation running or teacher interaction lock
  readonly revision: number;                      // increments on every state change
}

export interface AssemblyEngine {
  readonly store: StoreApi<EngineSnapshot>;       // zustand/vanilla; scene/features subscribe with useStore(engine.store, selector)
  readonly catalog: PartCatalog;

  dispatch(cmd: EngineCommand, meta?: { source: 'user' | 'teacher' | 'script' }): CommandResult;
  undo(): boolean;
  redo(): boolean;
  setInteractionLock(locked: boolean): void;      // teacher lock; not an undoable command

  // pure queries (no state change)
  querySnap(q: SnapQuery): SnapResult | null;
  checkCollision(q: SnapQuery): boolean;
  portWorldPose(ref: PortRef): { position: Vec3; axis: Vec3 };
  rigidCluster(id: InstanceId): readonly InstanceId[];
  derived(): { meshes: readonly GearMesh[]; rotationGroups: readonly RotationGroup[] }; // memoized per revision

  validate(goals: readonly StepGoal[], sim?: SimOutputs): GoalReport;
  serialize(): SavedAssembly;

  on<E extends EngineEvent['type']>(type: E, fn: (e: Extract<EngineEvent, { type: E }>) => void): () => void;
  dispose(): void;
}

export interface RotationGroup {               // parts that spin together (rigid joints across an axle)
  readonly id: string;
  readonly members: readonly InstanceId[];
  readonly axisWorld: Vec3;
  readonly pivotWorld: Vec3;
  readonly grounded: boolean;                  // contains a base/locked part ⇒ cannot rotate
}
```

## 10. Events

Discrete events only (not per-frame). Per-frame data is pulled, never pushed (§11).

```ts
export type EngineEvent =
  | { type: 'commandApplied'; cmd: EngineCommand; source: 'user' | 'teacher' | 'script'; revision: number }
  | { type: 'commandRejected'; cmd: EngineCommand; reason: CommandError }
  | { type: 'connected'; connection: Connection }
  | { type: 'disconnected'; connection: Connection }
  | { type: 'meshFormed' | 'meshBroken'; mesh: GearMesh }
  | { type: 'historyChanged'; canUndo: boolean; canRedo: boolean }
  | { type: 'goalProgress'; report: GoalReport }                 // emitted when a step's goals are registered via features
  | { type: 'simulationState'; state: SimStatus }
  | { type: 'simulationWarning'; warning: SimWarning };
```

UI feedback (sounds, "딸깍" snap animation, toast) subscribes to these events.

---

## 11. Simulation API

MVP = kinematic solver (`kind: 'kinematic'`). Rapier implementation, if ever approved, implements the same interface.

Hosts: experiment steps (`experiment.simulation`, per-trial params) and observe steps with an `assembly` subject (`subject.simulation`, CR-12: run/stop toggle and back-to-start only, no trials or record table).

```ts
export type SimStatus = 'idle' | 'running' | 'paused' | 'jammed';

export interface SimInput {                         // declared by lesson or by parts tagged 'driver'
  readonly id: string;                              // 'crank-1', 'wind', 'motor'
  readonly target: InstanceId;                      // crank/motor/rotor instance
  readonly kind: 'angularVelocity';                 // MVP
  readonly value: number;                           // rpm, signed (+ = ccw seen from axis tip)
}

export type SimOutputKey = 'rpm' | 'direction' | 'ratio' | 'linearSpeed' | 'distance' | 'turns';

export interface SimOutputs {
  readonly perGroup: Readonly<Record<string, { rpm: number; direction: 'cw' | 'ccw' | 'still'; turns: number }>>;
  readonly perInstance: Readonly<Record<InstanceId, { rpm: number; direction: 'cw' | 'ccw' | 'still' }>>;
  readonly ratio?: number;                          // |output rpm / input rpm| for lesson-designated output
  readonly vehicle?: { linearSpeed: number; distance: number }; // U/s, U — when assembly is a wheeled vehicle
}

export type SimWarning =
  | { kind: 'jammed'; groups: readonly string[] }              // inconsistent ratio loop or grounded driven group
  | { kind: 'noDriver' }
  | { kind: 'disconnectedOutput'; instance: InstanceId };

export interface SimFrame {                         // mutable, reused buffer; read in useFrame, never stored in React state
  readonly time: number;
  readonly angle: Float32Array;                     // per rotation-group angle (rad), index = groupIndex
  readonly groupIndexOf: Readonly<Record<InstanceId, number>>;
  readonly rootOffset: Vec3;                        // vehicle translation of whole assembly
}

export interface Simulation {
  readonly kind: 'kinematic' | 'physics';
  build(state: AssemblyState, catalog: PartCatalog, inputs: readonly SimInput[]): { ok: true } | { ok: false; warning: SimWarning };
  start(): void;                     // locks engine (invariant 7)
  pause(): void;
  stop(): void;                      // = pause + reset to t=0, unlocks engine
  reset(): void;
  step(dt: number): void;            // seconds; caller clamps dt ≤ 1/20 s
  setInput(id: string, value: number): void;
  setTimeScale(scale: number): void; // teacher slow-motion 0.1..2
  frame(): SimFrame;
  outputs(): SimOutputs;             // throttled snapshot for UI panels (≤ 10 Hz)
  readonly status: SimStatus;
  on(type: 'status' | 'warning', fn: (e: SimStatus | SimWarning) => void): () => void;
}
```

Kinematic solve (on `build`):
1. Rotation groups = connected components over **rigid** connections (plus derived axle continuity). Groups containing a `locked`/base part are grounded.
2. Edges between groups: gear mesh (`ω_b = −ω_a·tA/tB`), belt (`ω_b = ±ω_a·rA/rB`), revolute connections impose nothing.
3. BFS from each driver group assigns ω; a second visit with a different ω (|Δ| > 1e-6) or a driven grounded group ⇒ `jammed` (status), affected groups frozen.
4. Vehicle mode (lesson flag `simulation.mode: 'vehicle'`): ground contact assumed for all wheels; root linear speed = ω_driveWheel · wheel.radius along the base's forward axis; non-driven wheels get ω = v / r.
5. `step(dt)`: `angle[g] += ω[g]·dt`; `rootOffset += v·dt`. O(groups) per frame.

Levers and pulley lifts are handled by lesson-specific **analytic models** behind the same interface (`kind: 'kinematic'`, model id from lesson), not by general physics, in MVP.

---

## 12. Scene integration surface (A01 → A02)

```ts
// src/scene/index.ts
export interface WorkspaceProps {
  engine: AssemblyEngine;
  simulation?: Simulation;
  tray?: { parts: readonly PartId[]; quantities?: Record<PartId, number> }; // lesson-limited tray
  interaction: 'full' | 'view-only' | 'locked';                         // teacher lock / presentation
  cameraPreset?: CameraPresetId;
  onCameraPresetChange?(id: CameraPresetId): void;
  focusInstance?: InstanceId | null;
  highlight?: readonly InstanceId[];                                    // hint highlighting
  quality?: 'auto' | 'low' | 'high';
}
export type CameraPresetId = 'overview' | 'front' | 'top' | 'side' | 'closeup';

export interface WorkspaceHandle {                 // via ref
  playScript(cmds: readonly EngineCommand[], opts?: { speed?: number }): ScriptPlayback; // GSAP-animated solution
  fitAll(): void;
  screenshot(): Promise<Blob>;
}
export interface ScriptPlayback { done: Promise<void>; pause(): void; resume(): void; skipToEnd(): void; cancel(): void }
```

Reset step = `engine.dispatch({ type: 'loadAssembly', assembly: step.startAssembly })` (**resets undo/redo history** — see §13.2). Show solution = `playScript(step.solution)`; each command is animated, then dispatched with `source: 'script'`; `skipToEnd()` dispatches the remaining commands as one transaction.

> §12 above is the Stage 0 draft. The implemented surface is `src/scene/types.ts` (`WorkspaceApi`, `WorkspaceStepView`, `WorkspaceEvent`, `PlacementOptions`) — that file wins.

## 13. Stage 2 implementation notes (normative, A01)

### 13.1 `connect` alignment, canonical spin and `orient` (CR-5)

1. **Which side moves:** the smaller rigid cluster (instance count); tie → the male side; a cluster containing a locked part never moves (if both do → `locked`).
2. **Axis alignment:** the moved cluster is rotated by the *minimal* rotation that makes the male port axis equal the female entry direction (front face = female `axis`; for `through: true` ports the back face, reversed, is also an entry — the one closer to the current male axis is used). Minimal rotation means: for beams and pins in the Making catalog (all port axes local −Z) nothing spins about the axis, so a beam's local +X (long axis, `hole-1 → hole-N`) stays parallel to the female part's local +X.
3. **Canonical spin:** after step 2 the male port's local frame is not spun further (`orient` 0 / omitted).
4. **`orient` k ∈ 0..3:** extra rotation of the moved cluster by **k × 90° counter-clockwise about −(female axis)**, i.e. CCW as seen looking into the hole from its entry side, pivot = female port position. In the Making catalog (female axis −Z) this is +k·90° about world +Z when the female part is unrotated: `orient: 1` on a beam-7 joined to the bottom beam turns it from +X to +Y (upright). `orient` always spins **the moved cluster**: if the female cluster is the smaller one and moves, it is spun k × 90° CCW about −(male axis) instead, which is the opposite relative turn. Authors should therefore check `orient` values with the golden replay rather than assume a side.
5. **`axialOffset`** (U along the male shaft from its tip, multiples of the compatibility `axialSteps`): omitted → the lowest free position that does not overlap an existing connection on the same shaft (stacking order = connect order). Snap (`querySnap`) instead picks the free position nearest the dragged pose.
6. **Closing connections** (both ports already in the same cluster) must already be aligned (`EPS_POS` 1e-3), except *swing-to-fit*: if the moving part is a leaf on a single revolute joint it is rotated about that joint to land (this is how a diagonal brace reaches its second pin, e.g. 36.87° for 6-8-10).

### 13.2 History

- `loadAssembly` is a full state replace (step/trial load, reset, solution start) and **clears undo and redo**; `historyChanged { canUndo: false, canRedo: false }` is emitted.
- Simulation lock (`setSimulationLock`, set by the simulation while running/paused) rejects every command including undo/redo with `simulation-running`; teacher lock (`setInteractionLock`) rejects only `source: 'user'`.

### 13.3 World orientation / ground

Making-catalog beam holes have local axis −Z, so beams lie in the XY plane standing **upright** (+Y up) and axles run along Z. The gear-car chassis built by `connect` is already upright with wheels rolling along ±X; the tower stands in the XY plane. No extra ground orientation is applied. The scene lifts the assembly root so the lowest point sits on y = 0. `vehicle`: forward = (driven wheel axis) × +Y; a non-wheel part reaching below the wheel rim → `groundContact { instances }` warning (`build` returns `ok: false`).

### 13.4 Scenario params (content `simulation.params`, per-trial overrides merged by the player)

| Scenario | Param | Meaning |
|---|---|---|
| gear-train / vehicle | `driver: InstanceId` | instance whose rotation group is driven (else parts tagged `driver`) — the default `SimInputSpec.id` is this id |
| | `output: InstanceId` | group used for `ratio` (else: the wheel group, else the last meshed group) |
| | `inputRpm` (alias `rpm`) | driver speed, default 30 (15 with `slowMotion`) |
| | `crankTurns` | auto-pause after this many driver turns (lands exactly) |
| | `vehicle: true` | (gear-train only) use the vehicle model |
| frame-rigidity | `fixed: InstanceId` | ground link of the shear animation (else the lowest two-pin beam) |
| | `push: 'gentle' \| 'strong'` | shear amplitude 12° / 25°, period 2 s |
| | `pushAt` | accepted, informational |

Unknown params are ignored. On a trial change the player creates a new simulation (or calls `build` again on the new assembly — both are valid; params are fixed at creation).

### 13.5 Outputs (`SimOutputs`, CR-6 `simOutput.key`)

- `ratio` — **signed** ω_output / ω_driver (direct mesh → negative; idler → positive). `|ratio|` = output turns per driver turn.
- `perInstance[id]` / `perGroup[g]` — `{ rpm, direction: 'cw' | 'ccw' | 'still', turns? }`, keyed by content instance ids.
- `vehicle` — `{ linearSpeed (U/s), distance (U) }`.
- `scalars.frameShape` — `'changes'` (DOF ≥ 1) / `'stays'` (DOF 0); `scalars.dof` — planar DOF (2V − 3 − rank of the generic rigidity matrix).

### 13.6 Runtime additions (engine-owned, accepted)

`AssemblyEngine.setSimulationLock(running)`; `SimWarning { kind: 'groundContact'; instances }`; `SimFrame.overrides: Record<InstanceId, Pose>` (absolute poses replacing the rest pose, used by frame shear); `SimInputSpec { id, target, min, max, step, value }` and `Simulation.inputs`; `Simulation.scenarioId`; `SimOutputs.scalars`. The scene steps the simulation from `useFrame` while `status === 'running'` with dt clamped ≤ 1/20 s; the shell clamps again and applies `setTimeScale` (0.1–2).

### 13.7 Stage 3 runtime additions (engine-owned, A01)

`SimFrame.visuals: SimVisual[]` (rope / band / load, assembly space; drawn by the scene). The frame (overrides, visuals) is applied by the scene whenever a simulation is given, not only while running: scenarios may pose parts at rest (hanging pulley block, cam follower on the cam). `build()`, `stop()` and `reset()` always emit `'status'` — even when the status is unchanged (idle → idle) — so listeners repaint the rest frame and re-read outputs.

Stage 3 QA fixes: `SimVisual` adds `{ kind: 'plate'; position; size }` (axis-aligned box, e.g. the flat cam-follower foot). `SimFrame.rootOffset[1]` is applied on top of the workspace floor lift (cam-follower lifts the model so the turning disc clears the floor). `querySnap` tries every candidate at all four quarter turns about its axis and prefers the most secondary connections (`extra`), then the lowest score; a `target` query compares all candidates, a drag keeps the nearest valid one.

### 13.8 Stage 4 presentation camera and 3D quality (scene-owned, A01-10)

**Quality profiles** (`src/scene/quality.ts`, Workspace prop `quality`, default `auto`):

| Level | DPR | Antialias | Shadows |
|---|---|---|---|
| `low` | 1 | off | off |
| `high` | ≤ 1.5 (D2: 1080p projectors and TVs gain little from 2) | on | one directional light, 2048 map, ±20 U frustum; parts cast and receive; a shadow-catcher plane on the floor |

**Auto rule:** starts at `high`. It samples only *animating* frames: back-to-back renders ≤ 0.1 s apart (a running sim, solution playback, an orbit). Isolated demand-frameloop frames are ignored, so a scene that never animates stays `high`. After 2 s of animating frames, if the measured rate is below **45 fps** it drops to `low` once. It **never flips back up** during the session (no flicker in front of a class). Antialias is fixed when the WebGL context is created, so after an auto drop it **stays on**: only DPR and shadows switch. Recreating the context would flash the scene, and the dropped level (53 fps on the SwiftShader harness) is already above the Stage 2 baseline (50). Event `qualityResolved { setting, quality, fps? }` is emitted on mount and when auto decides.

**FPS gate measurement:** use the default setting (auto) at `#/dev/workspace?perf=60`. The badge shows `parts N · <fps> fps · <resolved quality>[ @<fps auto measured>]`. `?quality=low|high` forces a level for comparison.

**Camera:** `camera.focus(InstanceId | AnchorId[])` frames the part and its one-hop neighbours (minimum radius 3 U), keeping the view direction; animated unless reduced motion. Keys (via `registerKeys`): Q/E orbit 45° (no repeat), `+` / `=` / `-` zoom ×1.2 (repeat), `0` / `C` reset to the step's `cameraPreset` (else overview). Presets are buttons only (`CAMERA_PRESET_IDS`, label keys `camera.preset.<id>`). After a container resize (debounced 200 ms) the last preset or focus framing is re-fitted, unless the user is orbiting or has orbited or zoomed since. The R3F canvas keeps its aspect, so nothing stretches.

### 13.9 Stage 6 WebGL availability and context loss (scene-owned, A01-12)

Applies to both `Workspace` (`WorkspaceEvent`) and `SpecimenWorkspace` (`SpecimenEvent`):

- **WebGL2 required.** three ≥ r163 (we ship 0.187) renders with WebGL2 only. `hasWebGL()` checks `getContext('webgl2')`; a WebGL1-only browser (e.g. Safari before iOS 15) gets `webglUnavailable` on mount and the host's fallback, never a renderer error.
- **`webglContextLost`**: the context was lost (tablet memory pressure, GPU reset, `WEBGL_lose_context`). The workspace calls `preventDefault()` so the browser may restore. Hosts show a "restoring" overlay over the canvas.
- **`webglContextRestored`**: the context is back. The workspace requests a frame (`invalidate()`) because the demand frameloop would otherwise stay blank; three re-uploads GPU resources. Hosts hide the overlay.
- **`webglUnavailable` after mount**: if a lost context is not restored within `CONTEXT_RESTORE_TIMEOUT_MS` (5 s, `src/scene/context-loss.ts`), the workspace emits `webglUnavailable` again. Hosts handle it exactly like the mount-time event (the friendly fallback), so a lesson never sits on a blank canvas or an endless spinner.

Browser checks (Stage 6 QA): lose and restore the context in Chromium, WebKit and Firefox; afterwards the canvas must not be blank and there must be no page errors.
