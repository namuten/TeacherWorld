import { Mesh, type Group } from 'three';
import { LABEL_CANDIDATES, LABEL_PART } from './specimen-anchors';
import type { SpecimenSpec } from './specimen-src';
import { ellipsoid, group, limb, material, segment, UNIT_CONE, UNIT_SPHERE, type V } from './specimen-shapes';

/**
 * Procedural fish and bird (animal lab: 물고기와 새 비교). Insect conventions: body along X with the
 * head toward +X, up +Y, the animal's right side toward +Z (left −Z). Generic, friendly shapes — a
 * carp-like fish (붕어 느낌) and a small songbird — not a named species or character.
 *
 * Science (spec anti-goals): the fish has a gill cover (아가미), scales (비늘) and five kinds of fins
 * (지느러미); the bird has exactly 2 legs, 2 wings, feathers (깃털) and a toothless beak (부리).
 */

const FISH_BODY = '#b5893a';
const FISH_SCALE = '#d4a752';
const FISH_FIN = '#e3a85a';
const GILL = '#a27a34';
const GILL_SLIT = '#6b4a1e';
const LIP = '#c97a50';
const EYE_WHITE = '#f5f0dc';
const PUPIL = '#141414';

/** Point on the surface of an axis-aligned ellipsoid (centre c, radii r) at (x, y), on side ±Z. */
function onSurface(c: V, r: V, x: number, y: number, side: 1 | -1, sink = 0.97): V {
  const u = 1 - ((x - c[0]) / r[0]) ** 2 - ((y - c[1]) / r[1]) ** 2;
  return [x, y, c[2] + side * r[2] * Math.sqrt(Math.max(0, u)) * sink];
}

function eye(name: string, at: V, side: 1 | -1, white: V, pupil: V): Group {
  return group(name, [ellipsoid(`${name}-white`, at, white, EYE_WHITE), ellipsoid(`${name}-pupil`, [at[0] + 0.01, at[1], at[2] + side * white[2] * 0.7], pupil, PUPIL)]);
}

/** A thin fin plate (flattened ellipsoid), slightly translucent. */
function fin(name: string, c: V, r: V, rot: V = [0, 0, 0]): Mesh {
  const m = new Mesh(UNIT_SPHERE, material(FISH_FIN, { opacity: 0.9, roughness: 0.4 }));
  m.name = name;
  m.position.set(...c);
  m.scale.set(...r);
  m.rotation.set(...rot);
  return m;
}

