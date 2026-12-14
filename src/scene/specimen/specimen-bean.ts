import { Group, Mesh } from 'three';
import { LABEL_CANDIDATES, LABEL_PART } from './specimen-anchors';
import type { BeanStage, SpecimenSpec } from './specimen-src';
import { ellipsoid, group, limb, material, segment, UNIT_BOX, UNIT_CONE, type V } from './specimen-shapes';

/**
 * Procedural bean plant (강낭콩의 한살이), one static model per growth stage. Conventions: the plant
 * stands along +Y with the soil surface at y = 0 and roots below it; leaves spread along ±X and are
 * tilted toward +Z so the default `side-left` view sees their faces. The soil is a translucent block
 * (cross-section) so the roots stay visible and labelable.
 *
 * Science (spec anti-goals): the root comes out of the seed first (germinating: nothing above the
 * soil); the cotyledons rise above the soil (epigeal) and wither as the plant grows; the first true
 * leaves are a simple opposite pair with pointed tips (seedling), later leaves have 3 leaflets; flowers
 * grow in the leaf axils (same side as their leaf) and pods hang where the flowers were and the seeds inside look like the bean that was planted.
 */

const COAT = '#8e2f3f';
const HILUM = '#f1ead8';
const EMBRYO = '#efe3b8';
const ROOT = '#efe6cc';
const STEM = '#5a9a3c';
const LEAF = '#4f9a3a';
const COTYLEDON = '#c9cf6a';
const COTYLEDON_OLD = '#c2b55a';
const FLOWER = '#f7c2d6';
const CALYX = '#6aa548';
const POD = '#7fb24a';
const SOIL = '#7a5230';

/** Tags a leaf group with its leaflet count (science test hook). */
const LEAFLETS = 'leaflets';
/** Tags a flower or pod with the number of the leaf whose axil it grows from (science test hook). */
const AXIL = 'axil';

/** Kidney-shaped bean (three lobes, concave top edge) centred on its group origin. */
function kidney(name: string, len: number, color: string, zScale = 1): Group {
  const k = len / 3;
  const lobe = (n: string, x: number, y: number, r: V) => ellipsoid(n, [x * k, y * k, 0], [r[0] * k, r[1] * k, r[2] * k * zScale], color);
  const g = group(name, [lobe(`${name}-lobe-l`, -0.62, 0.08, [0.85, 0.58, 0.42]), lobe(`${name}-lobe-m`, 0, -0.04, [0.9, 0.56, 0.43]), lobe(`${name}-lobe-r`, 0.62, 0.08, [0.85, 0.58, 0.42])]);
  g.userData[LABEL_PART] = g.children[1];
  return g;
}

/**
 * Translucent soil block whose top face is y = 0. Its label point is an unrendered marker inside the
 * block, off the root axis, so the 「흙」 and 「뿌리」 labels do not sit on top of each other.
 */
function soil(width: number, depth: number): Group {
  const block = new Mesh(UNIT_BOX, material(SOIL, { opacity: 0.35, roughness: 0.9 }));
  block.name = 'soil-block';
  block.scale.set(width, depth, width * 0.6);
  block.position.set(0, -depth / 2, 0);
  const marker = new Mesh(UNIT_BOX, material(SOIL, { opacity: 0.35 }));
  marker.name = 'soil-label-point';
  marker.material.visible = false;
  marker.scale.setScalar(0.2);
  marker.position.set(-width * 0.3, -depth * 0.3, width * 0.15);
  const g = group('soil', [block, marker]);
  g.userData[LABEL_PART] = marker;
  return g;
}

