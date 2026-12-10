import type { CameraPresetId, CommandError, EngineCommand, InstanceId, PartId, SavedAssembly } from '@/contracts';
import type { AssemblyEngine, SimStatus, Simulation } from '@/engine';

/** "<instanceId>" | "<instanceId>.<portId>" | "<hotspotId>" — resolved by the scene. */
export type AnchorId = string;

export type WorkspaceInteraction = 'full' | 'view-only' | 'locked';

/**
 * Per-step view configuration the scene needs. Features map the content-loader's compiled step
 * onto this shape (scene may not import content-loader; architecture §2).
 */
export interface WorkspaceStepView {
  readonly stepId: string;
  readonly cameraPreset?: CameraPresetId;
  readonly tray?: readonly { readonly partId: PartId; readonly qty?: number }[];
  readonly highlights?: readonly AnchorId[];
  readonly focus?: readonly AnchorId[];
  /** Step start state (compiled): used by resetToStepStart and playSolution. */
  readonly start?: SavedAssembly;
  /** Step end state (compiled): drawn translucent by showGhost(true). */
  readonly end?: SavedAssembly;
  /** Reference build commands (compiled): animated by playSolution. */
  readonly solution?: readonly EngineCommand[];
}

export type WorkspaceEvent =
  | { readonly type: 'ready' }
  | { readonly type: 'loadError'; readonly message: string }
  | { readonly type: 'webglUnavailable' }
  | { readonly type: 'webglContextLost' }
  | { readonly type: 'webglContextRestored' }
  | { readonly type: 'partPlaced'; readonly partId: PartId; readonly instanceId: InstanceId }
  | { readonly type: 'connectionMade'; readonly connectionId: string }
  | { readonly type: 'invalidAction'; readonly reason: CommandError }
  | { readonly type: 'goalProgress'; readonly done: number; readonly total: number }
  | { readonly type: 'goalSatisfied' }
  | { readonly type: 'simState'; readonly state: SimStatus }
  /** Stage 2: the selected part changed (drives A02's touch toolbar). */
  | { readonly type: 'selectionChanged'; readonly instanceId: InstanceId | null }
  /** Stage 2: tray placement started/ended (true while a part follows the pointer). */
  | { readonly type: 'placementChanged'; readonly partId: PartId | null }
  /**
   * Stage 4: the quality level in effect. Emitted on mount and whenever it changes (auto → low after
   * measuring `fps` over animating frames). `setting` is the prop value.
   */
  | { readonly type: 'qualityResolved'; readonly setting: 'auto' | 'low' | 'high'; readonly quality: 'low' | 'high'; readonly fps?: number };

/** A scene key routed through the features keyboard dispatcher (architecture §6). */
export interface SceneKeyBinding {
  /** KeyboardEvent.key, lower-cased for letters: 'q' 'e' '[' ']' 'delete' 'backspace' 'z'. */
  readonly key: string;
  /** Must match exactly; undefined = false. */
  readonly shift?: boolean;
  /** Ctrl or Cmd. */
  readonly mod?: boolean;
  /** Allow auto-repeat (default false). */
  readonly repeat?: boolean;
  readonly run: (e: KeyboardEvent) => void;
}

/** Registers bindings with the dispatcher; returns unregister. */
export type KeyRegistrar = (bindings: readonly SceneKeyBinding[]) => () => void;

export interface WorkspaceProps {
  readonly engine: AssemblyEngine;
  readonly simulation?: Simulation;
  readonly step: WorkspaceStepView | null;
  readonly interaction: WorkspaceInteraction;
  /** 3D quality (A01-10): low/high → DPR, antialias, shadows; auto starts high, may drop to low once. */
  readonly quality?: 'auto' | 'low' | 'high';
  readonly reducedMotion?: boolean;
  /** Projector/high-contrast setting (Stage 1 amendment): stronger grid lines. Default 'normal'. */
  readonly contrast?: 'normal' | 'high';
  readonly onEvent?: (e: WorkspaceEvent) => void;
  /** Scene keys go through the features dispatcher; the scene adds no global key listeners. */
  readonly registerKeys?: KeyRegistrar;
  readonly className?: string;
}

export interface ScriptPlayback {
  readonly done: Promise<void>;
  pause(): void;
  resume(): void;
  skipToEnd(): void;
  cancel(): void;
}

export interface WorkspaceCameraApi {
  setPreset(id: CameraPresetId): void;
  reset(): void;
  /** Azimuth orbit in radians (Q/E keys). */
  rotateBy(rad: number): void;
  /** f > 1 zooms in. */
  zoomBy(f: number): void;
  /**
   * Frames a part and its one-hop neighbours (an InstanceId), or the parts named by anchors.
   * Keeps the current view direction (azimuth); animated unless reduced motion.
   */
  focus(target: InstanceId | readonly AnchorId[]): void;
}

export interface PlacementOptions {
  readonly pointerId?: number;
  readonly clientX?: number;
  readonly clientY?: number;
  readonly pointerType?: string;
}

export interface WorkspaceApi {
  resetToStepStart(): void;
  playSolution(opts?: { readonly speed?: number }): ScriptPlayback;
  showGhost(on: boolean): void;
  /**
   * Start placing a tray part. Without `pointerId` it is tap-to-place (the next tap on the canvas
   * places it). With `pointerId` (tray drag hand-off) the ghost follows that pointer and drops on
   * its pointerup; releasing outside the canvas cancels. `clientX/clientY` seed the ghost position.
   */
  beginPlacement(partId: PartId, opts?: PlacementOptions): void;
  cancelPlacement(): void;
  readonly camera: WorkspaceCameraApi;
  /** Stage 2 toolbar actions on the selected part (or the part being placed). */
  rotateSelection(axis: 'x' | 'y', dir: 1 | -1): void;
  detachSelection(): void;
  deleteSelection(): void;
  select(instanceId: InstanceId | null): void;
  highlight(anchors: readonly AnchorId[], style?: 'pulse' | 'outline'): void;
  clearHighlights(): void;
  screenshot(): Promise<Blob>;
}