export function fish(spec: Extract<SpecimenSpec, { kind: 'fish' }>): Group {
  const color = spec.color ?? FISH_BODY;
  const H = 1.2;
  const bodyC: V = [0, H, 0];
  const bodyR: V = [1.6, 0.75, 0.42];
  // The tail stalk (꼬리자루) is body flesh, so it belongs to the body, not to the tail fin: highlighting
  // 「꼬리지느러미」 or 「지느러미」 then tints only fins.
  const trunk = ellipsoid('body-trunk', bodyC, bodyR, color);
  const body = group('body', [trunk, ellipsoid('tail-stalk', [-1.55, H, 0], [0.3, 0.22, 0.14], color)]);
  body.userData[LABEL_PART] = trunk;
  const head = ellipsoid('head', [1.1, H - 0.02, 0], [0.62, 0.52, 0.37], color);
  const mouth = ellipsoid('mouth', [1.72, H - 0.08, 0], [0.09, 0.07, 0.13], LIP);
  const eyes = group('eyes', ([-1, 1] as const).map((s) => eye(s < 0 ? 'eye-l' : 'eye-r', [1.3, H + 0.15, s * 0.29], s, [0.16, 0.16, 0.07], [0.09, 0.09, 0.05])));

  // Gill cover (아가미 덮개) behind the eye on each side; the gills are under it.
  const gills = group(
    'gills',
    ([-1, 1] as const).flatMap((s) => {
      const cover = ellipsoid(`gill-cover-${s < 0 ? 'l' : 'r'}`, [0.85, H - 0.02, s * 0.36], [0.13, 0.42, 0.06], GILL);
      cover.rotation.z = -0.15;
      const slit = ellipsoid(`gill-slit-${s < 0 ? 'l' : 'r'}`, [0.72, H - 0.02, s * 0.37], [0.018, 0.38, 0.03], GILL_SLIT);
      slit.rotation.z = -0.15;
      return [cover, slit];
    }),
  );
  gills.userData[LABEL_CANDIDATES] = gills.children.filter((c) => c.name.startsWith('gill-cover')); // the cover nearer the camera

  // Scales (비늘): overlapping small discs in rows on both flanks.
  const scaleMeshes: Mesh[] = [];
  for (const s of [-1, 1] as const)
    for (const [row, y] of [H + 0.32, H + 0.05, H - 0.25].entries())
      for (let col = 0; col < 6; col++) {
        const x = 0.45 - col * 0.27 - (row % 2) * 0.13;
        const m = ellipsoid(`scale-${s < 0 ? 'l' : 'r'}-${row}-${col}`, onSurface(bodyC, bodyR, x, y, s), [0.14, 0.12, 0.03], FISH_SCALE);
        m.rotation.y = s * -0.25 * (x / bodyR[0]);
        scaleMeshes.push(m);
      }
  const scales = group('scales', scaleMeshes);
  // Label on a rear disc (nearer side), clear of the 「몸통」 label at the body centre.
  scales.userData[LABEL_CANDIDATES] = scaleMeshes.filter((m) => m.name.endsWith('-0-4'));

  const pair = (name: string, c: V, r: V, rot: V) =>
    group(
      name,
      ([-1, 1] as const).map((s) => fin(`${name}-${s < 0 ? 'l' : 'r'}`, [c[0], c[1], s * c[2]], r, [s * rot[0], s * rot[1], rot[2]])),
    );
  const fins = group('fins', [
    group('fin-dorsal', [fin('fin-dorsal-plate', [-0.1, H + 0.85, 0], [0.6, 0.35, 0.03], [0, 0, 0.12])]),
    pair('fin-pectoral', [0.55, H - 0.3, 0.42], [0.3, 0.1, 0.03], [0.5, 0.35, 0.3]),
    pair('fin-pelvic', [0.0, H - 0.72, 0.18], [0.26, 0.1, 0.03], [0.45, 0, 0.15]),
    group('fin-anal', [fin('fin-anal-plate', [-0.85, H - 0.75, 0], [0.32, 0.22, 0.03], [0, 0, -0.15])]),
    group('fin-tail', [
      fin('fin-tail-upper', [-2.0, H + 0.3, 0], [0.45, 0.2, 0.03], [0, 0, -0.6]),
      fin('fin-tail-lower', [-2.0, H - 0.3, 0], [0.45, 0.2, 0.03], [0, 0, 0.6]),
    ]),
  ]);
  for (const f of fins.children) if (f.children.length === 1) f.userData[LABEL_PART] = f.children[0];
  const tailFin = fins.getObjectByName('fin-tail')!;
  tailFin.userData[LABEL_PART] = tailFin.getObjectByName('fin-tail-upper'); // the upper tail lobe

  return group('fish', [body, head, mouth, eyes, gills, scales, fins]);
}

const BIRD_BODY = '#9b6a43';
const BIRD_BELLY = '#efd9b4';
const BIRD_WING = '#7c5233';
const BIRD_FEATHER = '#8a5d3a';
const BEAK = '#e8a33a';
const BIRD_LEG = '#d89a5a';