/** Taproot from `top` down to `bottom` (y) with lateral roots. */
function roots(top: V, bottom: number, laterals: number): Group {
  const [x, y, z] = top;
  const span = y - bottom;
  const main = limb('root-main', [top, [x + 0.1, y - span * 0.35, z + 0.05], [x - 0.05, y - span * 0.7, z + 0.05], [x + 0.05, bottom, z]], [0.09, 0.07, 0.045], ROOT);
  const side: Group[] = [];
  for (let i = 0; i < laterals; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    const ay = y - span * (0.2 + (0.55 * i) / Math.max(1, laterals));
    const len = span * 0.32 * (1 - i / (laterals + 2));
    side.push(limb(`root-lateral-${i + 1}`, [[x, ay, z], [x + s * len * 0.6, ay - len * 0.35, z + 0.1], [x + s * len, ay - len * 0.75, z]], [0.04, 0.03], ROOT));
  }
  const g = group('root', [main, ...side]);
  g.userData[LABEL_PART] = main.children[2]; // the middle of the taproot
  return g;
}

/**
 * A leaf on the stem at `node`, pointing to `side` (±X), pitched up and rolled toward the camera.
 * `leaflets` 1 = simple ovate blade with a pointed (acuminate) tip, unlike the round, thick cotyledons;
 * 3 = trifoliate.
 */
function leaf(n: number, node: V, side: 1 | -1, leaflets: 1 | 3, size: number, pitch = 0.4): Group {
  const L = size * 0.6; // petiole
  const bl = size;
  const parts: Mesh[] = [...segment([0, 0, 0], [L, 0, 0], 0.035, STEM, false)];
  if (leaflets === 1) {
    // Broad base plus a flat cone that tapers to the pointed tip (cone axis +Y turned to +X; its
    // local X becomes the blade thickness, local Z the half-width).
    parts.push(ellipsoid('leaflet-1', [L + bl * 0.42, 0, 0], [bl * 0.42, 0.025, bl * 0.4], LEAF));
    const tip = new Mesh(UNIT_CONE, material(LEAF));
    tip.name = 'leaflet-1-tip';
    tip.rotation.z = -Math.PI / 2;
    tip.position.set(L + bl * 0.95, 0, 0);
    tip.scale.set(0.022, bl * 0.5, bl * 0.3);
    parts.push(tip);
  } else {
    parts.push(ellipsoid('leaflet-1', [L + bl * 0.6, 0, 0], [bl * 0.48, 0.025, bl * 0.32], LEAF));
    for (const s of [-1, 1] as const) {
      const m = ellipsoid(`leaflet-${s < 0 ? 2 : 3}`, [L + bl * 0.15, 0, s * bl * 0.42], [bl * 0.4, 0.025, bl * 0.27], LEAF);
      m.rotation.y = -s * 0.9;
      parts.push(m);
    }
  }
  const inner = group(`leaf-${n}`, parts);
  inner.userData[LEAFLETS] = leaflets;
  inner.userData[LABEL_PART] = parts[1];
  inner.rotation.set(side * 0.9, 0, pitch, 'ZYX');
  const outer = new Group();
  outer.position.set(...node);
  outer.rotation.y = side < 0 ? Math.PI : 0;
  outer.add(inner);
  return outer;
}

function flower(n: number, at: V): Group {
  const [x, y, z] = at;
  return group(`flower-${n}`, [
    ellipsoid(`flower-${n}-calyx`, [x, y - 0.16, z], [0.1, 0.12, 0.1], CALYX),
    ellipsoid(`flower-${n}-banner`, [x, y + 0.12, z], [0.27, 0.27, 0.08], FLOWER),
    ellipsoid(`flower-${n}-keel`, [x + 0.08, y - 0.04, z + 0.11], [0.19, 0.11, 0.12], FLOWER),
  ]);
}

/** Stem through `pts`; labelled on segment `labelSeg` (a tube between nodes, not under the soil). */
function stem(pts: readonly V[], labelSeg: number): Group {
  const g = limb('stem', pts, [0.1, 0.09, 0.08, 0.07], STEM);
  g.userData[LABEL_PART] = g.children[labelSeg * 2];
  return g;
}

