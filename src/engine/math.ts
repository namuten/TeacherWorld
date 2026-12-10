import type { Pose, Quat, Vec3 } from '@/contracts';

/**
 * Tuple math (docs/simulation-contract.md §2). Engine never imports three.
 * Quaternions are [x, y, z, w]; all functions are pure and allocate new tuples.
 */
export const IDENTITY_QUAT: Quat = [0, 0, 0, 1];
export const EPS_POS = 1e-3;
export const EPS_DOT = 1e-3;
export const EPS_GEAR = 0.05;

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));
export function normalize(a: Vec3): Vec3 {
  const l = length(a);
  return l < 1e-12 ? [0, 0, 0] : scale(a, 1 / l);
}
export const negate = (a: Vec3): Vec3 => [-a[0], -a[1], -a[2]];

/** Rounds away float noise (1e-9) so serialized poses stay stable across replays. */
export function clean(n: number): number {
  const r = Math.round(n * 1e9) / 1e9;
  return Object.is(r, -0) ? 0 : r;
}
export const cleanVec = (a: Vec3): Vec3 => [clean(a[0]), clean(a[1]), clean(a[2])];

export function quatMul(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export const quatConj = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];

export function quatNormalize(q: Quat): Quat {
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  if (l < 1e-12) return IDENTITY_QUAT;
  // Canonical sign (w ≥ 0) so equal rotations serialize identically.
  const s = q[3] < 0 ? -1 / l : 1 / l;
  return [clean(q[0] * s), clean(q[1] * s), clean(q[2] * s), clean(q[3] * s)];
}

export function quatFromAxisAngle(axis: Vec3, angle: number): Quat {
  const n = normalize(axis);
  const s = Math.sin(angle / 2);
  return [n[0] * s, n[1] * s, n[2] * s, Math.cos(angle / 2)];
}

export function rotate(q: Quat, v: Vec3): Vec3 {
  const u: Vec3 = [q[0], q[1], q[2]];
  const w = q[3];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, w)), cross(u, t));
}

/** Any unit vector perpendicular to `a`. */
export function perpendicular(a: Vec3): Vec3 {
  const ref: Vec3 = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  return normalize(cross(a, ref));
}

/** Shortest-arc rotation taking unit vector `from` onto unit vector `to`. */
export function quatFromUnitVectors(from: Vec3, to: Vec3): Quat {
  const d = dot(from, to);
  if (d > 1 - 1e-9) return IDENTITY_QUAT;
  if (d < -1 + 1e-9) return quatFromAxisAngle(perpendicular(from), Math.PI);
  const c = cross(from, to);
  return quatNormalize([c[0], c[1], c[2], 1 + d]);
}

export const parallel = (a: Vec3, b: Vec3, eps = EPS_DOT): boolean => dot(a, b) >= 1 - eps;

/** Applies a rigid transform "rotate by q about `pivot`, then move `pivot` to `target`". */
export function transformPose(pose: Pose, q: Quat, pivot: Vec3, target: Vec3): Pose {
  return {
    position: cleanVec(add(target, rotate(q, sub(pose.position, pivot)))),
    rotation: quatNormalize(quatMul(q, pose.rotation)),
  };
}

export function localToWorld(pose: Pose, p: Vec3): Vec3 {
  return add(pose.position, rotate(pose.rotation, p));
}

/** Signed angle from a to b around unit axis k (both projected onto the plane ⟂ k). */
export function signedAngle(a: Vec3, b: Vec3, k: Vec3): number {
  const pa = sub(a, scale(k, dot(a, k)));
  const pb = sub(b, scale(k, dot(b, k)));
  return Math.atan2(dot(k, cross(pa, pb)), dot(pa, pb));
}

/** Gear pitch radius in U: teeth / 16. */
export function gearPitchRadius(teeth: number): number {
  return teeth / 16;
}

/** Center distance in U at which two spur gears mesh. */
export function gearMeshDistance(teethA: number, teethB: number): number {
  return gearPitchRadius(teethA) + gearPitchRadius(teethB);
}
