import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { LABEL_PART } from './specimen-anchors';

/** Shared procedural-specimen building blocks (insect, spider, bean, fish, bird). */
export type V = readonly [number, number, number];
export const UNIT_SPHERE = new SphereGeometry(1, 24, 16);
export const UNIT_CYL = new CylinderGeometry(1, 1, 1, 10, 1);
export const UNIT_CONE = new ConeGeometry(1, 1, 10);
export const UNIT_BOX = new BoxGeometry(1, 1, 1);
const _up = new Vector3(0, 1, 0);

export function material(color: string, opts: { opacity?: number; roughness?: number } = {}): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    ...(opts.opacity !== undefined ? { transparent: true, opacity: opts.opacity, depthWrite: false } : {}),
  });
}

export function ellipsoid(name: string, c: V, r: V, color: string): Mesh {
  const m = new Mesh(UNIT_SPHERE, material(color));
  m.name = name;
  m.position.set(...c);
  m.scale.set(...r);
  return m;
}

/** A tube from a to b (radius r) with a joint ball at b. */
export function segment(a: V, b: V, r: number, color: string, ball = true): Mesh[] {
  const va = new Vector3(...a);
  const vb = new Vector3(...b);
  const len = va.distanceTo(vb);
  const m = new Mesh(UNIT_CYL, material(color));
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.copy(new Quaternion().setFromUnitVectors(_up, vb.clone().sub(va).normalize()));
  m.scale.set(r, len, r);
  if (!ball) return [m];
  const j = new Mesh(UNIT_SPHERE, material(color));
  j.position.copy(vb);
  j.scale.setScalar(r * 1.15);
  return [m, j];
}

/** A jointed limb through the given points, as a named group. */
export function limb(name: string, pts: readonly V[], radii: readonly number[], color: string): Group {
  const g = new Group();
  g.name = name;
  for (let i = 0; i + 1 < pts.length; i++) g.add(...segment(pts[i]!, pts[i + 1]!, radii[i] ?? radii.at(-1)!, color, i + 2 < pts.length));
  // Label point: the first tube (antenna scape / upper femur, just off the body).
  g.userData[LABEL_PART] = g.children[0];
  return g;
}

export const add3 = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function group(name: string, children: readonly (Mesh | Group)[]): Group {
  const g = new Group();
  g.name = name;
  if (children.length) g.add(...children);
  return g;
}
