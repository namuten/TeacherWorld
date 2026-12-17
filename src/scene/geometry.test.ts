import type { BufferGeometry } from 'three';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { PartDefinition } from '@/contracts';
import { PartCatalog } from '@/contracts';
import catalogJson from '@content/catalogs/making-parts.json';
import { partGeometry } from './geometry';
import { partColor } from './palette';

type Proc = Extract<PartDefinition['geometry'], { kind: 'procedural' }>;

function def(g: Omit<Proc, 'kind'>, size: [number, number, number] = [4, 2, 1]): PartDefinition {
  return { id: 'test-part', geometry: { kind: 'procedural', ...g }, size } as unknown as PartDefinition;
}

function box(g: BufferGeometry) {
  g.computeBoundingBox();
  return g.boundingBox!;
}

const SQUARE: [number, number][] = [[0, 0], [4, 0], [4, 2], [0, 2]];

describe('profile geometry', () => {
  it('marks add strokes on both faces without leaving the plate', () => {
    const plain = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE }));
    const marked = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, marks: [{ points: [[1, 1], [3, 1]] }] }));
    expect(marked.getAttribute('position').count).toBeGreaterThan(plain.getAttribute('position').count);
    const b = box(marked);
    expect(b.max.z).toBeGreaterThan(0.25);
    expect(b.max.z).toBeLessThanOrEqual(0.25 + 0.03);
    expect(b.min.z).toBeLessThan(-0.25);
    expect(b.min.z).toBeGreaterThanOrEqual(-0.25 - 0.03);
  });
  it('cache key includes marks', () => {
    const a = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, marks: [{ points: [[1, 1], [3, 1]] }] }));
    const b = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, marks: [{ points: [[1, 1.5], [3, 1.5]] }] }));
    expect(a).not.toBe(b);
  });
  it('skips invalid marks', () => {
    const plain = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE }));
    const bad = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, marks: [{ points: [[Number.NaN, 1], [3, 1]] }, { points: [[1, 1]] }] }));
    expect(bad.getAttribute('position').count).toBe(plain.getAttribute('position').count);
  });
  it('extrudes the outline centred on z', () => {
    const b = box(partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE })));
    expect(b.min.x).toBeCloseTo(0);
    expect(b.min.y).toBeCloseTo(0);
    expect(b.min.z).toBeCloseTo(-0.25);
    expect(b.max.x).toBeCloseTo(4);
    expect(b.max.y).toBeCloseTo(2);
    expect(b.max.z).toBeCloseTo(0.25);
  });

  it('cutting a hole adds vertices', () => {
    const plain = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE }));
    const holed = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, holes: [{ x: 2, y: 1, r: 0.4 }] }));
    expect(holed.getAttribute('position').count).toBeGreaterThan(plain.getAttribute('position').count);
  });

  it('caches by outline and holes, not only params', () => {
    const a = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE }));
    const b = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: [[0, 0], [3, 0], [3, 2]] }));
    const c = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE }));
    expect(a).not.toBe(b);
    expect(a).toBe(c);
  });

  it('falls back to the size box on degenerate input', () => {
    const same = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: [[1, 1], [1, 1], [1, 1]] }, [3, 2, 1]));
    expect(box(same).max.x - box(same).min.x).toBeCloseTo(3);
    const nan = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: [[0, 0], [NaN, 0], [1, 1]] }, [3, 2, 1]));
    expect(box(nan).max.y - box(nan).min.y).toBeCloseTo(2);
    const badHole = partGeometry(def({ primitive: 'profile', params: { thickness: 0.5 }, outline: SQUARE, holes: [{ x: NaN, y: 1, r: 0.3 }] }));
    expect(badHole.getAttribute('position').count).toBeGreaterThan(0);
  });
});

