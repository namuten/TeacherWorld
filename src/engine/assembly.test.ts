import { describe, expect, it, vi } from 'vitest';
import type { EngineCommand, Vec3 } from '@/contracts';
import { createAssemblyEngine } from './index';
import { add, carCommands, link, MAKING, ORIGIN, towerCommands } from './test-fixtures';

const engineWith = (cmds: EngineCommand[]) => {
  const engine = createAssemblyEngine({ catalog: MAKING });
  for (const c of cmds) {
    const r = engine.dispatch(c, { source: 'script' });
    if (!r.ok) throw new Error(`${c.type}: ${r.reason} ${r.detail ?? ''}`);
  }
  return engine;
};
const close = (a: Vec3 | null | undefined, b: Vec3) => {
  expect(a).toBeTruthy();
  a!.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));
};

describe('connect geometry (stable-tower)', () => {
  it('orient=1 builds an upright 8×6 rectangle with every hole aligned', () => {
    const e = engineWith(towerCommands(true, false));
    const p = (i: string, port: string) => e.portWorldPose({ instance: i, port })?.position;
    // Corners in the XY plane (z differs by layer only).
    expect(p('left', 'hole-7')![0]).toBeCloseTo(0);
    expect(p('left', 'hole-7')![1]).toBeCloseTo(6);
    expect(p('right', 'hole-7')![0]).toBeCloseTo(8);
    expect(p('right', 'hole-7')![1]).toBeCloseTo(6);
    expect(p('top', 'hole-9')![0]).toBeCloseTo(8);
    expect(Object.keys(e.store.getState().assembly.connections)).toHaveLength(8);
  });

  it('the diagonal brace swings onto its pin (6-8-10 triangle) and closes the loop', () => {
    const e = engineWith(towerCommands(true, true));
    const h1 = e.portWorldPose({ instance: 'brace', port: 'hole-1' })!.position;
    const h11 = e.portWorldPose({ instance: 'brace', port: 'hole-11' })!.position;
    expect(Math.hypot(h11[0] - h1[0], h11[1] - h1[1])).toBeCloseTo(10);
    expect(h11[0]).toBeCloseTo(8);
    expect(h11[1]).toBeCloseTo(6);
  });

  it('without orient the loop still closes by swinging the leaf beam (degenerate but valid)', () => {
    const e = engineWith(towerCommands(false, false));
    expect(Object.keys(e.store.getState().assembly.connections)).toHaveLength(8);
  });

  it('layers parts along the pin: a long pin holds three beams at offsets 0, 1, 2', () => {
    const e = engineWith(towerCommands(true, true));
    const offs = Object.values(e.store.getState().assembly.connections)
      .filter((c) => c.male.instance === 'pin-bl')
      .map((c) => c.axialOffset)
      .sort();
    expect(offs).toEqual([0, 1, 2]);
  });
});

describe('gear car', () => {
  it('24T/24T at holes 1 and 4 mesh; axle, gear and wheels form one rotation group', () => {
    const e = engineWith(carCommands());
    const d = e.derived();
    expect(d.meshes).toEqual([{ a: 'wheel-gear', b: 'crank-gear', ratio: -1 }]);
    const rear = d.rotationGroups.find((g) => g.members.includes('rear-axle'))!;
    expect(rear.members).toEqual(expect.arrayContaining(['rear-axle', 'wheel-gear', 'wheel-rl', 'wheel-rr']));
    expect(rear.members).not.toContain('side-left');
  });

  it('40T crank / 8T wheel also mesh at 3 U', () => {
    const d = engineWith(carCommands(40, 8)).derived();
    expect(d.meshes).toHaveLength(1);
    expect(d.meshes[0]).toMatchObject({ a: 'wheel-gear', b: 'crank-gear' });
    expect(d.meshes[0]!.ratio).toBeCloseTo(-0.2, 6);
  });

  it('removing a gear breaks the mesh and emits meshBroken', () => {
    const e = engineWith(carCommands());
    const broken = vi.fn();
    e.on('meshBroken', broken);
    expect(e.dispatch({ type: 'removePart', instanceId: 'crank-gear' }).ok).toBe(true);
    expect(e.derived().meshes).toEqual([]);
    expect(broken).toHaveBeenCalledTimes(1);
  });
});

