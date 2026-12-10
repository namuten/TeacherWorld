import { describe, expect, it, vi } from 'vitest';
import type { PartCatalog } from '@/contracts';
import { createAssemblyEngine, gearMeshDistance, gearPitchRadius, isScenarioId, SCENARIO_IDS } from './index';

const catalog: PartCatalog = {
  schemaVersion: 1,
  catalogId: 'test-parts',
  catalogVersion: '0.1.0',
  portTypes: ['pin'],
  compatibility: [],
  parts: [
    {
      id: 'pin',
      schemaVersion: 1,
      category: 'connector',
      geometry: { kind: 'procedural', primitive: 'pin', params: { length: 2 } },
      size: [0.5, 0.5, 2],
      defaultColor: 'gray',
      ports: [],
    },
  ],
};

describe('createAssemblyEngine basics', () => {
  it('starts with an empty snapshot', () => {
    const engine = createAssemblyEngine({ catalog });
    const s = engine.store.getState();
    expect(s.assembly).toEqual({ instances: {}, connections: {}, order: [] });
    expect(s.history).toEqual({ canUndo: false, canRedo: false });
    expect(s.locked).toBe(false);
    expect(s.revision).toBe(0);
    expect(engine.catalog).toBe(catalog);
  });

  it('emits commandRejected with a typed reason; unsubscribe works', () => {
    const engine = createAssemblyEngine({ catalog });
    const onRejected = vi.fn();
    const off = engine.on('commandRejected', onRejected);
    const cmd = { type: 'removePart', instanceId: 'nope' } as const;
    expect(engine.dispatch(cmd)).toMatchObject({ ok: false, reason: 'unknown-instance' });
    expect(onRejected).toHaveBeenCalledWith({ type: 'commandRejected', cmd, reason: 'unknown-instance' });
    off();
    engine.dispatch(cmd);
    expect(onRejected).toHaveBeenCalledTimes(1);
    expect(engine.store.getState().revision).toBe(0);
  });

  it('interaction lock updates the store once and makes dispatch report locked', () => {
    const engine = createAssemblyEngine({ catalog });
    const listener = vi.fn();
    engine.store.subscribe(listener);
    engine.setInteractionLock(true);
    engine.setInteractionLock(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(engine.store.getState()).toMatchObject({ locked: true, revision: 1 });
    expect(engine.dispatch({ type: 'clear' })).toMatchObject({ ok: false, reason: 'locked' });
    engine.setInteractionLock(false);
    expect(engine.store.getState().locked).toBe(false);
  });

  it('exposes inert queries, history and a serializable empty assembly', () => {
    const engine = createAssemblyEngine({ catalog });
    expect(engine.undo()).toBe(false);
    expect(engine.redo()).toBe(false);
    expect(engine.querySnap({ moving: { partId: 'pin' }, pose: { position: [0, 0, 0], rotation: [0, 0, 0, 1] } })).toBeNull();
    expect(engine.checkCollision({ moving: { partId: 'pin' }, pose: { position: [0, 0, 0], rotation: [0, 0, 0, 1] } })).toBe(false);
    expect(engine.portWorldPose({ instance: 'x', port: 'y' })).toBeNull();
    expect(engine.rigidCluster('missing')).toEqual([]);
    expect(engine.derived()).toEqual({ meshes: [], rotationGroups: [] });
    expect(engine.serialize()).toEqual({
      format: 'sciplay.assembly',
      version: 1,
      catalogId: 'test-parts',
      catalogVersion: '0.1.0',
      instances: [],
      connections: [],
    });
    engine.dispose();
  });

  it('validate reports progress for empty and non-empty goal lists', () => {
    const engine = createAssemblyEngine({ catalog });
    expect(engine.validate([])).toEqual({ satisfied: true, results: [], progress: 1 });
    const report = engine.validate([{ kind: 'hasPart', part: { partId: 'pin' } }]);
    expect(report).toMatchObject({ satisfied: false, results: [{ goalIndex: 0, satisfied: false }], progress: 0 });
  });
});

describe('scenario registry', () => {
  it('lists the MVP scenario ids from architecture §4', () => {
    expect(SCENARIO_IDS).toEqual(['gear-train', 'vehicle', 'lever-balance', 'pulley-lift', 'frame-rigidity', 'winch', 'cam-follower']);
    expect(isScenarioId('gear-train')).toBe(true);
    expect(isScenarioId('frame-racking')).toBe(false);
  });
});

describe('gear geometry', () => {
  it('uses pitch radius teeth/16 so common pairs mesh on the hole grid', () => {
    expect(gearPitchRadius(24)).toBe(1.5);
    expect(gearMeshDistance(24, 24)).toBe(3);
    expect(gearMeshDistance(8, 40)).toBe(3);
    expect(gearMeshDistance(8, 24)).toBe(2);
  });
});

describe('loadAssembly history', () => {
  it('resets undo/redo and emits historyChanged', () => {
    const engine = createAssemblyEngine({ catalog });
    const start = engine.serialize();
    engine.dispatch({ type: 'addPart', instanceId: 'a', partId: 'pin', pose: { position: [0, 0, 0], rotation: [0, 0, 0, 1] } });
    engine.dispatch({ type: 'addPart', instanceId: 'b', partId: 'pin', pose: { position: [2, 0, 0], rotation: [0, 0, 0, 1] } });
    engine.undo();
    expect(engine.store.getState().history).toMatchObject({ canUndo: true, canRedo: true });
    const onHistory = vi.fn();
    engine.on('historyChanged', onHistory);
    expect(engine.dispatch({ type: 'loadAssembly', assembly: start }).ok).toBe(true);
    expect(engine.store.getState().history).toEqual({ canUndo: false, canRedo: false });
    expect(onHistory).toHaveBeenLastCalledWith({ type: 'historyChanged', canUndo: false, canRedo: false });
    expect(engine.undo()).toBe(false);
    expect(engine.store.getState().assembly.order).toEqual([]);
  });
});