describe('wheel geometry', () => {
  /** z of the first surface hit by a ray shot straight down the axle (from +z or -z) at radius r. */
  const hitZ = (g: BufferGeometry, r: number, from: 1 | -1 = 1) => {
    const ray = new Raycaster(new Vector3(r, 0, 5 * from), new Vector3(0, 0, -from));
    return ray.intersectObject(new Mesh(g, new MeshBasicMaterial({ side: DoubleSide })))[0]?.point.z;
  };
  const RING = { radius: 2, width: 2, tyre: 0, drum: 1, ring: 1 };
  it('ring: 1 drum opens a centre hole on the +z face down to the core', () => {
    const plain = partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 2, tyre: 0, drum: 1 } }));
    const ring = partGeometry(def({ primitive: 'wheel', params: RING }));
    expect(hitZ(plain, 0.5)).toBeCloseTo(1, 2);
    expect(hitZ(ring, 0.5)!).toBeLessThan(0.8);
  });
  it('ring: 1 drum shows the hole disc inside the wider ring', () => {
    const ring = partGeometry(def({ primitive: 'wheel', params: RING }));
    const discTop = hitZ(ring, 0.75)!;
    expect(discTop).toBeGreaterThan(0.8);
    expect(discTop).toBeLessThan(0.98);
    expect(hitZ(ring, 1.5)).toBeCloseTo(1, 2);
  });
  it('ring: 1 drum keeps the -z face closed and the same outer size', () => {
    const ring = partGeometry(def({ primitive: 'wheel', params: RING }));
    expect(hitZ(ring, 0.5, -1)).toBeCloseTo(-1, 2);
    const b = box(ring);
    expect(b.max.x).toBeLessThanOrEqual(2.0001);
    expect(b.max.z).toBeCloseTo(1.01, 1);
    expect(b.min.z).toBeCloseTo(-1.01, 1);
  });
  const verts = (g: BufferGeometry) => {
    const a = g.getAttribute('position');
    return Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)] as const);
  };
  it('drum faces carry a rim groove ring near the edge', () => {
    const drum = partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 2, tyre: 0, drum: 1 } }));
    const onFace = verts(drum).filter(([x, y, z]) => Math.abs(Math.abs(z) - 1.005) < 0.004 && Math.hypot(x, y) > 1.75 && Math.hypot(x, y) < 1.9);
    expect(onFace.length).toBeGreaterThan(0);
  });
  it('drum shows crown-hub prongs in the gap between the face discs', () => {
    const drum = partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 2, tyre: 0, drum: 1 } }));
    const prong = verts(drum).filter(([x, y, z]) => Math.abs(z) <= 0.76 && Math.hypot(x, y) > 1.71 && Math.hypot(x, y) < 1.8);
    expect(prong.length).toBeGreaterThan(0);
  });
  it('drum: 1 is a layered MDF drum of full width', () => {
    const disc = partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 2, tyre: 0 } }));
    const drum = partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 2, tyre: 0, drum: 1 } }));
    const b = box(drum);
    expect(b.max.x).toBeLessThanOrEqual(2.0001);
    expect(b.max.x).toBeGreaterThan(1.9);
    expect(b.max.z).toBeCloseTo(1.01, 1);
    expect(b.min.z).toBeCloseTo(-1.01, 1);
    expect(drum.getAttribute('position').count).toBeGreaterThan(disc.getAttribute('position').count);
  });
  it('default wheel keeps the torus tyre', () => {
    const b = box(partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 1 } })));
    expect(b.max.x).toBeCloseTo(2.03);
    expect(b.max.z).toBeCloseTo(0.51);
  });

  it('tyre: 0 is a flat disc', () => {
    const b = box(partGeometry(def({ primitive: 'wheel', params: { radius: 2, width: 1, tyre: 0 } })));
    expect(b.max.x).toBeLessThanOrEqual(2.0001);
    expect(b.max.x).toBeGreaterThan(1.9);
    expect(b.max.z).toBeCloseTo(0.51);
    expect(b.min.z).toBeCloseTo(-0.51);
  });
});

