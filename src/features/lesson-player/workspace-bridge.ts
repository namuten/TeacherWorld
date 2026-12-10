/**
 * Imperative handle the teacher controls use to reach the 3D workspace (scene-side reset, solution
 * ghost, solution playback). Set by WorkspaceHost when <Workspace> is ready; null otherwise.
 */
import type { CameraPresetId } from '@/scene';

export interface WorkspaceControls {
  /** Camera preset (A01-10 `camera.setPreset`), from the ControlDock camera menu. */
  setPreset: (id: CameraPresetId) => void;
  /** Frames the step's highlighted parts (`camera.focus`); false when the step has none. */
  focusStep: () => boolean;
  resetToStepStart: () => void;
  showGhost: (on: boolean) => void;
  playSolution: () => void;
}
export const workspaceBridge: { current: WorkspaceControls | null } = { current: null };
