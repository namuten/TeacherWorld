import { useMemo, useState, type ReactNode } from 'react';
import type { WorkspaceApi } from './types';
import { createAnchorStore, WorkspaceApiContext } from './workspace-context';

/**
 * Wrap the lesson player so panels outside the canvas can reach the WorkspaceApi via
 * useWorkspaceApi() and anchor positions via useAnchorScreenPosition(). No three.js import.
 */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [api, setApi] = useState<WorkspaceApi | null>(null);
  const [anchors] = useState(createAnchorStore);
  const slot = useMemo(() => ({ api, setApi, anchors }), [api, anchors]);
  return <WorkspaceApiContext value={slot}>{children}</WorkspaceApiContext>;
}
