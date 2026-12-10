// @vitest-environment jsdom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { createRef } from 'react';
import type { Group, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import type { PartCatalog } from '@/contracts';
import { createAssemblyEngine, createScenarioSimulation } from '@/engine';
import catalogJson from '@content/catalogs/making-parts.json';
import { Assembly, type TweenMap } from './Assembly';
import { perfCommands } from './perf-assembly';
import { createSceneStore } from './scene-store';

const MAKING = catalogJson as unknown as PartCatalog;

describe('Assembly (test-renderer)', () => {
  it('renders one mesh per instance and keeps rendering while a simulation runs', async () => {
    const engine = createAssemblyEngine({ catalog: MAKING });
    engine.dispatch({ type: 'transaction', label: 'perf', commands: perfCommands(MAKING, 13) });
    const n = engine.store.getState().assembly.order.length;
    const sim = createScenarioSimulation('gear-train', { engine });
    sim.build(engine.store.getState().assembly, MAKING, []);
    sim.start();
    const objects = new Map<string, Object3D>();
    const tweens: TweenMap = new Map();
    const renderer = await ReactThreeTestRenderer.create(
      <Assembly engine={engine} simulation={sim} sceneStore={createSceneStore()} tweens={tweens} objects={objects} rootRef={createRef<Group>()} />,
    );
    expect(objects.size).toBe(n);
    const ids = [...objects.values()].map((o) => o.userData.instanceId as string);
    expect(ids.sort()).toEqual([...engine.store.getState().assembly.order].sort());
    await ReactThreeTestRenderer.act(async () => {
      await renderer.advanceFrames(3, 1 / 30);
    });
    expect(sim.status).toBe('running');
    sim.stop();
    await renderer.unmount();
  });
});
