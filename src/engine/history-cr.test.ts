import { describe, expect, it } from 'vitest';
import type { EngineCommand, PartCatalog, Pose, Vec3 } from '@/contracts';
import { createAssemblyEngine, createScenarioSimulation } from './index';
import { add, carCommands, link, MAKING } from './test-fixtures';

const at = (x: number, y: number, z: number): Pose => ({ position: [x, y, z], rotation: [0, 0, 0, 1] });

/** beam a + pin p (connected at hole-1) + loose beam b + loose pin q. */
function base(catalog: PartCatalog = MAKING) {
  const e = createAssemblyEngine({ catalog });
  const r = e.dispatch({
    type: 'transaction',
    label: 'base',
    commands: [add('a', 'beam-7'), add('p', 'pin'), link('p', 'shaft', 'a', 'hole-1'), add('b', 'beam-9', at(0, 0, 6)), add('q', 'pin', at(5, 0, 6))],
  });
  if (!r.ok) throw new Error(r.reason);
  return e;
}

describe('undo/redo per command type', () => {
  const cases: [string, (e: ReturnType<typeof base>) => EngineCommand][] = [
    ['movePart', () => ({ type: 'movePart', instanceId: 'b', pose: at(3, 0, 9) })],
    ['rotatePart', () => ({ type: 'rotatePart', instanceId: 'b', axis: 'y', quarterTurns: 1 })],
    ['connect', () => link('q', 'shaft', 'b', 'hole-2')],
    [
      'placeAndConnect',
      (e) => ({ type: 'placeAndConnect', instanceId: 'new', partId: 'pin', snap: e.querySnap({ moving: { partId: 'pin' }, pose: at(3, 0, 1) })! }),
    ],
    ['disconnect', (e) => ({ type: 'disconnect', connectionId: Object.keys(e.store.getState().assembly.connections)[0]! })],
    ['detachPart', () => ({ type: 'detachPart', instanceId: 'p' })],
    ['removePart', () => ({ type: 'removePart', instanceId: 'a' })],
    ['setColor', () => ({ type: 'setColor', instanceId: 'b', color: 'blue' })],
    ['setLocked', () => ({ type: 'setLocked', instanceId: 'b', locked: true })],
    ['clear', () => ({ type: 'clear' })],
  ];

  it.each(cases)('%s: undo restores the exact previous state, redo re-applies it', (name, make) => {
    const e = base();
    const before = e.serialize();
    const r = e.dispatch(make(e));
    expect(r.ok, name).toBe(true);
    const after = e.serialize();
    expect(after).not.toEqual(before);
    expect(e.store.getState().history).toMatchObject({ canUndo: true, canRedo: false, undoLabel: name });
    expect(e.undo()).toBe(true);
    expect(e.serialize()).toEqual(before);
    expect(e.store.getState().history).toMatchObject({ canRedo: true, redoLabel: name });
    expect(e.redo()).toBe(true);
    expect(e.serialize()).toEqual(after);
  });
});

describe('vehicle distance (A03 fixture)', () => {
  it('one crank turn on 24/24 drives 2π·2.5 = 15.71 U', () => {
    const e = createAssemblyEngine({ catalog: MAKING });
    e.dispatch({ type: 'transaction', label: 'car', commands: carCommands(24, 24) });
    const sim = createScenarioSimulation('vehicle', { engine: e, params: { inputRpm: 60, crankTurns: 1 } });
    expect(sim.build(e.store.getState().assembly, MAKING, [])).toEqual({ ok: true });
    sim.start();
    for (let i = 0; i < 200 && sim.status === 'running'; i++) sim.step(1 / 50);
    expect(sim.status).toBe('paused');
    expect(sim.outputs().vehicle!.distance).toBeCloseTo(2 * Math.PI * 2.5, 2);
    expect(sim.outputs().vehicle!.linearSpeed).toBeCloseTo(15.708, 3); // 60 rpm = 1 rev/s
  });
});

/** Making catalog with one port's `through` flag overridden. */
function withThrough(partId: string, portId: string, through: boolean): PartCatalog {
  return {
    ...MAKING,
    parts: MAKING.parts.map((p) => (p.id === partId ? { ...p, ports: p.ports.map((q) => (q.id === portId ? { ...q, through } : q)) } : p)),
  };
}

describe('CR-1 through: negative cases', () => {
  const flipped: Pose = { position: [0, 0, -3], rotation: [1, 0, 0, 0] }; // hub facing the other way

  it('a non-through female hole rejects the back face (snap) and connect uses the front face', () => {
    const cat = withThrough('gear-24t', 'hub', false);
    const e = createAssemblyEngine({ catalog: cat });
    e.dispatch(add('ax', 'axle-8'));
    e.dispatch(add('g', 'gear-24t', flipped));
    expect(e.querySnap({ moving: { instanceIds: ['g'] }, pose: flipped })).toBeNull();
    // Same setup with the through hub accepts it (control).
    const t = createAssemblyEngine({ catalog: MAKING });
    t.dispatch(add('ax', 'axle-8'));
    t.dispatch(add('g', 'gear-24t', flipped));
    expect(t.querySnap({ moving: { instanceIds: ['g'] }, pose: flipped })).not.toBeNull();
    // connect on a non-through hub always aligns the hub's own axis with the shaft (front face).
    expect(e.dispatch(link('ax', 'shaft', 'g', 'hub')).ok).toBe(true);
    const hub = e.portWorldPose({ instance: 'g', port: 'hub' })!;
    const shaft = e.portWorldPose({ instance: 'ax', port: 'shaft' })!;
    hub.axis.forEach((v, i) => expect(v).toBeCloseTo(shaft.axis[i]!, 6));
  });

  it('`through` on a male port is ignored', () => {
    const build = (cat: PartCatalog) => {
      const e = createAssemblyEngine({ catalog: cat });
      e.dispatch(add('a', 'beam-7'));
      e.dispatch(add('p', 'pin', flipped));
      e.dispatch(link('p', 'shaft', 'a', 'hole-3'));
      return e.serialize().instances;
    };
    expect(build(withThrough('pin', 'shaft', true))).toEqual(build(MAKING));
  });
});

describe('connect orient 0..3 (CR-5)', () => {
  /** Direction of the side beam (hole-1 → hole-7) after joining it to the bottom beam with `orient`. */
  const sideDir = (orient: 0 | 1 | 2 | 3): Vec3 => {
    const e = createAssemblyEngine({ catalog: MAKING });
    const r = e.dispatch({
      type: 'transaction',
      label: 'o',
      commands: [add('bottom', 'beam-9'), add('left', 'beam-7'), add('pin', 'pin-long'), link('pin', 'shaft', 'bottom', 'hole-1'), link('pin', 'shaft', 'left', 'hole-1', orient)],
    });
    expect(r.ok).toBe(true);
    const a = e.portWorldPose({ instance: 'left', port: 'hole-1' })!.position;
    const b = e.portWorldPose({ instance: 'left', port: 'hole-7' })!.position;
    return [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6, (b[2] - a[2]) / 6];
  };
  const close = (v: Vec3, w: Vec3) => v.forEach((x, i) => expect(x).toBeCloseTo(w[i]!, 6));

  it('quarter turns step the side beam through +X, +Y, −X, −Y', () => {
    close(sideDir(0), [1, 0, 0]);
    close(sideDir(1), [0, 1, 0]); // A03's upright side beams
    close(sideDir(2), [-1, 0, 0]);
    close(sideDir(3), [0, -1, 0]);
  });
});
