import type { BufferGeometry} from 'three';
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, RingGeometry, Shape, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GeometryRef, PartDefinition } from '@/contracts';

/**
 * Procedural part geometry (ADR-08). One cached BufferGeometry per (primitive, params); local frames
 * match the catalog (hubs/holes along Z, beams along +X from hole-1). Dark details (holes, tyres)
 * use vertex colours so each part is one draw call.
 */
const cache = new Map<string, BufferGeometry>();

const SHADE_BODY = 1;
const SHADE_DARK = 0.32;

function shade(g: BufferGeometry, s: number): BufferGeometry {
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new Float32BufferAttribute(new Array<number>(n * 3).fill(s), 3));
  return g;
}

/** Cylinder along Z centred at (x, y, z). */
function cylZ(r: number, len: number, x: number, y: number, z: number, seg = 20): BufferGeometry {
  const g = new CylinderGeometry(r, r, len, seg).toNonIndexed();
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Cylinder along Y centred at (x, y, z). */
function cylY(r: number, len: number, x: number, y: number, z: number, seg = 14): BufferGeometry {
  const g = new CylinderGeometry(r, r, len, seg).toNonIndexed();
  g.translate(x, y, z);
  return g;
}

/** Beam along +X from hole-1; `slot` = a vertical through-hole replacing the middle hole (follower guide). */
function beam(holes: number, slot = false): BufferGeometry {
  const body = shade(new BoxGeometry(holes, 0.9, 0.9).toNonIndexed(), SHADE_BODY);
  body.translate((holes - 1) / 2, 0, 0);
  const mid = (holes - 1) / 2;
  const rings = Array.from({ length: holes }, (_, i) =>
    slot && i === mid ? shade(cylY(0.3, 0.92, i, 0, 0), SHADE_DARK) : shade(cylZ(0.28, 0.92, i, 0, 0, 14), SHADE_DARK),
  );
  return merge([body, ...rings]);
}

/** Pin / weight / hook pin: shaft along −Z from the origin, optional weight head or hook behind it. */
function pinLike(len: number, head: number, headLen: number, hook: boolean): BufferGeometry {
  const parts = [shade(cylZ(0.2, len, 0, 0, -len / 2, 12), SHADE_BODY), shade(cylZ(0.27, 0.12, 0, 0, -Math.min(1, len), 12), SHADE_DARK)];
  if (head > 0) parts.push(shade(cylZ(head, headLen, 0, 0, headLen / 2, 20), SHADE_BODY));
  if (hook) {
    const ring = new TorusGeometry(0.25, 0.07, 6, 14, Math.PI * 1.5).toNonIndexed();
    ring.translate(0, 0.3, 0.35);
    parts.push(shade(ring, SHADE_DARK), shade(cylZ(0.2, 0.35, 0, 0, 0.17, 10), SHADE_BODY));
  }
  return merge(parts);
}

/** Pulley / drum / cam disc: body cylinder, optional rope flanges, hub marks at x = 0..hubs−1. */
function pulley(radius: number, thickness: number, flange: number, hubs: number): BufferGeometry {
  const parts = [shade(cylZ(radius, thickness, 0, 0, 0, 28), SHADE_BODY)];
  if (flange > radius) {
    for (const z of [-1, 1]) parts.push(shade(cylZ(flange, 0.12, 0, 0, (z * (thickness - 0.12)) / 2, 28), SHADE_BODY));
  }
  for (let i = 0; i < Math.max(1, hubs); i++) parts.push(shade(cylZ(0.3, thickness + 0.02, i, 0, 0, 12), SHADE_DARK));
  return merge(parts);
}

/** Base plate: flat foot under two raised hole rails (front at z = 0, back at z = −railGap), `rows` holes high. */
function basePlate(width: number, depth: number, railGap: number, rows: number): BufferGeometry {
  const foot = shade(new BoxGeometry(width, 0.5, depth).toNonIndexed(), SHADE_BODY);
  foot.translate((width - 1) / 2, -0.75, -(depth - 1) / 2);
  const rails = [0, -railGap].flatMap((z) => {
    const rail = shade(new BoxGeometry(width, rows - 0.1, 0.9).toNonIndexed(), SHADE_BODY);
    rail.translate((width - 1) / 2, (rows - 1) / 2, z);
    const holes = Array.from({ length: width * rows }, (_, i) => shade(cylZ(0.28, 0.92, i % width, Math.floor(i / width), z, 14), SHADE_DARK));
    return [rail, ...holes];
  });
  return merge([foot, ...rails]);
}

function shaft(len: number, cross: boolean): BufferGeometry {
  if (!cross) return merge([shade(cylZ(0.2, len, 0, 0, -len / 2, 12), SHADE_BODY), shade(cylZ(0.27, 0.12, 0, 0, -1, 12), SHADE_DARK)]);
  const a = shade(new BoxGeometry(0.42, 0.14, len).toNonIndexed(), SHADE_BODY);
  const b = shade(new BoxGeometry(0.14, 0.42, len).toNonIndexed(), SHADE_BODY);
  a.translate(0, 0, -len / 2);
  b.translate(0, 0, -len / 2);
  return merge([a, b]);
}

function gear(teeth: number, thickness: number): BufferGeometry {
  const m = 1 / 8; // module in U: pitch radius = teeth · m / 2 = teeth / 16
  const rp = (teeth * m) / 2;
  const ra = rp + m;
  const rr = rp - 1.25 * m;
  const shape = new Shape();
  const step = (2 * Math.PI) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number][] = [
      [rr, a],
      [rr, a + step * 0.2],
      [ra, a + step * 0.35],
      [ra, a + step * 0.65],
      [rr, a + step * 0.8],
    ];
    pts.forEach(([r, t], k) => (i === 0 && k === 0 ? shape.moveTo(r * Math.cos(t), r * Math.sin(t)) : shape.lineTo(r * Math.cos(t), r * Math.sin(t))));
  }
  shape.closePath();
  const body = shade(new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 }).toNonIndexed(), SHADE_BODY);
  body.translate(0, 0, -thickness / 2);
  const hub = shade(cylZ(Math.min(0.45, rr * 0.6), thickness + 0.04, 0, 0, 0, 16), SHADE_DARK);
  return merge([body, hub]);
}

