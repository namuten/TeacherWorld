import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { PartDefinition } from '@/contracts';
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

describe('wood colour', () => {
  it('maps the wood token', () => {
    expect(partColor('wood')).toBe('#d8b98a');
  });
});
