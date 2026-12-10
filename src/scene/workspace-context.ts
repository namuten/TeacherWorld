import { createContext, useContext } from 'react';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { AnchorId, WorkspaceApi } from './types';

export interface AnchorScreen {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}

/** Screen rectangle in CSS px relative to the canvas. */
export interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Anchors requested by DOM callouts (ref-counted) and their projected screen positions. */
export interface AnchorState {
  readonly requested: Readonly<Record<AnchorId, number>>;
  readonly positions: Readonly<Record<AnchorId, AnchorScreen>>;
  /** Subscribers of useSpecimenScreenRect (ref count); the specimen projector only works when > 0. */
  readonly rectRequested: number;
  /** Projected specimen AABB (SpecimenWorkspace only); null elsewhere. */
  readonly specimenRect: ScreenRect | null;
}

export function createAnchorStore(): StoreApi<AnchorState> {
  return createStore<AnchorState>()(() => ({ requested: {}, positions: {}, rectRequested: 0, specimenRect: null }));
}

export interface WorkspaceApiSlot {
  readonly api: WorkspaceApi | null;
  readonly setApi: (api: WorkspaceApi | null) => void;
  readonly anchors: StoreApi<AnchorState>;
}

export const WorkspaceApiContext = createContext<WorkspaceApiSlot | null>(null);

/** Current workspace API inside a <WorkspaceProvider>, or null before the canvas is ready. */
export function useWorkspaceApi(): WorkspaceApi | null {
  return useContext(WorkspaceApiContext)?.api ?? null;
}
