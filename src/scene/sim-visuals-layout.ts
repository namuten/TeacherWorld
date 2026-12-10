import type { Group, Mesh } from 'three';
import { BoxGeometry, CylinderGeometry, Mesh as ThreeMesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '@/contracts';
import type { SimVisual } from '@/engine';

const ROPE = new MeshStandardMaterial({ color: '#b08850', roughness: 0.9 });
/** Purple: not a kit part colour, so the band never blends into a red / yellow / blue beam (QA S3 #4). */
const BAND = new MeshStandardMaterial({ color: '#8e44d6', roughness: 0.6 });
const PLATE = new MeshStandardMaterial({ color: '#e8e2d0', roughness: 0.7 });
const LOAD = new MeshStandardMaterial({ color: '#6b7a8f', roughness: 0.5, metalness: 0.2 });
/** Unit cylinder along +Y, scaled per segment. */
const SEGMENT = new CylinderGeometry(1, 1, 1, 8, 1);
/** Open-topped cup for loads (radius 1, height 1). */
const CUP = new CylinderGeometry(1, 0.85, 1, 16, 1, true);
/** Unit box, scaled to a plate's extents. */
const BOX = new BoxGeometry(1, 1, 1);

const ROPE_RADIUS = 0.06;
const _a = new Vector3();
const _b = new Vector3();
const _up = new Vector3(0, 1, 0);
const _q = new Quaternion();

/** Places a pooled unit cylinder between a and b. */
function placeSegment(m: Mesh, a: Vec3, b: Vec3, r: number): void {
  _a.set(a[0], a[1], a[2]);
  _b.set(b[0], b[1], b[2]);
  const len = _a.distanceTo(_b);
  m.visible = len > 1e-6;
  if (!m.visible) return;
  m.position.copy(_a).add(_b).multiplyScalar(0.5);
  _q.setFromUnitVectors(_up, _b.sub(_a).normalize());
  m.quaternion.copy(_q);
  m.scale.set(r, len, r);
}

/** Tube radius: rope is thin; a band thickens as it is wound tighter. */
const radiusOf = (v: Extract<SimVisual, { points: unknown }>): number => (v.kind === 'band' ? 0.05 + 0.07 * v.tension : ROPE_RADIUS);

export interface Pool {
  readonly segments: Mesh[];
  readonly cups: Mesh[];
  readonly plates: Mesh[];
}

/** Takes (or creates) pooled mesh #i. */
function pooled(list: Mesh[], i: number, parent: Group, geometry: CylinderGeometry | BoxGeometry, material: MeshStandardMaterial, name: string): Mesh {
  let m = list[i];
  if (!m) {
    m = new ThreeMesh(geometry, material);
    m.name = name;
    list.push(m);
    parent.add(m);
  }
  m.material = material;
  m.visible = true;
  return m;
}

/** Lays out the pool for one frame's visuals; returns how many segments / cups / plates are in use. */
export function layoutVisuals(visuals: readonly SimVisual[], pool: Pool, parent: Group): { segments: number; cups: number; plates: number } {
  let s = 0;
  let c = 0;
  let pl = 0;
  const plates = pool.plates;
  for (const v of visuals) {
    if (v.kind === 'plate') {
      const m = pooled(plates, pl++, parent, BOX, PLATE, 'sim-plate');
      m.position.set(v.position[0], v.position[1], v.position[2]);
      m.scale.set(v.size[0], v.size[1], v.size[2]);
      continue;
    }
    if (v.kind === 'load') {
      const m = pooled(pool.cups, c++, parent, CUP, LOAD, 'sim-load');
      m.position.set(v.position[0], v.position[1], v.position[2]);
      m.scale.set(0.5 * v.size, v.size, 0.5 * v.size);
      continue;
    }
    const mat = v.kind === 'band' ? BAND : ROPE;
    for (let i = 0; i + 1 < v.points.length; i++) placeSegment(pooled(pool.segments, s++, parent, SEGMENT, mat, `sim-${v.kind}`), v.points[i]!, v.points[i + 1]!, radiusOf(v));
  }
  for (let i = s; i < pool.segments.length; i++) pool.segments[i]!.visible = false;
  for (let i = c; i < pool.cups.length; i++) pool.cups[i]!.visible = false;
  for (let i = pl; i < plates.length; i++) plates[i]!.visible = false;
  return { segments: s, cups: c, plates: pl };
}

