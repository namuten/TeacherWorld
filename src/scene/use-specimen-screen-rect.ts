import { useContext, useEffect } from 'react';
import { useStore } from 'zustand';
import { createAnchorStore, WorkspaceApiContext, type ScreenRect } from './workspace-context';

const fallback = createAnchorStore();

/**
 * Projected bounding box of the whole specimen (all 8 AABB corners) in CSS px relative to the
 * canvas — the same space as useAnchorScreenPosition — updated when the camera or layout changes.
 * For placing hotspot callouts off the body. Use inside <WorkspaceProvider> with a mounted
 * SpecimenWorkspace; null until projected (and always null for the Making workspace).
 */
export function useSpecimenScreenRect(): ScreenRect | null {
  const store = useContext(WorkspaceApiContext)?.anchors ?? fallback;
  useEffect(() => {
    store.setState((s) => ({ rectRequested: s.rectRequested + 1 }));
    return () => store.setState((s) => ({ rectRequested: Math.max(0, s.rectRequested - 1) }));
  }, [store]);
  return useStore(store, (s) => s.specimenRect);
}