describe('history and serialization', () => {
  it('undo/redo every mutating command; transactions are one entry', () => {
    const e = createAssemblyEngine({ catalog: MAKING });
    e.dispatch({ type: 'transaction', label: 'build', commands: towerCommands(true, false) });
    expect(e.store.getState().history).toMatchObject({ canUndo: true, canRedo: false, undoLabel: 'build' });
    const built = e.serialize();
    expect(e.undo()).toBe(true);
    expect(e.serialize().instances).toEqual([]);
    expect(e.undo()).toBe(false);
    expect(e.redo()).toBe(true);
    expect(e.serialize()).toEqual(built);
    expect(e.redo()).toBe(false);
  });

  it('a new command clears redo; historyLimit caps the stack', () => {
    const e = createAssemblyEngine({ catalog: MAKING, historyLimit: 2 });
    e.dispatch(add('a', 'pin'));
    e.dispatch(add('b', 'pin'));
    e.dispatch(add('c', 'pin'));
    expect(e.undo()).toBe(true);
    expect(e.undo()).toBe(true);
    expect(e.undo()).toBe(false);
    e.dispatch(add('d', 'pin'));
    expect(e.store.getState().history.canRedo).toBe(false);
  });

  it('serialize → loadAssembly round-trips identically, and initial loads', () => {
    const a = engineWith(carCommands());
    const saved = a.serialize();
    const b = createAssemblyEngine({ catalog: MAKING });
    expect(b.dispatch({ type: 'loadAssembly', assembly: saved }).ok).toBe(true);
    expect(b.serialize()).toEqual(saved);
    expect(JSON.parse(JSON.stringify(saved))).toEqual(saved);
    expect(createAssemblyEngine({ catalog: MAKING, initial: saved }).serialize()).toEqual(saved);
    expect(b.derived().meshes).toHaveLength(1);
  });

  it('loadAssembly rejects bad data', () => {
    const e = createAssemblyEngine({ catalog: MAKING });
    const saved = engineWith([add('x', 'pin')]).serialize();
    expect(e.dispatch({ type: 'loadAssembly', assembly: { ...saved, catalogId: 'other' } })).toMatchObject({ reason: 'load-failed' });
    expect(e.dispatch({ type: 'loadAssembly', assembly: { ...saved, instances: [{ ...saved.instances[0]!, partId: 'nope' }] } })).toMatchObject({ reason: 'load-failed' });
    expect(e.dispatch({ type: 'loadAssembly', assembly: { ...saved, instances: [saved.instances[0]!, saved.instances[0]!] } })).toMatchObject({ reason: 'load-failed' });
    expect(
      e.dispatch({ type: 'loadAssembly', assembly: { ...saved, connections: [{ id: 'c', male: { instance: 'x', port: 'shaft' }, female: { instance: 'y', port: 'hub' }, axialOffset: 0, joint: 'rigid' }] } }),
    ).toMatchObject({ reason: 'load-failed' });
    expect(e.dispatch({ type: 'loadAssembly', assembly: { format: 'x' } as never })).toMatchObject({ reason: 'load-failed' });
  });

  it('generated ids skip ids already present after loadAssembly', () => {
    const e = createAssemblyEngine({ catalog: MAKING });
    e.dispatch({ type: 'loadAssembly', assembly: engineWith([add('p1', 'pin')]).serialize() });
    const r = e.dispatch({ type: 'addPart', partId: 'pin', pose: ORIGIN });
    expect(r.ok && r.created).toEqual(['p2']);
    const f = createAssemblyEngine({ catalog: MAKING, idFactory: (p) => `${p}-x` });
    expect(f.dispatch({ type: 'addPart', partId: 'pin', pose: ORIGIN })).toMatchObject({ created: ['p-x'] });
  });
});

