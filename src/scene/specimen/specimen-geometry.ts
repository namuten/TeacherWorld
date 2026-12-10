import { ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { InsectVariant, SpecimenSpec } from './specimen-src';
import { LABEL_CANDIDATES, LABEL_PART } from './specimen-anchors';

/**
 * Procedural specimens (A01-11). Conventions: body along X with the head toward +X, up +Y, the
 * animal's right side toward +Z (left −Z), feet on y = 0. Every hotspot anchor `node:<name>` is an
 * Object3D named `<name>`; anchors are resolved by name, so a GLB with the same node names works the
 * same way. Body parts are separate siblings (a part's label / focus frames only that part); legs
 * are attached geometrically to the thorax / cephalothorax surface.
 */
type V = readonly [number, number, number];
const UNIT_SPHERE = new SphereGeometry(1, 24, 16);
const UNIT_CYL = new CylinderGeometry(1, 1, 1, 10, 1);
const UNIT_CONE = new ConeGeometry(1, 1, 10);
const _up = new Vector3(0, 1, 0);

function material(color: string, opts: { opacity?: number; roughness?: number } = {}): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    ...(opts.opacity !== undefined ? { transparent: true, opacity: opts.opacity, depthWrite: false } : {}),
  });
}

function ellipsoid(name: string, c: V, r: V, color: string): Mesh {
  const m = new Mesh(UNIT_SPHERE, material(color));
  m.name = name;
  m.position.set(...c);
  m.scale.set(...r);
  return m;
}

