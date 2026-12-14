import { Box3, Mesh, Vector3, type MeshStandardMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { anchorBounds, anchorObject, missingAnchors } from './specimen-anchors';
import { buildSpecimen } from './specimen-geometry';
import { BEAN_STAGES, parseSpecimenSrc, specimenAnchors, type BeanStage } from './specimen-src';

const build = (stage: BeanStage) => {
  const spec = parseSpecimenSrc(`procedural:bean?stage=${stage}`);
  const g = buildSpecimen(spec)!;
  g.updateWorldMatrix(true, true);
  return { spec, g };
};

/** Leaf meshes under node:leaves (tagged userData.leaflets). */
const leafObjects = (g: Object3D) => {
  const out: Object3D[] = [];
  anchorObject(g, 'node:leaves')!.traverse((o) => {
    if (typeof o.userData.leaflets === 'number') out.push(o);
  });
  return out;
};

const WITH_SOIL = BEAN_STAGES.filter((s) => s !== 'seed');

describe('procedural bean: every stage provides its documented anchors', () => {
  it.each(BEAN_STAGES)('%s', (stage) => {
    const { spec, g } = build(stage);
    expect(g).not.toBeNull();
    expect(missingAnchors(g, specimenAnchors(spec))).toEqual([]);
  });

  it('seed: a lone seed, no soil, root or shoot', () => {
    const { g } = build('seed');
    for (const a of ['node:soil', 'node:root', 'node:stem', 'node:cotyledons', 'node:leaves']) expect(anchorObject(g, a)).toBeNull();
    // The hilum sits on the seed.
    const seed = anchorBounds(g, ['node:seed']);
    const hilum = anchorBounds(g, ['node:hilum']);
    expect(seed.intersectsBox(hilum)).toBe(true);
  });
});

describe('procedural bean: root first (germinating)', () => {
  const { g } = build('germinating');
  it('no shoot yet: no stem, cotyledons or leaves', () => {
    for (const a of ['node:stem', 'node:cotyledons', 'node:leaves']) expect(anchorObject(g, a)).toBeNull();
  });
  it('the root is entirely below the soil surface; nothing of the plant rises above it', () => {
    expect(anchorBounds(g, ['node:root']).max.y).toBeLessThanOrEqual(0.01);
    expect(anchorBounds(g, ['node:seed-coat']).max.y).toBeLessThanOrEqual(0.01);
  });
});

describe('procedural bean: soil block and roots', () => {
  it.each(WITH_SOIL)('%s: soil top at y = 0, root grows down into it', (stage) => {
    const { g } = build(stage);
    expect(anchorBounds(g, ['node:soil']).max.y).toBeCloseTo(0, 2);
    expect(anchorBounds(g, ['node:root']).min.y).toBeLessThan(0);
    // The soil block contains the roots.
    const soil = anchorBounds(g, ['node:soil']);
    expect(soil.min.y).toBeLessThanOrEqual(anchorBounds(g, ['node:root']).min.y);
  });
  it.each(WITH_SOIL)('%s: soil is translucent so the roots stay visible', (stage) => {
    const soil = anchorObject(build(stage).g, 'node:soil')!;
    const meshes: Object3D[] = [];
    soil.traverse((o) => {
      if (o instanceof Mesh) meshes.push(o as Object3D);
    });
    expect(meshes.length).toBeGreaterThan(0);
    for (const m of meshes) {
      const mat = (m as Mesh).material as unknown as { transparent: boolean; opacity: number; depthWrite: boolean };
      expect(mat.transparent).toBe(true);
      expect(mat.opacity).toBeLessThanOrEqual(0.5);
      expect(mat.depthWrite).toBe(false);
    }
  });
});

describe('procedural bean: cotyledons come above ground (epigeal)', () => {
  it.each(['sprout', 'seedling'] as const)('%s', (stage) => {
    const { g } = build(stage);
    expect(anchorBounds(g, ['node:cotyledons']).min.y).toBeGreaterThan(0);
    expect(anchorObject(g, 'node:cotyledons')!.children).toHaveLength(2);
  });
  it('sprout: no true leaves yet', () => expect(anchorObject(build('sprout').g, 'node:leaves')).toBeNull());
  it('sprout: the empty seed coat lies visible on the soil, apart from the cotyledons', () => {
    const { g } = build('sprout');
    expect(anchorBounds(g, ['node:seed-coat']).max.y).toBeGreaterThan(0);
    expect(anchorBounds(g, ['node:seed-coat']).intersectsBox(anchorBounds(g, ['node:cotyledons']))).toBe(false);
  });
  it('seedling: the cotyledons are shrinking and yellowing (smaller and less green than in the sprout)', () => {
    const size = (s: BeanStage) => anchorBounds(build(s).g, ['node:cotyledons']).getSize(new Vector3());
    const vol = (v: Vector3) => v.x * v.y * v.z;
    expect(vol(size('seedling'))).toBeLessThan(vol(size('sprout')));
    const hue = (s: BeanStage) => {
      const m = anchorObject(build(s).g, 'node:cotyledons')!.children[0] as Mesh;
      return (m.material as MeshStandardMaterial).color.getHSL({ h: 0, s: 0, l: 0 }).h;
    };
    expect(hue('seedling')).toBeLessThan(hue('sprout')); // toward yellow
  });
});

describe('procedural bean: first true leaves are a simple pair, later leaves trifoliate', () => {
  it('seedling: exactly 2 simple leaves, above the cotyledons', () => {
    const { g } = build('seedling');
    const leaves = leafObjects(g);
    expect(leaves).toHaveLength(2);
    for (const l of leaves) expect(l.userData.leaflets).toBe(1);
    expect(anchorBounds(g, ['node:leaves']).min.y).toBeGreaterThan(anchorBounds(g, ['node:cotyledons']).min.y);
  });
  it.each(['flowering', 'fruiting'] as const)('%s: every leaf has 3 leaflets; cotyledons gone', (stage) => {
    const { g } = build(stage);
    const leaves = leafObjects(g);
    expect(leaves.length).toBeGreaterThanOrEqual(2);
    for (const l of leaves) {
      expect(l.userData.leaflets).toBe(3);
      expect(l.children.filter((c) => c instanceof Mesh && c.name.startsWith('leaflet'))).toHaveLength(3);
    }
    expect(anchorObject(g, 'node:cotyledons')).toBeNull();
  });
});

describe('procedural bean: flowers and pods', () => {
  it('flowering: flowers sit on the plant above the soil', () => {
    const { g } = build('flowering');
    expect(anchorObject(g, 'node:flowers')!.children.length).toBeGreaterThan(0);
    expect(anchorBounds(g, ['node:flowers']).min.y).toBeGreaterThan(0);
  });
  it('fruiting: 3–5 seeds, each inside the pods', () => {
    const { g } = build('fruiting');
    const seeds = anchorObject(g, 'node:seeds')!.children;
    expect(seeds.length).toBeGreaterThanOrEqual(3);
    expect(seeds.length).toBeLessThanOrEqual(5);
    const pods = anchorBounds(g, ['node:pods']);
    for (const s of seeds) expect(pods.containsBox(new Box3().setFromObject(s))).toBe(true);
    expect(pods.min.y).toBeGreaterThan(0);
  });
  it.each([
    ['flowering', 'node:flowers'],
    ['fruiting', 'node:pods'],
  ] as const)('%s: each flower or pod sits in a leaf axil, on the same side as its leaf', (stage, anchor) => {
    const { g } = build(stage);
    const leaves = anchorObject(g, 'node:leaves')!;
    const tagged = anchorObject(g, anchor)!.children.filter((c) => typeof c.userData.axil === 'number');
    expect(tagged.length).toBeGreaterThan(0);
    const cx = (o: Object3D) => new Box3().setFromObject(o).getCenter(new Vector3()).x;
    for (const o of tagged) {
      const leaf = leaves.getObjectByName(`leaf-${o.userData.axil as number}`)!;
      expect(leaf).toBeDefined();
      const lx = cx(leaf);
      const x = cx(o);
      // Closer to its own leaf than to the mirror of that leaf on the opposite side of the stem.
      expect(Math.abs(x - lx)).toBeLessThan(Math.abs(x + lx));
    }
  });
});

describe('procedural bean: the plant grows taller', () => {
  it('sprout → seedling → flowering', () => {
    const h = (s: BeanStage) => anchorBounds(build(s).g).max.y;
    expect(h('seedling')).toBeGreaterThan(h('sprout'));
    expect(h('flowering')).toBeGreaterThan(h('seedling'));
  });
});
