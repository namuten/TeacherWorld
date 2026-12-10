// @vitest-environment jsdom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { createRef } from 'react';
import type { Mesh, Object3D } from 'three';
import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import type { EngineCommand, PartCatalog } from '@/contracts';
import { createAssemblyEngine, createScenarioSimulation, type SimVisual } from '@/engine';
import catalogJson from '@content/catalogs/making-parts.json';
import { Assembly, type TweenMap } from './Assembly';
import { createSceneStore } from './scene-store';
import { layoutVisuals } from './sim-visuals-layout';
import { SimVisuals } from './SimVisuals';

const MAKING = catalogJson as unknown as PartCatalog;
const ORIGIN = { position: [0, 0, 0] as const, rotation: [0, 0, 0, 1] as const };
const add = (instanceId: string, partId: string): EngineCommand => ({ type: 'addPart', instanceId, partId, pose: ORIGIN });
const link = (m: string, mp: string, f: string, fp: string, orient?: 0 | 1 | 2 | 3): EngineCommand => ({
  type: 'connect',
  male: { instance: m, port: mp },
  female: { instance: f, port: fp },
  ...(orient !== undefined ? { orient } : {}),
});
const STAND: EngineCommand[] = [
  add('base', 'base-plate'),
  add('pin-l', 'pin'),
  add('tower-l', 'beam-7'),
  link('pin-l', 'shaft', 'base', 'a-3'),
  link('pin-l', 'shaft', 'tower-l', 'hole-1', 1),
  add('pin-l2', 'pin'),
  link('pin-l2', 'shaft', 'base', 'a2-3'),
  link('pin-l2', 'shaft', 'tower-l', 'hole-2'),
  add('pin-r', 'pin'),
  add('tower-r', 'beam-7'),
  link('pin-r', 'shaft', 'base', 'b-3'),
  link('pin-r', 'shaft', 'tower-r', 'hole-1', 1),
  add('pin-r2', 'pin'),
  link('pin-r2', 'shaft', 'base', 'b2-3'),
  link('pin-r2', 'shaft', 'tower-r', 'hole-2'),
  add('top-axle', 'axle-8'),
  link('top-axle', 'shaft', 'tower-l', 'hole-7'),
  link('top-axle', 'shaft', 'tower-r', 'hole-7'),
];

describe('layoutVisuals (pooled rope / band / load meshes)', () => {
  it('places one cylinder per polyline segment and one cup per load; hides leftovers', () => {
    const parent = new Group();
    const pool = { segments: [] as Mesh[], cups: [] as Mesh[], plates: [] as Mesh[] };
    const visuals: SimVisual[] = [
      { kind: 'rope', id: 'r', points: [[0, 0, 0], [0, 4, 0], [2, 4, 0]] },
      { kind: 'band', id: 'b', points: [[0, 0, 0], [3, 0, 0]], tension: 1 },
      { kind: 'load', id: 'l', position: [1, -2, 0], size: 1, mass: 1 },
      { kind: 'plate', id: 'p', position: [0, 3, 0], size: [5, 0.2, 1] },
    ];
    expect(layoutVisuals(visuals, pool, parent)).toEqual({ segments: 3, cups: 1, plates: 1 });
    expect(pool.plates[0]!.scale.toArray()).toEqual([5, 0.2, 1]);
    const [s0, s1, band] = pool.segments;
    expect(s0!.position.toArray()).toEqual([0, 2, 0]);
    expect(s0!.scale.y).toBeCloseTo(4);
    expect(s1!.position.x).toBeCloseTo(1);
    expect(band!.scale.x).toBeGreaterThan(s0!.scale.x); // a wound band is drawn thicker than rope
    expect(pool.cups[0]!.position.toArray()).toEqual([1, -2, 0]);
    expect(parent.children).toHaveLength(5);
    // Next frame with only the rope: band segment, cup and plate hidden, pool reused.
    expect(layoutVisuals([visuals[0]!], pool, parent)).toEqual({ segments: 2, cups: 0, plates: 0 });
    expect(pool.plates[0]!.visible).toBe(false);
    expect(band!.visible).toBe(false);
    expect(pool.cups[0]!.visible).toBe(false);
    expect(parent.children).toHaveLength(5);
    // Zero-length segments are hidden.
    layoutVisuals([{ kind: 'rope', id: 'z', points: [[1, 1, 1], [1, 1, 1]] }], pool, parent);
    expect(s0!.visible).toBe(false);
  });
});

describe('scenario visuals in the scene (test-renderer)', () => {
  it('winch: rope and load cup appear when built and the cup rises while cranking', async () => {
    const engine = createAssemblyEngine({ catalog: MAKING });
    engine.dispatch({ type: 'transaction', label: 'w', commands: [...STAND, add('drum', 'drum'), link('top-axle', 'shaft', 'drum', 'hub'), add('h', 'crank'), link('top-axle', 'shaft', 'h', 'hub')] });
    const sim = createScenarioSimulation('winch', { engine, params: { lift: Math.PI, rpm: 60 } });
    sim.build(engine.store.getState().assembly, MAKING, []);
    const r = await ReactThreeTestRenderer.create(<SimVisuals simulation={sim} />);
    await ReactThreeTestRenderer.act(async () => {
      await r.advanceFrames(1, 1 / 60);
    });
    const group = r.scene.children[0]!.instance as unknown as Group;
    const cup = () => group.children.find((c) => c.name === 'sim-load' && c.visible)!;
    expect(group.children.filter((c) => c.name === 'sim-rope' && c.visible)).toHaveLength(1);
    const y0 = cup().position.y;
    sim.start();
    for (let i = 0; i < 30; i++) sim.step(1 / 30);
    await ReactThreeTestRenderer.act(async () => {
      await r.advanceFrames(1, 1 / 60);
    });
    expect(cup().position.y).toBeGreaterThan(y0 + 1);
    sim.stop();
    await r.unmount();
  });

  it('lever-balance: the bar mesh tilts (override) while the stand stays', async () => {
    const engine = createAssemblyEngine({ catalog: MAKING });
    engine.dispatch({ type: 'transaction', label: 's', commands: [...STAND, add('bar', 'beam-11'), link('top-axle', 'shaft', 'bar', 'hole-6')] });
    const sim = createScenarioSimulation('lever-balance', { engine, params: { loads: 'hole-3:1,hole-8:2' } });
    sim.build(engine.store.getState().assembly, MAKING, []);
    const objects = new Map<string, Object3D>();
    const r = await ReactThreeTestRenderer.create(
      <Assembly engine={engine} simulation={sim} sceneStore={createSceneStore()} tweens={new Map() as TweenMap} objects={objects} rootRef={createRef<Group>()} />,
    );
    sim.start();
    for (let i = 0; i < 60; i++) sim.step(1 / 30);
    await ReactThreeTestRenderer.act(async () => {
      await r.advanceFrames(1, 1 / 60);
    });
    expect(objects.get('bar')!.quaternion.z).not.toBeCloseTo(0, 3);
    expect(objects.get('tower-l')!.quaternion.toArray()).toEqual(engine.store.getState().assembly.instances['tower-l']!.pose.rotation.map(Number));
    sim.stop();
    await r.unmount();
  });
});