export function bird(spec: Extract<SpecimenSpec, { kind: 'bird' }>): Group {
  const color = spec.color ?? BIRD_BODY;
  const bodyC: V = [0, 1.55, 0];
  const bodyR: V = [0.85, 0.58, 0.52];
  const torso = ellipsoid('torso', bodyC, bodyR, color);
  const belly = ellipsoid('belly', [0.25, 1.38, 0], [0.62, 0.48, 0.49], BIRD_BELLY);
  const body = group('body', [torso, belly]);
  body.userData[LABEL_PART] = belly; // clear of the 「깃털」 label on the flank
  const head = ellipsoid('head', [0.95, 2.15, 0], [0.42, 0.42, 0.4], color);
  const eyes = group('eyes', ([-1, 1] as const).map((s) => eye(s < 0 ? 'eye-l' : 'eye-r', [1.18, 2.25, s * 0.3], s, [0.08, 0.09, 0.05], [0.055, 0.06, 0.03])));

  // Beak (부리): hard, pointed, no teeth — an upper and a lower part.
  const cone = (name: string, c: V, r: number, len: number) => {
    const m = new Mesh(UNIT_CONE, material(BEAK, { roughness: 0.4 }));
    m.name = name;
    m.position.set(...c);
    m.rotation.z = -Math.PI / 2; // tip toward +X
    m.scale.set(r, len, r);
    return m;
  };
  const beak = group('beak', [cone('beak-upper', [1.5, 2.13, 0], 0.12, 0.36), cone('beak-lower', [1.45, 2.06, 0], 0.08, 0.26)]);
  beak.userData[LABEL_PART] = beak.children[0];

  // Wings, half-open: lifted from the shoulders so both show from the side; primaries at the tip.
  const wing = (s: 1 | -1) => {
    const n = s < 0 ? 'wing-l' : 'wing-r';
    const plate = ellipsoid(`${n}-plate`, [-0.45, 0, s * 0.38], [0.7, 0.05, 0.38], BIRD_WING);
    const primaries = [0, 1, 2].map((i) => {
      const m = ellipsoid(`${n}-primary-${i + 1}`, [-1.0 - i * 0.05, 0.01 * i, s * (0.2 + i * 0.18)], [0.45, 0.03, 0.1], BIRD_WING);
      m.rotation.y = s * (0.15 + i * 0.12);
      return m;
    });
    const g = group(n, [plate, ...primaries]);
    g.position.set(0.35, 1.85, s * 0.42);
    g.rotation.x = -s * 1.15; // outer edge up
    g.userData[LABEL_PART] = plate;
    return g;
  };
  const wings = group('wings', [wing(-1), wing(1)]);

  const tail = group(
    'tail',
    [-1, 0, 1].map((i) => {
      const m = ellipsoid(`tail-feather-${i + 2}`, [-1.1, 1.35 + 0.02 * i, i * 0.12], [0.5, 0.04, 0.12], BIRD_WING);
      m.rotation.set(0, i * 0.2, 0.35);
      return m;
    }),
  );
  tail.userData[LABEL_PART] = tail.children[1];

  // Feathers (깃털): overlapping covert plates on both flanks of the body.
  const feathers: Mesh[] = [];
  for (const s of [-1, 1] as const)
    for (const [row, y] of [1.62, 1.38].entries())
      for (let col = 0; col < 4; col++) {
        const x = 0.25 - col * 0.28 - row * 0.14;
        const m = ellipsoid(`feather-${s < 0 ? 'l' : 'r'}-${row}-${col}`, onSurface(bodyC, bodyR, x, y, s), [0.2, 0.12, 0.03], BIRD_FEATHER);
        m.rotation.z = 0.2;
        feathers.push(m);
      }

  // Exactly two legs, one per side; each ends in a foot with 3 toes forward and 1 back.
  const legs = group(
    'legs',
    ([-1, 1] as const).map((s) => {
      const dx = s * 0.13; // one foot a little ahead, so both legs show from the side
      const g = limb(s < 0 ? 'leg-l' : 'leg-r', [[dx, 1.1, s * 0.2], [dx - 0.05, 0.55, s * 0.22], [dx + 0.1, 0.1, s * 0.22]], [0.05, 0.045], BIRD_LEG);
      g.userData[LABEL_PART] = g.children[2]; // the visible lower leg
      return g;
    }),
  );
  const feet = group(
    'feet',
    ([-1, 1] as const).map((s) => {
      const n = s < 0 ? 'foot-l' : 'foot-r';
      const dx = s * 0.13;
      const ankle: V = [dx + 0.1, 0.07, s * 0.22];
      const toe = (name: string, tip: V) => {
        const [m] = segment(ankle, tip, 0.03, BIRD_LEG, false);
        m!.name = name;
        return m!;
      };
      return group(n, [
        toe(`${n}-toe-front-1`, [dx + 0.42, 0.03, s * 0.12]),
        toe(`${n}-toe-front-2`, [dx + 0.45, 0.03, s * 0.22]),
        toe(`${n}-toe-front-3`, [dx + 0.42, 0.03, s * 0.34]),
        toe(`${n}-toe-back`, [dx - 0.15, 0.03, s * 0.22]),
      ]);
    }),
  );

  const feathersGroup = group('feathers', feathers);
  feathersGroup.userData[LABEL_CANDIDATES] = feathers.filter((m) => m.name.endsWith('-0-2')); // rear flank
  return group('bird', [body, head, eyes, beak, wings, tail, feathersGroup, legs, feet]);
}