/** Flat dark ring (inner–outer radius) facing ±Z at depth z. */
function faceRing(inner: number, outer: number, z: number, seg = 40): BufferGeometry {
  const g = new RingGeometry(inner, outer, seg).toNonIndexed();
  if (z < 0) g.rotateY(Math.PI);
  g.translate(0, 0, z);
  return shade(g, SHADE_DARK);
}

/** Flat annulus (inner–outer radius) of thickness `len`, from z0 to z0 + len along Z. */
function annulusZ(inner: number, outer: number, len: number, z0: number): BufferGeometry {
  const shape = new Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const hole = new Path();
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const g = new ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 18 }).toNonIndexed();
  g.translate(0, 0, z0);
  return g;
}

/**
 * MDF drum wheel: two face discs with a darker recessed core between them; crown-hub prongs show in the gap;
 * each face has a rim groove, a hub ring and five slots (layered laser-cut MDF look).
 * `ring` (rear wheel, joins the motor): the +z face is a disc with a centre hole under a wider ring, so the dark
 * core shows through the hole.
 */
function drumWheel(radius: number, width: number, ring = false): BufferGeometry {
  const face = Math.min(0.25, width / 4);
  const core = Math.max(0.5, radius - 0.3);
  const gap = width - 2 * face;
  const top = width / 2 - face; // inner side of the +z face
  const plusFace = ring
    ? [
        shade(annulusZ(radius * 0.32, radius, face / 2, top), SHADE_BODY),
        shade(annulusZ(radius * 0.47, radius, face / 2, top + face / 2), SHADE_BODY),
      ]
    : [shade(cylZ(radius, face, 0, 0, width / 2 - face / 2, 36), SHADE_BODY)];
  const parts = [
    ...plusFace,
    shade(cylZ(radius, face, 0, 0, -width / 2 + face / 2, 36), SHADE_BODY),
    shade(cylZ(core, gap, 0, 0, 0, 28), SHADE_DARK),
    shade(cylZ(0.4, width + 0.02, 0, 0, 0, 14), SHADE_DARK),
  ];
  // Crown-hub prongs: six ribs across the gap, slightly proud of the core.
  for (let i = 0; i < 6; i++) {
    const a = (i * 2 * Math.PI) / 6 + Math.PI / 6;
    const rib = new BoxGeometry(0.22, 0.2, gap).toNonIndexed();
    rib.rotateZ(a);
    rib.translate(Math.cos(a) * (core - 0.05), Math.sin(a) * (core - 0.05), 0);
    parts.push(shade(rib, SHADE_BODY));
  }
  for (const side of [1, -1]) {
    const z = side * (width / 2 + 0.005);
    parts.push(faceRing(radius - 0.22, radius - 0.14, z));
    if (!(ring && side === 1)) parts.push(faceRing(0.55, 0.62, z, 24)); // the hub ring would float over the hole
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5;
      const slot = new BoxGeometry(0.35, 0.12, 0.01).toNonIndexed();
      slot.rotateZ(a);
      slot.translate(Math.cos(a) * radius * 0.55, Math.sin(a) * radius * 0.55, z);
      parts.push(shade(slot, SHADE_DARK));
    }
  }
  return merge(parts);
}

