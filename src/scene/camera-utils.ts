import type { InstanceId } from '@/contracts';
import type { AssemblyState } from '@/engine';

/** Minimum framing radius (U) for focus: a lone pin is not framed at absurdly close zoom. */
export const FOCUS_MIN_RADIUS = 3;

/**
 * Focus set for `camera.focus(instanceId)`: the part plus its one-hop neighbours (every part it
 * shares a connection with), in assembly order. Unknown ids are dropped.
 */
export function focusIds(state: AssemblyState, ids: readonly InstanceId[]): InstanceId[] {
  const want = new Set(ids.filter((id) => state.instances[id]));
  if (!want.size) return [];
  const out = new Set(want);
  for (const c of Object.values(state.connections)) {
    if (want.has(c.male.instance)) out.add(c.female.instance);
    if (want.has(c.female.instance)) out.add(c.male.instance);
  }
  return state.order.filter((id) => out.has(id));
}

/** Debounce before re-fitting the camera after a container resize (ms). */
export const RESIZE_REFIT_MS = 200;

/**
 * Resize refit (A01-10): debounces size changes, then calls `refit` unless the user is orbiting
 * right now (`isOrbiting`). The first observer callback (initial size) is ignored.
 */
export function createResizeRefit(refit: () => void, isOrbiting: () => boolean, delay = RESIZE_REFIT_MS) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let first = true;
  return {
    resized() {
      if (first) {
        first = false;
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!isOrbiting()) refit();
      }, delay);
    },
    dispose() {
      clearTimeout(timer);
    },
  };
}
