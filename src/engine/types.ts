/**
 * Runtime engine types (docs/simulation-contract.md §4, §9–§11; docs/architecture.md §2).
 * Data types that cross a serialization boundary live in `@/contracts`; these are runtime-only.
 */
import type { StoreApi } from 'zustand/vanilla';
import type {
  AssemblyConnection,
  CommandError,
  ConnectionId,
  EngineCommand,
  GoalReport,
  InstanceId,
  PartCatalog,
  PartInstance,
  PortRef,
  SavedAssembly,
  SnapResult,
  StepGoal,
  Pose,
  Vec3,
} from '@/contracts';

export type CommandSource = 'user' | 'teacher' | 'script';

export interface AssemblyState {
  readonly instances: Readonly<Record<InstanceId, PartInstance>>;
  readonly connections: Readonly<Record<ConnectionId, AssemblyConnection>>;
  /** Stable insertion order for deterministic iteration and serialization. */
  readonly order: readonly InstanceId[];
}

export interface HistoryFlags {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoLabel?: string;
  readonly redoLabel?: string;
}

/** What the engine's zustand/vanilla store holds. Per-frame data never goes here. */
export interface EngineSnapshot {
  readonly assembly: AssemblyState;
  readonly history: HistoryFlags;
  /** Simulation running or teacher interaction lock. */
  readonly locked: boolean;
  /** Increments on every state change. */
  readonly revision: number;
}

export type CommandResult =
  | { readonly ok: true; readonly state: AssemblyState; readonly created?: readonly InstanceId[] }
  | { readonly ok: false; readonly reason: CommandError; readonly detail?: string };

export interface GearMesh {
  readonly a: InstanceId;
  readonly b: InstanceId;
  /** −teethA / teethB */
  readonly ratio: number;
}

export interface RotationGroup {
  readonly id: string;
  readonly members: readonly InstanceId[];
  readonly axisWorld: Vec3;
  readonly pivotWorld: Vec3;
  readonly grounded: boolean;
}

export interface SnapQuery {
  readonly moving: { readonly instanceIds: readonly InstanceId[] } | { readonly partId: string };
  readonly pose: Pose;
  readonly radius?: number;
  /**
   * Explicit stationary target port (tap-to-attach marker): only pairs with this port are
   * considered and the snap radius is not applied — the child chose the port, so `pose` only
   * disambiguates orientation / which moving port to use.
   */
  readonly target?: PortRef;
}

export interface EngineOptions {
  readonly catalog: PartCatalog;
  readonly initial?: SavedAssembly;
  readonly idFactory?: (prefix: 'p' | 'c') => string;
  /** Default 100. */
  readonly historyLimit?: number;
  readonly collision?: 'obb' | 'off';
}

export type EngineEvent =
  | { readonly type: 'commandApplied'; readonly cmd: EngineCommand; readonly source: CommandSource; readonly revision: number }
  | { readonly type: 'commandRejected'; readonly cmd: EngineCommand; readonly reason: CommandError }
  | { readonly type: 'connected'; readonly connection: AssemblyConnection }
  | { readonly type: 'disconnected'; readonly connection: AssemblyConnection }
  | { readonly type: 'meshFormed'; readonly mesh: GearMesh }
  | { readonly type: 'meshBroken'; readonly mesh: GearMesh }
  | { readonly type: 'historyChanged'; readonly canUndo: boolean; readonly canRedo: boolean }
  | { readonly type: 'goalProgress'; readonly report: GoalReport }
  | { readonly type: 'simulationState'; readonly state: SimStatus }
  | { readonly type: 'simulationWarning'; readonly warning: SimWarning };

export type EngineEventType = EngineEvent['type'];
export type EngineEventOf<E extends EngineEventType> = Extract<EngineEvent, { type: E }>;

export interface AssemblyEngine {
  readonly store: StoreApi<EngineSnapshot>;
  readonly catalog: PartCatalog;

  dispatch(cmd: EngineCommand, meta?: { readonly source: CommandSource }): CommandResult;
  undo(): boolean;
  redo(): boolean;
  /** Teacher lock: rejects `user` commands with 'locked'; teacher/script still apply. Not undoable. */
  setInteractionLock(locked: boolean): void;
  /** Called by a Simulation on start/stop: all mutating commands return 'simulation-running'. */
  setSimulationLock(running: boolean): void;

  querySnap(q: SnapQuery): SnapResult | null;
  checkCollision(q: SnapQuery): boolean;
  portWorldPose(ref: PortRef): { readonly position: Vec3; readonly axis: Vec3 } | null;
  rigidCluster(id: InstanceId): readonly InstanceId[];
  derived(): { readonly meshes: readonly GearMesh[]; readonly rotationGroups: readonly RotationGroup[] };