/** Trifoliate leaves of the mature plant: node heights and sides (alternate). */
const MATURE_NODES: readonly { y: number; side: 1 | -1 }[] = [
  { y: 1.3, side: 1 },
  { y: 2.2, side: -1 },
  { y: 3.1, side: 1 },
  { y: 4.0, side: -1 },
];
const MATURE_STEM: readonly V[] = [[0, -0.6, 0], [0, 1.2, 0], [0.05, 2.2, 0], [-0.05, 3.2, 0], [0, 4.3, 0]];

function maturePlant(): { stem: Group; leaves: Group } {
  const leaves = group('leaves', MATURE_NODES.map((nd, i) => leaf(i + 1, [0, nd.y, 0], nd.side, 3, 0.85)));
  return { stem: stem(MATURE_STEM, 1), leaves };
}

function seedStage(color: string): Group {
  const coat = kidney('seed-coat', 3, color);
  const hilum = ellipsoid('hilum', [0, 0.49, 0.12], [0.2, 0.07, 0.11], HILUM);
  const seed = group('seed', [coat, hilum]);
  seed.userData[LABEL_PART] = coat.children[0]; // a lobe away from the hilum / coat label
  coat.userData[LABEL_PART] = coat.children[2];
  return group('bean', [seed]);
}

function germinating(color: string): Group {
  // The seed lies just under the soil; its coat splits at the bottom and the root grows down.
  const S: V = [0, -0.7, 0];
  const back = kidney('seed-coat-back', 1.0, color, 0.5);
  back.position.set(S[0], S[1], S[2] - 0.09);
  const front = kidney('seed-coat-front', 1.0, color, 0.5);
  front.position.set(S[0], S[1], S[2] + 0.11);
  front.rotation.x = -0.3; // split open at the bottom, toward +Z
  const coat = group('seed-coat', [back, front]);
  coat.userData[LABEL_PART] = front;
  const embryo = ellipsoid('embryo', [S[0], S[1] - 0.02, S[2] + 0.02], [0.4, 0.2, 0.12], EMBRYO);
  return group('bean', [coat, embryo, roots([0.05, -0.92, 0.05], -2.3, 2), soil(3.2, 2.8)]);
}

function sprout(color: string): Group {
  // The hooked stem lifts the two thick cotyledons out of the soil; the empty coat lies beside.
  const st = stem([[0, -0.6, 0], [0, 0.4, 0], [0.15, 1.1, 0], [0.45, 1.38, 0], [0.75, 1.18, 0]], 1);
  const cotyledons = group(
    'cotyledons',
    ([-1, 1] as const).map((s) => {
      const m = ellipsoid(`cotyledon-${s < 0 ? 'l' : 'r'}`, [0.85 + s * 0.12, 1.02 - s * 0.04, s * 0.14], [0.32, 0.22, 0.13], COTYLEDON);
      m.rotation.set(s * 0.35, 0, -0.5 - s * 0.35);
      return m;
    }),
  );
  const halves = ([-1, 1] as const).map((s) => {
    const h = kidney(`seed-coat-${s < 0 ? 'a' : 'b'}`, 0.9, color, 0.45);
    h.position.set(-0.9 + s * 0.22, 0.06, 0.35);
    h.rotation.set(-1.2, s * 0.4, 0);
    return h;
  });
  const coat = group('seed-coat', halves);
  return group('bean', [st, cotyledons, coat, roots([0, -0.6, 0], -2.6, 3), soil(3.4, 3.0)]);
}

function seedling(): Group {
  const st = stem([[0, -0.5, 0], [0, 0.95, 0], [0, 1.9, 0], [0, 2.7, 0]], 1);
  // The cotyledons, low on the stem, are shrinking and yellowing.
  const cotyledons = group(
    'cotyledons',
    ([-1, 1] as const).map((s) => {
      const m = ellipsoid(`cotyledon-${s < 0 ? 'l' : 'r'}`, [s * 0.3, 0.9, 0], [0.27, 0.15, 0.18], COTYLEDON_OLD);
      m.rotation.z = s * -0.35;
      return m;
    }),
  );
  // First true leaves: one opposite pair of simple leaves with pointed tips (the cotyledons are round).
  const leaves = group('leaves', ([1, -1] as const).map((s, i) => leaf(i + 1, [0, 2.65, 0], s, 1, 0.95, 0.45)));
  return group('bean', [st, cotyledons, leaves, roots([0, -0.5, 0], -2.8, 4), soil(3.6, 3.2)]);
}