/** Solid RGB vertex colour (for parts drawn in several colours on a white `defaultColor`). */
function paint(g: BufferGeometry, rgb: readonly [number, number, number]): BufferGeometry {
  const n = g.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(rgb, i * 3);
  g.setAttribute('color', new Float32BufferAttribute(c, 3));
  return g;
}

const MOTOR_CAN: readonly [number, number, number] = [0.76, 0.79, 0.82];
const MOTOR_CAP: readonly [number, number, number] = [0.42, 0.45, 0.49];
const MOTOR_WHEEL: readonly [number, number, number] = [0.93, 0.49, 0.17];

/**
 * CR-10 display-only DC motor: origin = mount face; the can sits on +z (outside the plate), the shaft runs along -z and
 * carries the orange wheel centred `wheelAt` U in. No terminals or wires are drawn (polarity is unconfirmed).
 */
function motor(radius: number, length: number, shaft: number, wheelRadius: number, wheelAt: number): BufferGeometry {
  const gap = 0.05;
  return merge([
    paint(cylZ(radius, length, 0, 0, gap + length / 2, 32), MOTOR_CAN),
    paint(cylZ(radius * 0.85, 0.14, 0, 0, gap + length + 0.07, 28), MOTOR_CAP),
    paint(cylZ(radius * 0.35, gap * 2, 0, 0, gap / 2, 18), MOTOR_CAP),
    paint(cylZ(0.08, shaft, 0, 0, -shaft / 2, 10), MOTOR_CAP),
    paint(cylZ(wheelRadius, 0.3, 0, 0, -wheelAt, 24), MOTOR_WHEEL),
  ]);
}

const PLASTIC: readonly [number, number, number] = [0.16, 0.17, 0.2];
const BAY_FLOOR: readonly [number, number, number] = [0.33, 0.36, 0.4];
const METAL: readonly [number, number, number] = [0.76, 0.78, 0.8];
const ROCKER_RED: readonly [number, number, number] = [0.85, 0.27, 0.23];

/** Axis-aligned box of size (w, h, d) centred at (x, y, z), painted one colour. */
function paintedBox(w: number, h: number, d: number, x: number, y: number, z: number, rgb: readonly [number, number, number]): BufferGeometry {
  const g = new BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y, z);
  return paint(g, rgb);
}

/**
 * CR-11 display-only rocker switch: origin = mount face on the plate's outer side. The bezel and red rocker sit on +z
 * (outside), the body runs through the plate along -z, and two pins (owner-confirmed count) stick out at the back.
 * No terminals are labelled and no wires are drawn.
 */
function rockerSwitch(): BufferGeometry {
  const rocker = paintedBox(0.7, 0.45, 0.16, 0, 0, 0, ROCKER_RED);
  rocker.rotateX(0.14);
  rocker.translate(0, 0, 0.2);
  return merge([
    paintedBox(1.0, 0.7, 0.12, 0, 0, 0.06, PLASTIC),
    rocker,
    paintedBox(0.85, 0.55, 0.9, 0, 0, -0.45, PLASTIC),
    paintedBox(0.08, 0.22, 0.35, -0.22, 0, -1.075, METAL),
    paintedBox(0.08, 0.22, 0.35, 0.22, 0, -1.075, METAL),
  ]);
}