describe('command errors and locks', () => {
  it('returns typed reasons', () => {
    const e = engineWith([add('a', 'pin'), add('b', 'beam-7'), add('g', 'gear-8t'), add('c', 'pin')]);
    expect(e.dispatch(add('z', 'nope'))).toMatchObject({ reason: 'unknown-part' });
    expect(e.dispatch(add('a', 'pin'))).toMatchObject({ reason: 'invalid-pose' });
    expect(e.dispatch(link('q', 'shaft', 'b', 'hole-1'))).toMatchObject({ reason: 'unknown-instance' });
    expect(e.dispatch(link('a', 'nope', 'b', 'hole-1'))).toMatchObject({ reason: 'unknown-port' });
    expect(e.dispatch(link('a', 'shaft', 'g', 'hub'))).toMatchObject({ reason: 'incompatible-ports' });
    expect(e.dispatch(link('b', 'hole-1', 'a', 'shaft'))).toMatchObject({ reason: 'incompatible-ports' });
    expect(e.dispatch(link('a', 'shaft', 'a', 'shaft'))).toMatchObject({ reason: 'invalid-pose' });
    expect(e.dispatch(link('a', 'shaft', 'b', 'hole-1')).ok).toBe(true);
    expect(e.dispatch(link('a', 'shaft', 'b', 'hole-1'))).toMatchObject({ reason: 'port-occupied' });
    expect(e.dispatch(link('c', 'shaft', 'b', 'hole-1'))).toMatchObject({ reason: 'port-occupied' });
    for (const t of ['movePart', 'rotatePart', 'detachPart', 'removePart', 'setColor', 'setLocked'] as const) {
      expect(e.dispatch({ type: t, instanceId: 'missing', pose: ORIGIN, axis: 'y', quarterTurns: 1, color: 'red', locked: true } as never)).toMatchObject({ reason: 'unknown-instance' });
    }
    expect(e.dispatch({ type: 'disconnect', connectionId: 'missing' })).toMatchObject({ reason: 'unknown-instance' });
  });

  it('a failing transaction changes nothing', () => {
    const e = createAssemblyEngine({ catalog: MAKING });
    const r = e.dispatch({ type: 'transaction', label: 't', commands: [add('a', 'pin'), add('a', 'pin')] });
    expect(r).toMatchObject({ ok: false, reason: 'invalid-pose' });
    expect(e.serialize().instances).toEqual([]);
    expect(e.store.getState().revision).toBe(0);
  });

  it('teacher lock blocks user commands only; simulation lock blocks everything incl. undo', () => {
    const e = createAssemblyEngine({ catalog: MAKING });
    e.setInteractionLock(true);
    expect(e.dispatch(add('a', 'pin'))).toMatchObject({ reason: 'locked' });
    expect(e.dispatch(add('a', 'pin'), { source: 'teacher' }).ok).toBe(true);
    e.setInteractionLock(false);
    e.setSimulationLock(true);
    expect(e.store.getState().locked).toBe(true);
    expect(e.dispatch(add('b', 'pin'), { source: 'script' })).toMatchObject({ reason: 'simulation-running' });
    expect(e.undo()).toBe(false);
    e.setSimulationLock(false);
    expect(e.undo()).toBe(true);
  });

  it('locked parts cannot be moved, removed or detached; connect moves the unlocked side', () => {
    const e = engineWith([add('base', 'beam-9'), add('a', 'pin', { position: [3, 2, 1], rotation: [0, 0, 0, 1] })]);
    e.dispatch({ type: 'setLocked', instanceId: 'base', locked: true });
    expect(e.dispatch({ type: 'removePart', instanceId: 'base' })).toMatchObject({ reason: 'locked' });
    expect(e.dispatch({ type: 'movePart', instanceId: 'base', pose: ORIGIN })).toMatchObject({ reason: 'locked' });
    expect(e.dispatch({ type: 'rotatePart', instanceId: 'base', axis: 'y', quarterTurns: 1 })).toMatchObject({ reason: 'locked' });
    expect(e.dispatch({ type: 'detachPart', instanceId: 'base' })).toMatchObject({ reason: 'locked' });
    expect(e.dispatch(link('a', 'shaft', 'base', 'hole-3')).ok).toBe(true);
    close(e.store.getState().assembly.instances['base']!.pose.position, [0, 0, 0]);
    close(e.portWorldPose({ instance: 'a', port: 'shaft' })?.position, [2, 0, 0.5]);
    e.dispatch({ type: 'setLocked', instanceId: 'base', locked: false });
    expect(e.store.getState().assembly.instances['base']!.locked).toBeUndefined();
  });
});

