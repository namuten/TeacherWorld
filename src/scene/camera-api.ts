import type { CameraControls } from '@react-three/drei';
import { Vector3, type Sphere } from 'three';
import type { CameraPresetId, InstanceId } from '@/contracts';
import { CAMERA_PRESETS } from './camera-presets';
import type { WorkspaceCameraApi } from './types';

/** The camera-controls subset the camera API drives. */
export type CameraControlsLike = Pick<CameraControls, 'setLookAt' | 'rotate' | 'dolly' | 'fitToSphere' | 'distance' | 'getPosition' | 'getTarget'>;

export type LastView = { readonly preset: CameraPresetId } | { readonly focus: InstanceId | readonly string[] } | null;

export interface CameraApiDeps {
  readonly controls: () => CameraControlsLike | null;
  /** Requests a frame (frameloop="demand"). */
  readonly invalidate: () => void;
  readonly animate: boolean;
  readonly fovDeg: number;
  /** Viewport aspect (w/h); portrait viewports fit by the horizontal FOV. Default 1 (vertical). */
  readonly aspect?: () => number;
  /** Bounding sphere of the given parts (all when omitted), in world space. */
  readonly sphereOf: (ids?: readonly InstanceId[]) => Sphere;
  /** Focus set for a target: instance → part + one-hop neighbours; anchors → named parts. */
  readonly focusSet: (target: InstanceId | readonly string[]) => InstanceId[];
  readonly stepPreset: () => CameraPresetId | undefined;
  readonly setLastView: (v: LastView) => void;
  /**
   * Optional exact framing along a view direction (`back` = target → camera, unit). When given,
   * presets and focus use it instead of the bounding-sphere fit (specimen box fit).
   */
  readonly fitView?: (ids: readonly InstanceId[] | undefined, back: Vector3) => { readonly target: Vector3; readonly distance: number } | null;
}

/** Camera distance that fits a sphere (same rule as camera-controls fitToSphere). */
export function fitDistance(radius: number, fovDeg: number, aspect: number): number {
  const v = (fovDeg * Math.PI) / 180;
  const h = 2 * Math.atan(Math.tan(v / 2) * aspect);
  return radius / Math.sin((aspect >= 1 ? v : h) / 2);
}

/**
 * Workspace camera API (A01-10). Every operation requests a frame afterwards: with reduced motion
 * (animate = false) camera-controls applies the change on its next update() but fires no
 * transition event, so under the demand frameloop nothing would repaint (QA S4 #2). One frame is
 * enough — once drei's controls update, their own 'update' listener keeps invalidating while a
 * transition runs.
 */
export function createCameraApi(d: CameraApiDeps): WorkspaceCameraApi {
  const run = (op: (c: CameraControlsLike) => unknown) => {
    const c = d.controls();
    if (!c) return;
    void op(c);
    d.invalidate();
  };
  const lookAlong = (ids: readonly InstanceId[] | undefined, back: Vector3): boolean => {
    const f = d.fitView?.(ids, back);
    if (!f) return false;
    const eye = f.target.clone().addScaledVector(back, f.distance);
    run((c) => c.setLookAt(eye.x, eye.y, eye.z, f.target.x, f.target.y, f.target.z, d.animate));
    return true;
  };
  const setPreset = (id: CameraPresetId) => {
    d.setLastView({ preset: id });
    const p = CAMERA_PRESETS[id];
    if (lookAlong(undefined, new Vector3(...p.position).sub(new Vector3(...p.target)).normalize())) return;
    const s = d.sphereOf();
    const dir = new Vector3(...p.position).sub(new Vector3(...p.target)).normalize();
    const dist = fitDistance(s.radius, d.fovDeg, d.aspect?.() ?? 1) * 1.05;
    const eye = s.center.clone().addScaledVector(dir, dist);
    run((c) => c.setLookAt(eye.x, eye.y, eye.z, s.center.x, s.center.y, s.center.z, d.animate));
  };
  return {
    setPreset,
    // Reset returns to the step's own view (UI guide §4), else overview.
    reset: () => setPreset(d.stepPreset() ?? 'overview'),
    rotateBy(rad) {
      d.setLastView(null);
      run((c) => c.rotate(rad, 0, d.animate));
    },
    zoomBy(f) {
      d.setLastView(null);
      run((c) => c.dolly(c.distance * (1 - 1 / f), d.animate));
    },
    focus(target) {
      const ids = d.focusSet(target);
      if (!ids.length) return;
      d.setLastView({ focus: target });
      // Keep the current view direction (azimuth / elevation); only the framing changes.
      const c = d.controls();
      if (c && d.fitView) {
        const back = c.getPosition(new Vector3()).sub(c.getTarget(new Vector3()));
        if (back.lengthSq() > 1e-9 && lookAlong(ids, back.normalize())) return;
      }
      run((cc) => cc.fitToSphere(d.sphereOf(ids), d.animate));
    },
  };
}
