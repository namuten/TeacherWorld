import { useContext, useEffect } from 'react';
import { useStore } from 'zustand';
import { createAnchorStore, WorkspaceApiContext, type AnchorScreen } from './workspace-context';
import type { AnchorId } from './types';

const fallback = createAnchorStore();

/**
 * Screen position (CSS px relative to the canvas) of an anchor for DOM callouts:
 * "<instanceId>" or "<instanceId>.<portId>". null until projected or when unknown.
 */
export function useAnchorScreenPosition(id: AnchorId): AnchorScreen | null {
  const store = useContext(WorkspaceApiContext)?.anchors ?? fallback;
  useEffect(() => {
    store.setState((s) => ({ requested: { ...s.requested, [id]: (s.requested[id] ?? 0) + 1 } }));
    return () =>
      store.setState((s) => {
        const n = (s.requested[id] ?? 1) - 1;
        const requested = { ...s.requested };
        if (n <= 0) delete requested[id];
        else requested[id] = n;
        return { requested };
      });
  }, [store, id]);
  return useStore(store, (s) => s.positions[id] ?? null);
}