/** A tube from a to b (radius r) with a joint ball at b. */
function segment(a: V, b: V, r: number, color: string, ball = true): Mesh[] {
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
function limb(name: string, pts: readonly V[], radii: readonly number[], color: string): Group {
  const g = new Group();
  g.name = name;
  for (let i = 0; i + 1 < pts.length; i++) g.add(...segment(pts[i]!, pts[i + 1]!, radii[i] ?? radii.at(-1)!, color, i + 2 < pts.length));
  // Label point: the first tube (antenna scape / upper femur, just off the body).
  g.userData[LABEL_PART] = g.children[0];
  return g;
}

const add3 = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function group(name: string, children: readonly (Mesh | Group)[]): Group {
  const g = new Group();
  g.name = name;
  if (children.length) g.add(...children);
  return g;
}

interface InsectShape {
  readonly color: string;
  readonly height: number;
  readonly head: { x: number; r: V };
  readonly thorax: { x: number; r: V };
  readonly petiole?: { x: number; r: number };
  readonly abdomen: { x: number; r: V };
  readonly elbowed: boolean;
  readonly legScale: number;
  readonly wing: { length: number; width: number; spread: boolean };
}

const INSECTS: Readonly<Record<InsectVariant, InsectShape>> = {
  ant: {
    color: '#3b2a20',
    height: 1,
    head: { x: 1.95, r: [0.5, 0.42, 0.44] },
    thorax: { x: 0.85, r: [0.62, 0.3, 0.3] },
    petiole: { x: 0.08, r: 0.17 },
    abdomen: { x: -1.0, r: [0.95, 0.68, 0.68] },
    elbowed: true,
    legScale: 1,
    wing: { length: 1.8, width: 0.55, spread: false },
  },
  bee: {
    color: '#b8860b',
    height: 1.05,
    head: { x: 1.75, r: [0.42, 0.45, 0.48] },
    thorax: { x: 0.75, r: [0.62, 0.55, 0.55] },
    petiole: { x: 0.05, r: 0.2 },
    abdomen: { x: -1.0, r: [1.0, 0.66, 0.66] },
    elbowed: true,
    legScale: 0.9,
    wing: { length: 1.9, width: 0.6, spread: false },
  },
  beetle: {
    color: '#2f5d3a',
    height: 0.9,
    head: { x: 1.65, r: [0.38, 0.3, 0.42] },
    thorax: { x: 1.0, r: [0.45, 0.32, 0.62] },
    abdomen: { x: -0.45, r: [1.15, 0.5, 0.85] },
    elbowed: false,
    legScale: 0.9,
    wing: { length: 2.2, width: 0.85, spread: false },
  },
  butterfly: {
    color: '#3a3a44',
    height: 1.1,
    head: { x: 1.4, r: [0.3, 0.3, 0.3] },
    thorax: { x: 0.8, r: [0.45, 0.3, 0.3] },
    abdomen: { x: -0.55, r: [1.0, 0.22, 0.22] },
    elbowed: false,
    legScale: 0.85,
    wing: { length: 2.6, width: 1.9, spread: true },
  },
};

function insect(spec: Extract<SpecimenSpec, { kind: 'insect' }>): Group {
  const s = INSECTS[spec.variant];
  const color = spec.color ?? s.color;
  const H = s.height;
  const root = new Group();
  const head = ellipsoid('head', [s.head.x, H + 0.1, 0], s.head.r, color);
  const thorax = ellipsoid('thorax', [s.thorax.x, H, 0], s.thorax.r, color);
  const gaster = ellipsoid('gaster', [s.abdomen.x, H + 0.05, 0], s.abdomen.r, color);
  const abdomen = group('abdomen', [
    ...(s.petiole ? [ellipsoid('petiole', [s.petiole.x, H - 0.02, 0], [s.petiole.r * 1.2, s.petiole.r, s.petiole.r], color)] : []),
    gaster,
  ]);
  abdomen.userData[LABEL_PART] = gaster;

  // Compound eyes on the sides of the head.
  const hx = s.head.x;
  const hr = s.head.r;
  const eyes = group('eyes', [-1, 1].map((side) => ellipsoid(side < 0 ? 'eye-l' : 'eye-r', [hx + hr[0] * 0.3, H + 0.1 + hr[1] * 0.25, side * hr[2] * 0.82], [0.17, 0.2, 0.12], '#111111')));

  // Antennae from the front of the head: elbowed (scape up, funiculus forward) or straight with a club.
  const antenna = (side: -1 | 1) => {
    const base: V = [hx + hr[0] * 0.55, H + 0.1 + hr[1] * 0.6, side * 0.15];
    const pts: V[] = s.elbowed
      ? [base, add3(base, [0.2, 0.75, side * 0.18]), add3(base, [1.05, 0.95, side * 0.55])]
      : [base, add3(base, [0.6, 0.6, side * 0.3]), add3(base, [1.2, 1.1, side * 0.55])];
    const g = limb(side < 0 ? 'antenna-l' : 'antenna-r', pts, [0.045, 0.035], color);
    g.add(ellipsoid('antenna-tip', pts[2]!, [0.07, 0.07, 0.07], color));
    return g;
  };
  const antennae = group('antennae', [antenna(-1), antenna(1)]);

  // Six legs, three pairs, all attached on the underside of the thorax.
  const tr = s.thorax.r;
  const k = s.legScale;
  const legs = group(
    'legs',
    [0, 1, 2].flatMap((pair) =>
      ([-1, 1] as const).map((side) => {
        const dx = [0.55, 0, -0.55][pair]! * tr[0];
        const dir = [0.75, 0.05, -0.85][pair]!;
        const attach: V = [s.thorax.x + dx, H - tr[1] * 0.55, side * tr[2] * 0.6];
        const knee = add3(attach, [dir * 0.55 * k, 0.45, side * 1.0 * k]);
        const foot: V = [knee[0] + dir * 0.85 * k, 0.04, knee[2] + side * 0.9 * k];
        const toe: V = [foot[0] + dir * 0.35 * k, 0.03, foot[2] + side * 0.2 * k];
        return limb(`leg-${side < 0 ? 'l' : 'r'}${pair + 1}`, [attach, knee, foot, toe], [0.075, 0.055, 0.035], color);
      }),
    ),
  );
  // Group label: the middle leg nearer the camera.
  legs.userData[LABEL_CANDIDATES] = legs.children.filter((c) => c.name.endsWith('2'));
  root.add(head, thorax, abdomen, eyes, antennae, legs);

  if (spec.wings > 0) {
    const w = s.wing;
    const wingColor = spec.variant === 'butterfly' ? '#e8902a' : '#cfe3ef';
    const opacity = spec.variant === 'butterfly' ? 0.92 : 0.45;
    const make = (name: string, side: -1 | 1, hind: boolean) => {
      const len = w.length * (hind ? 0.85 : 1);
      const wid = w.width * (hind ? 0.85 : 1);
      const m = new Mesh(UNIT_SPHERE, material(wingColor, { opacity, roughness: 0.3 }));
      m.name = name;
      if (w.spread) {
        // Spread (butterfly): wings out to the sides, forewing ahead of the hindwing.
        m.position.set(s.thorax.x + (hind ? -0.55 : 0.35), H + 0.35, side * (wid * 0.55 + 0.2));
        m.scale.set(len * 0.42, 0.02, wid * 0.55);
        m.rotation.y = side * (hind ? -0.35 : 0.3);
      } else {
        // Folded back over the abdomen, fore over hind.
        m.position.set(s.thorax.x - len * 0.45, H + tr[1] + (hind ? 0.03 : 0.08), side * (wid * 0.35));
        m.scale.set(len * 0.5, 0.02, wid * 0.5);
        m.rotation.y = side * (hind ? 0.08 : 0.16);
      }
      return m;
    };
    const fore = [make('wing-fl', -1, false), make('wing-fr', 1, false)];
    const wings = group('wings', [...fore, ...(spec.wings === 4 ? [make('wing-hl', -1, true), make('wing-hr', 1, true)] : [])]);
    wings.userData[LABEL_CANDIDATES] = fore; // the forewing nearer the camera
    root.add(wings);
  }
  return root;
}

function spider(spec: Extract<SpecimenSpec, { kind: 'spider' }>): Group {
  const color = spec.color ?? '#4a3426';
  const H = 1.15;
  const ct = { x: 0.85, r: [0.78, 0.42, 0.62] as V };
  const ab = { x: -1.05, r: [1.15, 0.9, 0.95] as V };
  const root = new Group();
  const cephalothorax = ellipsoid('cephalothorax', [ct.x, H, 0], ct.r, color);
  const opisthosoma = ellipsoid('opisthosoma', [ab.x, H + 0.2, 0], ab.r, color);
  const abdomen = group('abdomen', [ellipsoid('pedicel', [0.0, H - 0.05, 0], [0.18, 0.13, 0.13], color), opisthosoma]);
  abdomen.userData[LABEL_PART] = opisthosoma;
  // Eight simple eyes in two rows on the front top of the cephalothorax.
  const eyes = group(
    'eyes',
    [-3, -1, 1, 3].flatMap((i) => [
      ellipsoid(`eye-a${i}`, [ct.x + ct.r[0] * 0.72, H + ct.r[1] * 0.62, i * 0.08], [0.06, 0.06, 0.06], '#0b0b0b'),
      ellipsoid(`eye-b${i}`, [ct.x + ct.r[0] * 0.55, H + ct.r[1] * 0.82, i * 0.1], [0.05, 0.05, 0.05], '#0b0b0b'),
    ]),
  );
  // Eight legs, four pairs, all on the cephalothorax; knees high, feet spread wide.
  const legs = group(
    'legs',
    [0, 1, 2, 3].flatMap((pair) =>
      ([-1, 1] as const).map((side) => {
        const dx = [0.5, 0.18, -0.15, -0.45][pair]! * ct.r[0];
        const dir = [1.0, 0.35, -0.3, -0.95][pair]!;
        const reach = [1.15, 1.0, 0.95, 1.1][pair]!;
        const attach: V = [ct.x + dx, H - ct.r[1] * 0.35, side * ct.r[2] * 0.75];
        const knee = add3(attach, [dir * 0.55 * reach, 0.85, side * 0.9 * reach]);
        const ankle: V = [knee[0] + dir * 0.75 * reach, 0.45, knee[2] + side * 0.85 * reach];
        const foot: V = [ankle[0] + dir * 0.35 * reach, 0.03, ankle[2] + side * 0.35 * reach];
        return limb(`leg-${side < 0 ? 'l' : 'r'}${pair + 1}`, [attach, knee, ankle, foot], [0.085, 0.065, 0.045], color);
      }),
    ),
  );
  // Pedipalps: short, thin feelers at the mouth — clearly not legs (not in `legs`).
  const pedipalps = group(
    'pedipalps',
    ([-1, 1] as const).map((side) => {
      const base: V = [ct.x + ct.r[0] * 0.85, H - 0.18, side * 0.18];
      return limb(side < 0 ? 'pedipalp-l' : 'pedipalp-r', [base, add3(base, [0.3, 0.12, side * 0.12]), add3(base, [0.5, -0.2, side * 0.16])], [0.04, 0.035], color);
    }),
  );
  // Spinnerets at the abdomen tip.
  const spinnerets = group(
    'spinnerets',
    [-1, 0, 1].map((i) => {
      const m = new Mesh(UNIT_CONE, material(color));
      m.name = `spinneret-${i + 2}`;
      m.position.set(ab.x - ab.r[0] * 0.97, H + 0.05, i * 0.1);
      m.rotation.z = Math.PI / 2;
      m.scale.set(0.06, 0.22, 0.06);
      return m;
    }),
  );
  legs.userData[LABEL_CANDIDATES] = legs.children.filter((c) => c.name.endsWith('2'));
  root.add(cephalothorax, abdomen, eyes, legs, pedipalps, spinnerets);
  return root;
}

/** Builds the specimen group (null for GLB / unknown sources). Scaled about the origin on the floor. */
export function buildSpecimen(spec: SpecimenSpec): Group | null {
  if (spec.kind !== 'insect' && spec.kind !== 'spider') return null;
  const g = spec.kind === 'insect' ? insect(spec) : spider(spec);
  g.name = 'specimen';
  g.scale.setScalar(spec.scale);
  return g;
}