  validate(goals: readonly StepGoal[], sim?: SimOutputs): GoalReport;
  serialize(): SavedAssembly;

  on<E extends EngineEventType>(type: E, fn: (e: EngineEventOf<E>) => void): () => void;
  dispose(): void;
}

// ── Simulation (docs/simulation-contract.md §11) ────────────────────────────

export type SimStatus = 'idle' | 'running' | 'paused' | 'jammed';

export interface SimInput {
  readonly id: string;
  readonly target: InstanceId;
  readonly kind: 'angularVelocity';
  /** rpm, signed (+ = ccw seen from the axis tip). */
  readonly value: number;
}

export type SimDirection = 'cw' | 'ccw' | 'still';

export interface SimOutputs {
  readonly perGroup: Readonly<Record<string, { readonly rpm: number; readonly direction: SimDirection; readonly turns: number }>>;
  readonly perInstance: Readonly<Record<InstanceId, { readonly rpm: number; readonly direction: SimDirection }>>;
  /** Signed ω_output / ω_input (parallel axes): negative = opposite direction, |x| = turns per input turn. */
  readonly ratio?: number;
  readonly vehicle?: { readonly linearSpeed: number; readonly distance: number };
  /** Scenario-specific scalar outputs keyed by SimOutputKey (or a scenario-specific key). */
  readonly scalars?: Readonly<Record<string, number | string>>;
}

export type SimWarning =
  | { readonly kind: 'jammed'; readonly groups: readonly string[] }
  | { readonly kind: 'noDriver' }
  | { readonly kind: 'disconnectedOutput'; readonly instance: InstanceId }
  /** Vehicle: a non-wheel part reaches the ground plane (e.g. a 40T gear below the wheel rim). */
  | { readonly kind: 'groundContact'; readonly instances: readonly InstanceId[] };

/** Mutable, reused buffer; read in useFrame, never stored in React state. */
export interface SimFrame {
  readonly time: number;
  readonly angle: Float32Array;
  readonly groupIndexOf: Readonly<Record<InstanceId, number>>;
  readonly rootOffset: Vec3;
  /** Scenario animations (e.g. frame shear): world poses that replace an instance's rest pose. */
  readonly overrides: Readonly<Record<InstanceId, Pose>>;
  /** Scenario-drawn extras that are not catalog parts (rope, rubber band, load), in assembly space. */
  readonly visuals: readonly SimVisual[];
}

/**
 * Non-part scenario visuals (Stage 3, A01-9). Coordinates are assembly space (the scene adds the
 * root lift / vehicle offset). Rope and band are polylines; a load is a cup/box hanging at `position`.
 */
export type SimVisual =
  | { readonly kind: 'rope'; readonly id: string; readonly points: readonly Vec3[] }
  | { readonly kind: 'band'; readonly id: string; readonly points: readonly Vec3[]; /** 0 = slack … 1 = fully wound */ readonly tension: number }
  | { readonly kind: 'load'; readonly id: string; readonly position: Vec3; readonly size: number; readonly mass: number }
  /** A thin box (e.g. a flat follower foot), axis-aligned in assembly space; `size` = full extents. */
  | { readonly kind: 'plate'; readonly id: string; readonly position: Vec3; readonly size: Vec3 };

/** A teacher-adjustable input the UI may render as a slider (e.g. crank speed in rpm). */
export interface SimInputSpec {
  readonly id: string;
  readonly target: InstanceId;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
}

export type SimBuildResult = { readonly ok: true } | { readonly ok: false; readonly warning: SimWarning };

export interface Simulation {
  readonly kind: 'kinematic' | 'physics';
  readonly scenarioId: string;
  readonly status: SimStatus;
  /** Adjustable inputs found by the last build (drivers). */
  readonly inputs: readonly SimInputSpec[];
  build(state: AssemblyState, catalog: PartCatalog, inputs: readonly SimInput[]): SimBuildResult;
  start(): void;
  pause(): void;
  stop(): void;
  reset(): void;
  /** Seconds; caller clamps dt ≤ 1/20 s. */
  step(dt: number): void;
  setInput(id: string, value: number): void;
  /** Teacher slow motion, 0.1..2. */
  setTimeScale(scale: number): void;
  frame(): SimFrame;
  outputs(): SimOutputs;
  on(type: 'status', fn: (s: SimStatus) => void): () => void;
  on(type: 'warning', fn: (w: SimWarning) => void): () => void;
}
