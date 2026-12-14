import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Box3, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { anchorBounds, anchorCentre, anchorObject, anchorSphere, applyHighlights, missingAnchors, SPECIMEN_MIN_RADIUS, specimenRestOffset } from './specimen-anchors';
import { buildSpecimen } from './specimen-geometry';
import { parseSpecimenSrc, specimenAnchors, specimenBackdrop, type SpecimenSpec } from './specimen-src';

const build = (src: string) => {
  const spec = parseSpecimenSrc(src);
  const g = buildSpecimen(spec)!;
  g.updateWorldMatrix(true, true);
  return { spec, g };
};

/** Start point (world) of a limb's first segment: the attachment to the body. */
function attachPoint(limb: Object3D): Vector3 {
  const seg = limb.children[0] as Mesh;
  const dir = new Vector3(0, 1, 0).applyQuaternion(seg.quaternion);
  return seg.position.clone().addScaledVector(dir, -seg.scale.y / 2);
}
/** Total length of a limb's segments. */
const limbLength = (limb: Object3D) => limb.children.filter((c) => (c as Mesh).geometry?.type === 'CylinderGeometry').reduce((s, c) => s + c.scale.y, 0);
/** Is p on/inside the ellipsoid mesh (unit sphere scaled)? */
function inEllipsoid(m: Object3D, p: Vector3, slack = 1.05): boolean {
  const d = p.clone().sub(m.position);
  return (d.x / m.scale.x) ** 2 + (d.y / m.scale.y) ** 2 + (d.z / m.scale.z) ** 2 <= slack * slack;
}

describe('parseSpecimenSrc', () => {
  it('reads the procedural scheme with safe defaults; anything else is a GLB', () => {
    expect(parseSpecimenSrc('procedural:insect?variant=ant')).toEqual({ kind: 'insect', variant: 'ant', wings: 0, color: null, scale: 1 });
    expect(parseSpecimenSrc('procedural:insect')).toMatchObject({ variant: 'ant', wings: 0 });
    expect(parseSpecimenSrc('procedural:insect?variant=butterfly')).toMatchObject({ wings: 4 });
    expect(parseSpecimenSrc('procedural:insect?variant=bee&wings=2&scale=2&color=%23ff0000')).toMatchObject({ wings: 2, scale: 2, color: '#ff0000' });
    expect(parseSpecimenSrc('procedural:spider')).toEqual({ kind: 'spider', color: null, scale: 1 });
    expect(parseSpecimenSrc('assets/content/insect/ant.glb')).toEqual({ kind: 'glb', src: 'assets/content/insect/ant.glb' });
    expect(parseSpecimenSrc('procedural:insect?variant=moth')).toMatchObject({ kind: 'unknown' });
    expect(parseSpecimenSrc('procedural:insect?wings=3')).toMatchObject({ kind: 'unknown' });
    expect(parseSpecimenSrc('procedural:snail')).toMatchObject({ kind: 'unknown' });
    expect(parseSpecimenSrc('procedural:spider?scale=-1')).toMatchObject({ scale: 1 });
    expect(buildSpecimen({ kind: 'glb', src: 'x.glb' })).toBeNull();
  });

  it('reads bean (6 growth stages, default seed), fish and bird', () => {
    expect(parseSpecimenSrc('procedural:bean')).toEqual({ kind: 'bean', stage: 'seed', color: null, scale: 1 });
    expect(parseSpecimenSrc('procedural:bean?stage=flowering')).toMatchObject({ kind: 'bean', stage: 'flowering' });
    expect(parseSpecimenSrc('procedural:bean?stage=flower')).toEqual({ kind: 'unknown', src: 'procedural:bean?stage=flower', reason: 'unknown bean stage "flower"' });
    expect(parseSpecimenSrc('procedural:fish')).toEqual({ kind: 'fish', color: null, scale: 1 });
    expect(parseSpecimenSrc('procedural:bird?scale=2')).toMatchObject({ kind: 'bird', scale: 2 });
    expect(parseSpecimenSrc('procedural:fish?color=%23ff8800')).toMatchObject({ color: '#ff8800' });
  });
});

describe('specimenAnchors: plant and animal contract (spec table)', () => {
  const a = (src: string) => specimenAnchors(parseSpecimenSrc(src));
  const n = (...names: string[]) => names.map((x) => `node:${x}`);
  it('bean stages', () => {
    expect(a('procedural:bean?stage=seed')).toEqual(n('seed', 'seed-coat', 'hilum'));
    expect(a('procedural:bean?stage=germinating')).toEqual(n('seed-coat', 'root', 'soil'));
    expect(a('procedural:bean?stage=sprout')).toEqual(n('seed-coat', 'root', 'cotyledons', 'stem', 'soil'));
    expect(a('procedural:bean?stage=seedling')).toEqual(n('root', 'stem', 'cotyledons', 'leaves', 'soil'));
    expect(a('procedural:bean?stage=flowering')).toEqual(n('root', 'stem', 'leaves', 'flowers', 'soil'));
    expect(a('procedural:bean?stage=fruiting')).toEqual(n('root', 'stem', 'leaves', 'pods', 'seeds', 'soil'));
  });
  it('fish and bird', () => {
    expect(a('procedural:fish')).toEqual(n('head', 'eyes', 'mouth', 'gills', 'body', 'scales', 'fins', 'fin-dorsal', 'fin-pectoral', 'fin-pelvic', 'fin-anal', 'fin-tail'));
    expect(a('procedural:bird')).toEqual(n('head', 'eyes', 'beak', 'body', 'feathers', 'wings', 'wing-l', 'wing-r', 'tail', 'legs', 'leg-l', 'leg-r', 'feet'));
  });
});