/**
 * CR-11 display-only battery holder: two open bays side by side across `width` (cells would lie along x), open on +y.
 * Drawn empty — battery size is unconfirmed (Q1). Spring contacts at the bay ends; no wires.
 */
function batteryHolder(length: number, height: number, width: number): BufferGeometry {
  const wall = 0.2;
  const parts = [
    paintedBox(length, wall, width, 0, -height / 2 + wall / 2, 0, BAY_FLOOR),
    paintedBox(length, height, wall, 0, 0, width / 2 - wall / 2, PLASTIC),
    paintedBox(length, height, wall, 0, 0, -width / 2 + wall / 2, PLASTIC),
    paintedBox(length, height * 0.8, 0.16, 0, -height * 0.1, 0, PLASTIC),
    paintedBox(wall, height, width, length / 2 - wall / 2, 0, 0, PLASTIC),
    paintedBox(wall, height, width, -length / 2 + wall / 2, 0, 0, PLASTIC),
  ];
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    parts.push(paintedBox(0.12, height * 0.45, width * 0.2, sx * (length / 2 - wall - 0.08), -height * 0.1, sz * width / 4, METAL));
  }
  return merge(parts);
}

function wheel(radius: number, width: number, tyreOn = true, drum = false, ring = false): BufferGeometry {
  if (!tyreOn && drum) return drumWheel(radius, width, ring);
  if (!tyreOn) {
    // Flat MDF disc: no torus, so the silhouette stays inside `radius`.
    return merge([shade(cylZ(radius, width, 0, 0, 0, 36), SHADE_BODY), shade(cylZ(0.4, width + 0.02, 0, 0, 0, 14), SHADE_DARK)]);
  }
  const tyre = new TorusGeometry(radius - 0.35, 0.38, 10, 32).toNonIndexed();
  tyre.scale(1, 1, width / 0.76);
  const rim = shade(cylZ(radius - 0.45, width * 0.7, 0, 0, 0, 28), SHADE_BODY);
  const hub = shade(cylZ(0.4, width + 0.02, 0, 0, 0, 14), SHADE_DARK);
  return merge([shade(tyre, SHADE_DARK), rim, hub]);
}

function crank(arm: number, handle: number): BufferGeometry {
  const a = shade(new BoxGeometry(arm + 1, 1, 0.5).toNonIndexed(), SHADE_BODY);
  a.translate(arm / 2, 0, 0);
  const h = shade(cylZ(0.3, handle, arm, 0, 1, 14), SHADE_BODY);
  const hub = shade(cylZ(0.3, 0.52, 0, 0, 0, 12), SHADE_DARK);
  return merge([a, h, hub]);
}

function plate(w: number, d: number, h: number): BufferGeometry {
  const g = shade(new BoxGeometry(w, h, d).toNonIndexed(), SHADE_BODY);
  g.translate((w - 1) / 2, 0, (d - 1) / 2);
  return merge([g]);
}

type Outline = [number, number][];
type Hole = { x: number; y: number; r: number };
type Mark = { points: [number, number][]; closed?: boolean | undefined };

const MARK_WIDTH = 0.06;
const MARK_DEPTH = 0.02;

const finite = (...v: number[]) => v.every(Number.isFinite);

/** Outline usable for extrusion: ≥ 3 finite points with non-zero area. */
function validOutline(outline: Outline | undefined): outline is Outline {
  if (!outline || outline.length < 3 || !outline.every(([x, y]) => finite(x, y))) return false;
  let area2 = 0;
  outline.forEach(([x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length]!;
    area2 += x * ny - nx * y;
  });
  return Math.abs(area2) > 1e-9;
}

/** Flat plate: `outline` (U, x/y) extruded `thickness` along Z (centred), with circular through-holes. */
/** Line art: each segment of each valid mark is a thin dark strip laid on both faces of the plate. */
function markStrokes(marks: Mark[], thickness: number): BufferGeometry[] {
  const strokes: BufferGeometry[] = [];
  for (const m of marks) {
    if (m.points.length < 2 || !m.points.every(([x, y]) => finite(x, y))) continue;
    const pts = m.closed ? [...m.points, m.points[0]!] : m.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[i + 1]!;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 1e-6) continue;
      for (const side of [1, -1]) {
        const g = new BoxGeometry(len + MARK_WIDTH, MARK_WIDTH, MARK_DEPTH).toNonIndexed();
        g.rotateZ(Math.atan2(by - ay, bx - ax));
        g.translate((ax + bx) / 2, (ay + by) / 2, side * (thickness / 2 + MARK_DEPTH / 2));
        strokes.push(shade(g, SHADE_DARK));
      }
    }
  }
  return strokes;
}

