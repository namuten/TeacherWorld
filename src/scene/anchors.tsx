import { useFrame, useThree } from '@react-three/fiber';
import { useContext, type RefObject } from 'react';
import type { Group} from 'three';
import { Vector3 } from 'three';
import type { AssemblyEngine } from '@/engine';
import { WorkspaceApiContext, type AnchorScreen } from './workspace-context';

const _v = new Vector3();

/** Projects requested anchors to screen space on rendered frames (frameloop demand: only on change). */
export function AnchorProjector({ engine, rootRef }: { engine: AssemblyEngine; rootRef: RefObject<Group | null> }) {
  const store = useContext(WorkspaceApiContext)?.anchors;
  const { camera, size } = useThree();
  useFrame(() => {
    if (!store) return;
    const { requested, positions } = store.getState();
    const ids = Object.keys(requested);
    if (!ids.length) return;
    const next: Record<string, AnchorScreen> = {};
    let changed = false;
    const lift = rootRef.current?.position ?? new Vector3();
    for (const id of ids) {
      const [inst, port] = id.split('.');
      const pose = engine.store.getState().assembly.instances[inst!]?.pose;
      const p = port ? engine.portWorldPose({ instance: inst!, port })?.position : pose?.position;
      if (!p) continue;
      _v.set(p[0], p[1], p[2]).add(lift).project(camera);
      const s = { x: Math.round(((_v.x + 1) / 2) * size.width), y: Math.round(((1 - _v.y) / 2) * size.height), visible: _v.z < 1 && Math.abs(_v.x) <= 1 && Math.abs(_v.y) <= 1 };
      next[id] = s;
      const old = positions[id];
      if (!old || old.x !== s.x || old.y !== s.y || old.visible !== s.visible) changed = true;
    }
    if (changed) store.setState({ positions: next });
  });
  return null;
}
