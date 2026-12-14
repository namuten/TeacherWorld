import { Box3, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { anchorBounds, anchorCentre, anchorLabelPoint, anchorObject, missingAnchors } from './specimen-anchors';
import { buildSpecimen } from './specimen-geometry';
import { parseSpecimenSrc, specimenAnchors } from './specimen-src';

const build = (src: string) => {
  const spec = parseSpecimenSrc(src);
  const g = buildSpecimen(spec)!;
  g.updateWorldMatrix(true, true);
  return { spec, g };
};
const cx = (g: Object3D, a: string) => anchorCentre(g, a)!.x;
const meshesUnder = (o: Object3D) => {
  const out: Object3D[] = [];
  o.traverse((x) => {
    if (x instanceof Mesh) out.push(x as Object3D);
  });
  return out;
};

describe('procedural fish: gills, scales and five kinds of fins', () => {
  const { spec, g } = build('procedural:fish');
  const anchors = specimenAnchors(spec);

  it('every documented anchor resolves; head toward +X', () => {
    expect(missingAnchors(g, anchors)).toEqual([]);
    expect(cx(g, 'node:head')).toBeGreaterThan(cx(g, 'node:body'));
  });

  it('the mouth is at the front, the tail fin at the back', () => {
    const xs = anchors.map((a) => cx(g, a));
    expect(cx(g, 'node:mouth')).toBe(Math.max(...xs));
    expect(cx(g, 'node:fin-tail')).toBe(Math.min(...xs));
  });

  it('the gill cover sits behind the eye, in front of the body centre', () => {
    const gx = cx(g, 'node:gills');
    expect(gx).toBeLessThan(cx(g, 'node:eyes'));
    expect(gx).toBeGreaterThan(cx(g, 'node:body'));
  });

  it('node:fins holds exactly the five named fins; paired fins come in pairs', () => {
    expect(anchorObject(g, 'node:fins')!.children.map((c) => c.name).sort()).toEqual(['fin-anal', 'fin-dorsal', 'fin-pectoral', 'fin-pelvic', 'fin-tail']);
    expect(meshesUnder(anchorObject(g, 'node:fin-pectoral')!)).toHaveLength(2);
    expect(meshesUnder(anchorObject(g, 'node:fin-pelvic')!)).toHaveLength(2);
    // Dorsal on top, anal and pelvic underneath.
    const body = anchorCentre(g, 'node:body')!;
    expect(anchorCentre(g, 'node:fin-dorsal')!.y).toBeGreaterThan(body.y);
    expect(anchorCentre(g, 'node:fin-anal')!.y).toBeLessThan(body.y);
    expect(anchorCentre(g, 'node:fin-pelvic')!.y).toBeLessThan(body.y);
  });

  it('the tail stalk is body flesh, not part of the fins (fin highlight tints only fins)', () => {
    expect(anchorObject(g, 'node:fin-tail')!.getObjectByName('tail-stalk')).toBeUndefined();
    expect(anchorObject(g, 'node:fins')!.getObjectByName('tail-stalk')).toBeUndefined();
    expect(anchorObject(g, 'node:body')!.getObjectByName('tail-stalk')).toBeDefined();
  });

  it('scales cover the body flank (many small overlapping pieces on the body)', () => {
    const scales = meshesUnder(anchorObject(g, 'node:scales')!);
    expect(scales.length).toBeGreaterThanOrEqual(12);
    const body = anchorBounds(g, ['node:body']).expandByScalar(0.05);
    for (const s of scales) expect(body.containsPoint(new Box3().setFromObject(s).getCenter(new Vector3()))).toBe(true);
  });

  it('node:gills sits on the gill cover (its label point is on a cover plate)', () => {
    const gills = anchorObject(g, 'node:gills')!;
    const covers = gills.children.filter((c) => c.name.startsWith('gill-cover'));
    expect(covers).toHaveLength(2);
    const eye = new Vector3(0, 1.2, 20); // looking at the right (+Z) flank
    const p = anchorLabelPoint(g, 'node:gills', eye)!;
    expect(new Box3().setFromObject(gills.getObjectByName('gill-cover-r')!).containsPoint(p)).toBe(true);
  });

  it('no legs, wings or feathers', () => {
    for (const a of ['node:legs', 'node:wings', 'node:feathers', 'node:beak']) expect(anchorObject(g, a)).toBeNull();
  });
});

describe('procedural bird: 2 legs, 2 wings, a toothless beak, feathers', () => {
  const { spec, g } = build('procedural:bird');
  const anchors = specimenAnchors(spec);

  it('every documented anchor resolves; head toward +X; the beak is the front-most part', () => {
    expect(missingAnchors(g, anchors)).toEqual([]);
    expect(cx(g, 'node:head')).toBeGreaterThan(cx(g, 'node:body'));
    expect(cx(g, 'node:beak')).toBe(Math.max(...anchors.map((a) => cx(g, a))));
  });

  it('exactly 2 legs and 2 wings, one per side', () => {
    expect(anchorObject(g, 'node:legs')!.children.map((c) => c.name).sort()).toEqual(['leg-l', 'leg-r']);
    expect(anchorObject(g, 'node:wings')!.children.map((c) => c.name).sort()).toEqual(['wing-l', 'wing-r']);
    expect(anchorCentre(g, 'node:leg-l')!.z).toBeLessThan(0);
    expect(anchorCentre(g, 'node:leg-r')!.z).toBeGreaterThan(0);
    expect(anchorCentre(g, 'node:wing-l')!.z).toBeLessThan(0);
    expect(anchorCentre(g, 'node:wing-r')!.z).toBeGreaterThan(0);
  });

  it('stands on its feet: feet on y = 0, the lowest part; 3 toes forward + 1 back per foot', () => {
    const feet = anchorBounds(g, ['node:feet']);
    expect(feet.min.y).toBeCloseTo(0, 1);
    expect(feet.min.y).toBeLessThanOrEqual(anchorBounds(g).min.y + 1e-6);
    const foot = anchorObject(g, 'node:feet')!.children;
    expect(foot).toHaveLength(2);
    for (const f of foot) {
      const toes = f.children.filter((c) => c.name.includes('toe'));
      expect(toes).toHaveLength(4);
      expect(toes.filter((t) => t.name.includes('back'))).toHaveLength(1);
    }
  });

  it('the beak has no teeth', () => {
    const names: string[] = [];
    anchorObject(g, 'node:beak')!.traverse((o) => names.push(o.name));
    expect(names.some((n) => /teeth|tooth/.test(n))).toBe(false);
    expect(g.getObjectByName('teeth')).toBeUndefined();
  });

  it('feathers are layered on the body / wing surface', () => {
    const feathers = meshesUnder(anchorObject(g, 'node:feathers')!);
    expect(feathers.length).toBeGreaterThanOrEqual(6);
  });

  it('no gills, scales or fins', () => {
    for (const a of ['node:gills', 'node:scales', 'node:fins']) expect(anchorObject(g, a)).toBeNull();
  });
});