function profile(outline: Outline, holes: Hole[], thickness: number, marks: Mark[] = []): BufferGeometry {
  const shape = new Shape();
  outline.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  for (const h of holes) {
    if (!finite(h.x, h.y, h.r) || h.r <= 0) continue;
    const path = new Path();
    path.absarc(h.x, h.y, h.r, 0, Math.PI * 2, true);
    shape.holes.push(path);
  }
  const g = shade(new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 20 }).toNonIndexed(), SHADE_BODY);
  g.translate(0, 0, -thickness / 2);
  return merge([g, ...markStrokes(marks, thickness)]);
}

function sizeBox(def: PartDefinition): BufferGeometry {
  return merge([shade(new BoxGeometry(...def.size).toNonIndexed(), SHADE_BODY)]);
}

function build(ref: Extract<GeometryRef, { kind: 'procedural' }>, def: PartDefinition): BufferGeometry {
  const p = ref.params;
  const n = (k: string, d: number) => p[k] ?? d;
  switch (ref.primitive) {
    case 'beam':
      return beam(n('holes', def.size[0]), n('slot', 0) > 0);
    case 'pin':
      return n('head', 0) > 0 || n('hook', 0) > 0 ? pinLike(n('length', 2), n('head', 0), n('headLength', 1), n('hook', 0) > 0) : shaft(n('length', 2), false);
    case 'axle':
      return shaft(n('length', 4), true);
    case 'gear':
      return gear(n('teeth', 24), n('thickness', 1));
    case 'wheel':
      return wheel(n('radius', 2), n('width', 1), n('tyre', 1) !== 0, n('drum', 0) === 1, n('ring', 0) === 1);
    case 'pulley':
      return pulley(n('radius', 1), n('thickness', 0.5), n('flange', 0), n('hubs', 1));
    case 'crank':
      return crank(n('armLength', 2), n('handleLength', 1.5));
    case 'bush':
      return merge([shade(cylZ(n('radius', 0.5), n('thickness', 0.5), 0, 0, 0, 16), SHADE_BODY)]);
    case 'baseplate':
      if (p['railGap'] !== undefined) return basePlate(n('width', def.size[0]), n('depth', def.size[2]), n('railGap', 6), n('railRows', 1));
      return plate(n('width', def.size[0]), n('depth', def.size[2]), n('height', def.size[1]));
    case 'switch':
      return rockerSwitch();
    case 'holder':
      return batteryHolder(n('length', 5.2), n('height', 1.4), n('width', 3));
    case 'motor':
      return motor(n('radius', 0.7), n('length', 1.6), n('shaft', 1.5), n('wheelRadius', 0.45), n('wheelAt', 1));
    case 'profile': {
      const thickness = n('thickness', 0.5);
      if (!validOutline(ref.outline) || !finite(thickness) || thickness <= 0) return sizeBox(def);
      return profile(ref.outline, ref.holes ?? [], thickness, ref.marks ?? []);
    }
    case 'plate':
      return plate(n('width', def.size[0]), n('depth', def.size[2]), n('height', def.size[1]));
  }
}

/** Geometry for a part; GLB parts fall back to their bounding box until a loader lands. */
export function partGeometry(def: PartDefinition): BufferGeometry {
  const geo = def.geometry;
  const key =
    geo.kind === 'procedural'
      ? `${geo.primitive}:${JSON.stringify(geo.params)}:${JSON.stringify(geo.outline ?? null)}:${JSON.stringify(geo.holes ?? null)}:${JSON.stringify(geo.marks ?? null)}${geo.primitive === 'profile' ? `:${def.size.join(',')}` : ''}`
      : `box:${def.size.join(',')}`;
  let g = cache.get(key);
  if (!g) {
    g = def.geometry.kind === 'procedural' ? build(def.geometry, def) : sizeBox(def);
    cache.set(key, g);
  }
  return g;
}