describe('motor geometry (CR-10)', () => {
  const MOTOR = { radius: 0.7, length: 1.6, shaft: 1.5, wheelRadius: 0.45, wheelAt: 1 };
  it('is a can outside the mount face with the shaft and orange wheel reaching in along -z', () => {
    const b = box(partGeometry(def({ primitive: 'motor', params: MOTOR })));
    expect(b.max.x).toBeCloseTo(0.7, 1);
    expect(b.min.x).toBeCloseTo(-0.7, 1);
    expect(b.max.z).toBeGreaterThan(1.6);
    expect(b.max.z).toBeLessThan(1.8);
    expect(b.min.z).toBeCloseTo(-1.5, 1);
  });
  it('carries its own grey and orange vertex colours', () => {
    const c = partGeometry(def({ primitive: 'motor', params: MOTOR })).getAttribute('color');
    const rgb = Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)] as const);
    expect(rgb.some(([r, g, b]) => r > 0.85 && g < 0.6 && b < 0.3)).toBe(true); // orange wheel
    expect(rgb.some(([r, g, b]) => Math.abs(r - g) < 0.06 && Math.abs(g - b) < 0.08 && r > 0.6)).toBe(true); // grey can
  });
});

describe('switch and holder geometry (CR-11)', () => {
  const colours = (g: BufferGeometry) => {
    const c = g.getAttribute('color');
    return Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)] as const);
  };
  const isRed = ([r, g, b]: readonly number[]) => r! > 0.75 && g! < 0.4 && b! < 0.4;
  const isBlack = ([r, g, b]: readonly number[]) => r! < 0.25 && g! < 0.25 && b! < 0.28;
  const isMetal = ([r, g, b]: readonly number[]) => r! > 0.6 && Math.abs(r! - b!) < 0.1 && Math.abs(r! - g!) < 0.06;
  it('switch: black body through the mount face, red rocker outside, two metal pins at the back', () => {
    const g = partGeometry(def({ primitive: 'switch', params: {} }));
    const b = box(g);
    expect(b.max.z).toBeGreaterThan(0.2); // rocker outside the plate
    expect(b.min.z).toBeLessThan(-1.1); // body and pins reach in
    const c = colours(g);
    expect(c.some(isRed)).toBe(true);
    expect(c.some(isBlack)).toBe(true);
    // Two pins (owner, 2026-12-17): metal vertices sit at exactly two x positions.
    const pos = g.getAttribute('position');
    const pinX = new Set<number>();
    c.forEach((rgb, i) => { if (isMetal(rgb)) pinX.add(Math.round(Math.sign(pos.getX(i)))); });
    expect([...pinX].sort()).toEqual([-1, 1]);
  });
  it('holder: a black box with two open bays across its width, no batteries drawn', () => {
    const g = partGeometry(def({ primitive: 'holder', params: { length: 5.2, height: 1.4, width: 3 } }));
    const b = box(g);
    expect(b.max.x - b.min.x).toBeCloseTo(5.2, 1);
    expect(b.max.y - b.min.y).toBeCloseTo(1.4, 1);
    expect(b.max.z - b.min.z).toBeCloseTo(3, 1);
    const c = colours(g);
    expect(c.some(isBlack)).toBe(true);
    expect(c.some(isMetal)).toBe(true); // spring contacts
  });
});

describe('wood colour', () => {
  it('maps the wood token', () => {
    expect(partColor('wood')).toBe('#d8b98a');
  });
  it('mdf-wheel uses the darker wood-dark token so it stands out from the side plates', () => {
    expect(partColor('wood-dark')).toBe('#a8794a');
    const parts = PartCatalog.parse(catalogJson).parts;
    expect(parts.find((p) => p.id === 'mdf-wheel')!.defaultColor).toBe('wood-dark');
    expect(parts.find((p) => p.id === 'mdf-wheel-rear')!.defaultColor).toBe('wood-dark');
    expect(parts.find((p) => p.id === 'mdf-side')!.defaultColor).toBe('wood');
  });
});

describe('toy motorcycle side plate (catalog)', () => {
  it('mdf-side geometry has line art and stays under the vertex budget', () => {
    const side = PartCatalog.parse(catalogJson).parts.find((p) => p.id === 'mdf-side')!;
    expect(side.geometry.kind === 'procedural' && (side.geometry.marks?.length ?? 0)).toBeGreaterThanOrEqual(18);
    expect(side.geometry.kind === 'procedural' && (side.geometry.outline?.length ?? 0)).toBeGreaterThanOrEqual(45);
    expect(partGeometry(side).getAttribute('position').count).toBeLessThan(20_000);
  });
});
