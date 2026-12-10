import { createStore, type StoreApi } from 'zustand/vanilla';
import type { InstanceId, PartId, Pose, Quat } from '@/contracts';

export type GhostStatus = 'snap' | 'free' | 'blocked';

/** A pose preview: tray placement (partId) or a dragged cluster (ids with poses). */
export interface Preview {
  readonly parts: readonly { readonly id: string; readonly partId: PartId; readonly pose: Pose }[];
  readonly status: GhostStatus;
}

/** Scene-local UI state (per Workspace). Not assembly state: never enters undo history. */
export interface SceneState {
  readonly selection: InstanceId | null;
  /** `pointerId` set = drag hand-off from the tray (follow that pointer, drop on its pointerup). */
  readonly placement: { readonly partId: PartId; readonly rotation: Quat; readonly pointerId?: number } | null;
  readonly preview: Preview | null;
  readonly dragging: boolean;
  readonly highlights: readonly string[];
  readonly highlightStyle: 'pulse' | 'outline';
  readonly showTarget: boolean;
  /** Last known client position handed over from outside the canvas (tray drag hand-off). */
  readonly pointerHint: { readonly x: number; readonly y: number; readonly touch: boolean } | null;
}

export type SceneStore = StoreApi<SceneState>;

export function createSceneStore(): SceneStore {
  return createStore<SceneState>()(() => ({
    selection: null,
    placement: null,
    preview: null,
    dragging: false,
    highlights: [],
    highlightStyle: 'pulse',
    showTarget: false,
    pointerHint: null,
  }));
}