describe('specimenRestOffset (workspace placement)', () => {
  const box = new Box3(new Vector3(-2, 1, -0.5), new Vector3(4, 3, 1.5));
  it('floor: lowest point on y = 0, centred in X/Z', () => {
    expect(specimenRestOffset(box, 'floor').toArray()).toEqual([-1, -1, -0.5]);
  });
  it('water: the fish floats clear of where the floor was', () => {
    const { g } = build('procedural:fish');
    const b = anchorBounds(g);
    const o = specimenRestOffset(b, 'water');
    const lifted = b.clone().translate(o);
    expect(lifted.min.y).toBeGreaterThanOrEqual(0.5);
    expect(lifted.min.y).toBeGreaterThanOrEqual((b.max.y - b.min.y) * 0.5 - 1e-9);
    expect(lifted.getCenter(new Vector3()).x).toBeCloseTo(0, 9);
    expect(lifted.getCenter(new Vector3()).z).toBeCloseTo(0, 9);
  });
});

describe('specimenBackdrop', () => {
  it('water only for the fish', () => {
    expect(specimenBackdrop(parseSpecimenSrc('procedural:fish'))).toBe('water');
    for (const src of ['procedural:insect', 'procedural:spider', 'procedural:bird', 'procedural:bean?stage=sprout', 'x.glb', 'procedural:snail'])
      expect(specimenBackdrop(parseSpecimenSrc(src))).toBe('floor');
  });
});

describe('procedural insect (ant): accurate body plan', () => {
  const { spec, g } = build('procedural:insect?variant=ant');

  it('every documented anchor resolves; no wings on the worker ant', () => {
    expect(missingAnchors(g, specimenAnchors(spec))).toEqual([]);
    expect(anchorObject(g, 'node:wings')).toBeNull();
    expect(anchorObject(g, 'node:cephalothorax')).toBeNull();
  });

  it('three body parts in order head → thorax → abdomen along +X; the petiole (waist) belongs to the abdomen', () => {
    const x = (a: string) => anchorCentre(g, a)!.x;
    expect(x('node:head')).toBeGreaterThan(x('node:thorax'));
    expect(x('node:thorax')).toBeGreaterThan(x('node:abdomen'));
    expect(anchorObject(g, 'node:abdomen')!.getObjectByName('petiole')).toBeDefined();
    expect(anchorObject(g, 'node:thorax')!.getObjectByName('petiole')).toBeUndefined();
  });

  it('exactly 6 legs, 3 per side, all attached on the thorax, feet on the floor', () => {
    const legs = anchorObject(g, 'node:legs')!.children;
    expect(legs.map((l) => l.name).sort()).toEqual(['leg-l1', 'leg-l2', 'leg-l3', 'leg-r1', 'leg-r2', 'leg-r3']);
    const thorax = anchorObject(g, 'node:thorax')!;
    const head = anchorObject(g, 'node:head')!;
    for (const leg of legs) {
      expect(inEllipsoid(thorax, attachPoint(leg))).toBe(true);
      expect(inEllipsoid(head, attachPoint(leg))).toBe(false);
      const side = leg.name.includes('-l') ? -1 : 1; // left = −Z
      expect(Math.sign(attachPoint(leg).z)).toBe(side);
    }
    const min = anchorSphere(g)!;
    expect(min.radius).toBeGreaterThan(2);
    expect(Math.min(...legs.flatMap((l) => l.children.map((c) => c.position.y - c.scale.y / 2)))).toBeLessThan(0.1);
  });

  it('two elbowed antennae on the head; two compound eyes', () => {
    const ants = anchorObject(g, 'node:antennae')!.children;
    expect(ants.map((a) => a.name).sort()).toEqual(['antenna-l', 'antenna-r']);
    const head = anchorObject(g, 'node:head')!;
    for (const a of ants) {
      expect(inEllipsoid(head, attachPoint(a))).toBe(true);
      const segs = a.children.filter((c) => (c as Mesh).geometry?.type === 'CylinderGeometry');
      expect(segs).toHaveLength(2);
      const d = (m: Object3D) => new Vector3(0, 1, 0).applyQuaternion(m.quaternion);
      expect(d(segs[0]!).angleTo(d(segs[1]!))).toBeGreaterThan(0.6); // elbow
    }
    expect(anchorObject(g, 'node:eyes')!.children).toHaveLength(2);
  });

  it('winged variants carry 2 or 4 wings', () => {
    const wings = (src: string) => anchorObject(build(src).g, 'node:wings')?.children.length ?? 0;
    expect(wings('procedural:insect?variant=bee')).toBe(4);
    expect(wings('procedural:insect?variant=butterfly')).toBe(4);
    expect(wings('procedural:insect?variant=beetle&wings=2')).toBe(2);
    for (const v of ['bee', 'beetle', 'butterfly']) {
      const b = build(`procedural:insect?variant=${v}`);
      expect(missingAnchors(b.g, specimenAnchors(b.spec))).toEqual([]);
      expect(anchorObject(b.g, 'node:legs')!.children).toHaveLength(6);
    }
  });
});