describe('moving clusters and other commands', () => {
  it('movePart/rotatePart move the whole cluster and keep ports aligned', () => {
    const e = engineWith(carCommands());
    e.dispatch({ type: 'movePart', instanceId: 'side-left', pose: { position: [10, 0, 0], rotation: [0, 0, 0, 1] } });
    e.dispatch({ type: 'rotatePart', instanceId: 'side-left', axis: 'y', quarterTurns: 1 });
    const axle = e.portWorldPose({ instance: 'crank-axle', port: 'shaft' })!;
    const hole = e.portWorldPose({ instance: 'side-left', port: 'hole-4' })!;
    close([Math.abs(axle.axis[0]), 0, 0], [1, 0, 0]);
    expect(Math.hypot(...([0, 1, 2].map((i) => hole.position[i]! - axle.position[i]!) as [number, number, number]))).toBeLessThan(1.01);
    expect(e.derived().meshes).toHaveLength(1);
    expect(e.rigidCluster('stop-1')).toHaveLength(13);
  });

  it('detach lifts the part and drops its connections; disconnect, setColor, clear', () => {
    const e = engineWith(towerCommands(true, false));
    const dis = vi.fn();
    e.on('disconnected', dis);
    e.dispatch({ type: 'detachPart', instanceId: 'top' });
    expect(dis).toHaveBeenCalledTimes(2);
    expect(e.rigidCluster('top')).toEqual(['top']);
    const c = Object.keys(e.store.getState().assembly.connections)[0]!;
    expect(e.dispatch({ type: 'disconnect', connectionId: c }).ok).toBe(true);
    expect(e.dispatch({ type: 'setColor', instanceId: 'top', color: 'blue' }).ok).toBe(true);
    expect(e.store.getState().assembly.instances['top']!.color).toBe('blue');
    expect(e.dispatch({ type: 'clear' }).ok).toBe(true);
    expect(e.serialize().instances).toEqual([]);
  });

  it('explicit axialOffset is honoured or rejected', () => {
    const e = engineWith([add('ax', 'axle-8'), add('g', 'gear-24t'), add('w', 'wheel-m')]);
    expect(e.dispatch({ type: 'connect', male: { instance: 'ax', port: 'shaft' }, female: { instance: 'g', port: 'hub' }, axialOffset: 3 }).ok).toBe(true);
    expect(e.dispatch({ type: 'connect', male: { instance: 'ax', port: 'shaft' }, female: { instance: 'w', port: 'hub' }, axialOffset: 3.5 })).toMatchObject({ reason: 'port-occupied' });
    expect(e.dispatch({ type: 'connect', male: { instance: 'ax', port: 'shaft' }, female: { instance: 'w', port: 'hub' }, axialOffset: 9 })).toMatchObject({ reason: 'port-occupied' });
  });

  it('a closing connection that cannot align is rejected', () => {
    const e = engineWith([add('b1', 'beam-7'), add('p1', 'pin'), add('p2', 'pin'), link('p1', 'shaft', 'b1', 'hole-1'), link('p2', 'shaft', 'b1', 'hole-3')]);
    e.dispatch(add('b2', 'beam-7'));
    e.dispatch(link('p1', 'shaft', 'b2', 'hole-1'));
    expect(e.dispatch(link('p2', 'shaft', 'b2', 'hole-7'))).toMatchObject({ reason: 'invalid-pose' });
  });
});