function flowering(): Group {
  const { stem: st, leaves } = maturePlant();
  // Small flowers in the leaf axils: on the same side of the stem as the leaf they belong to.
  const flowers = group(
    'flowers',
    MATURE_NODES.slice(0, 3).map((nd, i) => {
      const f = flower(i + 1, [nd.side * 0.3, nd.y + 0.25, 0.3]);
      f.userData[AXIL] = i + 1;
      return f;
    }),
  );
  return group('bean', [st, leaves, flowers, roots([0, -0.6, 0], -3.2, 5), soil(4.2, 3.6)]);
}

function fruiting(color: string): Group {
  const { stem: st, leaves } = maturePlant();
  // Closed pods hang from the leaf axils where the flowers were, on the same side as their leaf.
  const closed = MATURE_NODES.slice(1, 3).map((nd, i) => {
    const x = nd.side * 0.4;
    const top: V = [x, nd.y + 0.05, 0.3];
    const pod = ellipsoid(`pod-${i + 1}`, [x + nd.side * 0.15, nd.y - 0.75, 0.35], [0.18, 0.85, 0.13], POD);
    pod.rotation.z = nd.side * 0.18;
    const stalk = segment([0, nd.y + 0.05, 0], top, 0.025, STEM, false);
    const hang = group(`pod-${i + 1}-hang`, [...stalk, pod]);
    hang.userData[AXIL] = i + 2;
    return hang;
  });
  // One pod drawn open (toward +Z) so the seeds inside are visible; it hangs from the axil of leaf 1 (+X).
  const P: V = [1.15, 1.0, 0.35];
  const tilt = -0.3;
  const valveBack = ellipsoid('pod-open-back', [0, 0, -0.12], [1.15, 0.28, 0.07], POD);
  const valveFront = ellipsoid('pod-open-front', [0, -0.36, 0.25], [1.15, 0.28, 0.06], POD);
  valveFront.rotation.x = -1.2;
  const open = group('pod-open', [valveBack, valveFront]);
  open.position.set(...P);
  open.rotation.z = tilt;
  open.userData[LABEL_PART] = valveBack;
  open.userData[AXIL] = 1;
  const openStalk = group('pod-open-stalk', segment([0, 1.3, 0], [P[0] - 1.05, P[1] + 0.3, P[2] - 0.05], 0.025, STEM, false));
  const pods = group('pods', [...closed, open, openStalk]);
  pods.userData[LABEL_CANDIDATES] = closed;
  // The seeds in the open pod: new beans, same shape and colour as the one planted.
  const seeds = group(
    'seeds',
    [-0.66, -0.22, 0.22, 0.66].map((x, i) => {
      const k = kidney(`seed-${i + 1}`, 0.55, color, 0.9);
      k.position.set(x, 0, 0);
      return k;
    }),
  );
  seeds.position.set(...P);
  seeds.rotation.z = tilt;
  return group('bean', [st, leaves, pods, seeds, roots([0, -0.6, 0], -3.2, 5), soil(4.2, 3.6)]);
}

export function bean(spec: Extract<SpecimenSpec, { kind: 'bean' }>): Group {
  const color = spec.color ?? COAT;
  const build: Record<BeanStage, () => Group> = {
    seed: () => seedStage(color),
    germinating: () => germinating(color),
    sprout: () => sprout(color),
    seedling,
    flowering,
    fruiting: () => fruiting(color),
  };
  return build[spec.stage]();
}