describe('procedural spider: not an insect', () => {
  const { spec, g } = build('procedural:spider');

  it('2 body parts, 8 legs all on the cephalothorax, no antennae, no wings, no head/thorax', () => {
    expect(missingAnchors(g, specimenAnchors(spec))).toEqual([]);
    for (const a of ['node:antennae', 'node:wings', 'node:head', 'node:thorax']) expect(anchorObject(g, a)).toBeNull();
    const legs = anchorObject(g, 'node:legs')!.children;
    expect(legs).toHaveLength(8);
    const ct = anchorObject(g, 'node:cephalothorax')!;
    for (const leg of legs) expect(inEllipsoid(ct, attachPoint(leg))).toBe(true);
  });

  it('pedipalps: 2 short thin feelers at the front, not counted as legs (A03 accuracy ask)', () => {
    const palps = anchorObject(g, 'node:pedipalps')!.children;
    expect(palps).toHaveLength(2);
    const legs = anchorObject(g, 'node:legs')!;
    expect(legs.getObjectByName('pedipalp-l')).toBeUndefined();
    const shortestLeg = Math.min(...legs.children.map(limbLength));
    for (const p of palps) {
      expect(limbLength(p)).toBeLessThan(shortestLeg / 3);
      expect(attachPoint(p).x).toBeGreaterThan(anchorCentre(g, 'node:cephalothorax')!.x); // at the mouth (front)
      const legR = (legs.children[0]!.children[0] as Mesh).scale.x;
      expect((p.children[0] as Mesh).scale.x).toBeLessThan(legR); // thinner than a leg
    }
    expect(anchorObject(g, 'node:spinnerets')!.children.length).toBeGreaterThan(0);
  });
});

describe('anchor helpers (GLB path uses the same node names)', () => {
  it('resolves node: anchors on any loaded scene, frames with a minimum radius, and tints highlights', () => {
    const scene = new Group();
    const head = new Mesh(undefined, new MeshStandardMaterial());
    head.name = 'head';
    const body = new Mesh(undefined, new MeshStandardMaterial());
    body.name = 'thorax';
    body.position.set(-1, 0, 0);
    scene.add(head, body);
    expect(anchorObject(scene, 'node:head')).toBe(head);
    expect(anchorObject(scene, 'head')).toBeNull(); // only the node: form
    expect(missingAnchors(scene, ['node:head', 'node:legs', 'node:legs'])).toEqual(['node:legs']);
    const { g } = build('procedural:insect?variant=ant');
    expect(anchorSphere(g, ['node:eyes'])!.radius).toBe(SPECIMEN_MIN_RADIUS);
    applyHighlights(g, ['node:thorax']);
    const mat = (o: Object3D) => ((o as Mesh).material as MeshStandardMaterial).emissive.getHex();
    expect(mat(anchorObject(g, 'node:thorax')!)).not.toBe(0);
    expect(mat(anchorObject(g, 'node:head')!)).toBe(0);
    applyHighlights(g, []);
    expect(mat(anchorObject(g, 'node:thorax')!)).toBe(0);
  });
});

/** Every content observe step with a procedural model: all hotspot anchors resolve (Leader decision 2). */
describe('content hotspots resolve on their procedural specimens', () => {
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.json')) files.push(p);
    }
  };
  walk(join(process.cwd(), 'content/labs'));
  const cases: { file: string; step: string; src: string; anchors: string[] }[] = [];
  for (const file of files) {
    const json = JSON.parse(readFileSync(file, 'utf8')) as { steps?: { id: string; kind: string; subject?: { type: string; model?: { src: string }; hotspots?: { anchor: string }[] } }[] };
    for (const s of json.steps ?? []) {
      const src = s.subject?.type === 'model' ? s.subject.model?.src : undefined;
      if (src?.startsWith('procedural:')) cases.push({ file, step: s.id, src, anchors: (s.subject!.hotspots ?? []).map((h) => h.anchor) });
    }
  }

  it('scanned the content tree', () => expect(files.length).toBeGreaterThan(0));
  it.each(cases.map((c) => [`${c.file.split('content/')[1]} › ${c.step}`, c] as const))('%s', (_n, c) => {
    const spec: SpecimenSpec = parseSpecimenSrc(c.src);
    expect(['insect', 'spider', 'bean', 'fish', 'bird']).toContain(spec.kind);
    expect(missingAnchors(buildSpecimen(spec)!, c.anchors)).toEqual([]);
  });
});
