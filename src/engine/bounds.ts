import type { InstanceId, PartCatalog, Vec3 } from '@/contracts';
import { indexCatalog } from './catalog-index';
import { instanceObbs } from './collision';
import type { AssemblyState } from './types';

export interface Bounds {
  readonly min: Vec3;
  readonly max: Vec3;
}

/** World AABB of the given instances (default: all), from their colliders; null when empty. */
export function assemblyBounds(state: AssemblyState, catalog: PartCatalog, ids?: readonly InstanceId[]): Bounds | null {
  const idx = indexCatalog(catalog);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const id of ids ?? state.order) {
    const inst = state.instances[id];
    if (!inst) continue;
    for (const o of instanceObbs(idx, inst.partId, inst.pose, 0)) {
      for (let k = 0; k < 3; k++) {
        const ext = o.axes.reduce((s, ax, i) => s + o.half[i]! * Math.abs(ax[k]!), 0);
        min[k] = Math.min(min[k]!, o.center[k]! - ext);
        max[k] = Math.max(max[k]!, o.center[k]! + ext);
      }
    }
  }
  if (min[0] === Infinity) return null;
  return { min: [min[0]!, min[1]!, min[2]!], max: [max[0]!, max[1]!, max[2]!] };
}
