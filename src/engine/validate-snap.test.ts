import { describe, expect, it } from 'vitest';
import type { EngineCommand, Pose, StepGoal } from '@/contracts';
import { createAssemblyEngine, type SimOutputs } from './index';
import { add, carCommands, link, MAKING, ORIGIN, towerCommands } from './test-fixtures';
import { obbOverlap, instanceObbs } from './collision';
import { indexCatalog } from './catalog-index';

const build = (cmds: EngineCommand[]) => {
  const e = createAssemblyEngine({ catalog: MAKING });
  expect(e.dispatch({ type: 'transaction', label: 'b', commands: cmds }).ok).toBe(true);
  return e;
};
const at = (x: number, y: number, z: number): Pose => ({ position: [x, y, z], rotation: [0, 0, 0, 1] });

describe('validate', () => {
  const end = (bind: string, partId: string, port?: string) => ({ bind, part: { partId }, ...(port ? { port: { ports: [port] } } : {}) });

  it('reference ids bind directly; symmetric holes are accepted', () => {
    const e = build(towerCommands(true, false));
    const goals: StepGoal[] = [
      { kind: 'hasPart', bind: 'left', part: { partId: 'beam-7' } },
      { kind: 'connected', a: end('pin-bl', 'pin-long', 'shaft'), b: end('left', 'beam-7', 'hole-7') }, // hole-1 ≡ hole-7
      { kind: 'connected', a: end('pin-bl', 'pin-long'), b: end('bottom', 'beam-9'), joint: 'revolute' },
    ];
    expect(e.validate(goals)).toMatchObject({ satisfied: true, progress: 1 });
    const strict: StepGoal = { kind: 'connected', a: end('pin-bl', 'pin-long', 'shaft'), b: { ...end('left', 'beam-7'), port: { ports: ['hole-3'], useSymmetry: false } } };
    expect(e.validate([strict]).satisfied).toBe(false);
  });

  it('finds an assignment when students used different instance ids', () => {
    const e = build([add('p7', 'pin'), add('b3', 'beam-7'), link('p7', 'shaft', 'b3', 'hole-2')]);
    const report = e.validate([
      { kind: 'hasPart', bind: 'my-pin', part: { tag: 'pin' } },
      { kind: 'connected', a: end('my-pin', 'pin'), b: { bind: 'beam', part: { category: 'beam' } } },
    ]);
    expect(report.satisfied).toBe(true);
    expect(report.results[1]!.bindings).toEqual({ 'my-pin': 'p7', beam: 'b3' });
  });

  it('pins binds to same-named instances: a step start is not satisfied by symmetric re-binding (QA S2 recheck)', () => {
    // stable-tower build-04 start: bottom + both sides + lower pins. Goals for the top beam step.
    const start = towerCommands(true, false).slice(0, 9);
    const e = build(start);
    const goals: StepGoal[] = [
      { kind: 'hasPart', bind: 'top', part: { partId: 'beam-9' } },
      { kind: 'connected', a: end('pin-tl', 'pin', 'shaft'), b: end('top', 'beam-9', 'hole-1') },
      { kind: 'connected', a: end('pin-tl', 'pin', 'shaft'), b: end('left', 'beam-7', 'hole-7') },
      { kind: 'connected', a: end('pin-tr', 'pin-long', 'shaft'), b: end('top', 'beam-9', 'hole-9') },
      { kind: 'connected', a: end('pin-tr', 'pin-long', 'shaft'), b: end('right', 'beam-7', 'hole-7') },
      // Earlier steps' structural goals, appended by compileLessonAssembly (stepGoalCount = 5).
      { kind: 'connected', a: end('pin-bl', 'pin-long', 'shaft'), b: end('bottom', 'beam-9', 'hole-1') },
      { kind: 'connected', a: end('pin-br', 'pin', 'shaft'), b: end('bottom', 'beam-9', 'hole-9') },
    ];
    // Without pinning, top→bottom / pin-tl→pin-br / pin-tr→pin-bl would satisfy every goal.
    const atStart = e.validate(goals);
    expect(atStart.satisfied).toBe(false);
    // The step's own goals: none satisfied at the start; the earlier ones still hold.
    expect(atStart.results.map((r) => r.satisfied)).toEqual([false, false, false, false, false, true, true]);
    expect(atStart.progress).toBeCloseTo(2 / 7);
    // The reference build (same ids) completes it.
    expect(build(towerCommands(true, false)).validate(goals)).toMatchObject({ satisfied: true, progress: 1 });
  });

  it('pinning still accepts student-added parts with engine-generated ids', () => {
    const start = towerCommands(true, false).slice(0, 9);
    const e = build(start);
    const id = (r: ReturnType<typeof e.dispatch>) => (r.ok ? r.created![0]! : '');
    const top = id(e.dispatch({ type: 'addPart', partId: 'beam-9', pose: ORIGIN }));
    const tl = id(e.dispatch({ type: 'addPart', partId: 'pin', pose: ORIGIN }));
    const tr = id(e.dispatch({ type: 'addPart', partId: 'pin-long', pose: ORIGIN }));
    for (const c of [link(tl, 'shaft', top, 'hole-1'), link(tl, 'shaft', 'left', 'hole-7'), link(tr, 'shaft', top, 'hole-9'), link(tr, 'shaft', 'right', 'hole-7')]) {
      expect(e.dispatch(c).ok).toBe(true);
    }
    expect(top).toMatch(/^p\d+$/);
    const report = e.validate([
      { kind: 'hasPart', bind: 'top', part: { partId: 'beam-9' } },
      { kind: 'connected', a: end('pin-tl', 'pin', 'shaft'), b: end('top', 'beam-9', 'hole-1') },
      { kind: 'connected', a: end('pin-tl', 'pin', 'shaft'), b: end('left', 'beam-7', 'hole-7') },
      { kind: 'connected', a: end('pin-tr', 'pin-long', 'shaft'), b: end('top', 'beam-9', 'hole-9') },
      { kind: 'connected', a: end('pin-tr', 'pin-long', 'shaft'), b: end('right', 'beam-7', 'hole-7') },
    ]);
    expect(report).toMatchObject({ satisfied: true, progress: 1 });
    expect(report.results[0]!.bindings).toMatchObject({ top, 'pin-tl': tl, 'pin-tr': tr, left: 'left', right: 'right' });
  });

  it('reports partial progress, counts, direct:false, meshes, coaxial and all/any', () => {
    const e = build(carCommands());
    const report = e.validate([
      { kind: 'hasPart', part: { category: 'wheel' }, count: { min: 4, max: 4 } },
      { kind: 'hasPart', part: { category: 'wheel' }, count: { max: 3 } },
      { kind: 'meshes', a: { bind: 'crank-gear', part: { partId: 'gear-24t' } }, b: { bind: 'wheel-gear', part: { partId: 'gear-24t' } } },
      { kind: 'coaxial', a: { part: { partId: 'wheel-m' } }, b: { bind: 'wheel-gear', part: { partId: 'gear-24t' } } },
      { kind: 'connected', a: { part: { partId: 'crank' } }, b: { part: { partId: 'wheel-m' } }, direct: false },
      { kind: 'all', goals: [{ kind: 'hasPart', part: { partId: 'crank' } }, { kind: 'hasPart', part: { partId: 'gear-40t' } }] },
      { kind: 'any', goals: [{ kind: 'hasPart', part: { partId: 'crank' } }, { kind: 'hasPart', part: { partId: 'gear-40t' } }] },
    ]);
    expect(report.results.map((r) => r.satisfied)).toEqual([true, false, true, true, true, false, true]);
    expect(report.progress).toBeCloseTo(6 / 9);
    expect(report.satisfied).toBe(false);
  });

  it('missing parts leave binds unassigned', () => {
    const e = build([add('a', 'pin')]);
    const r = e.validate([{ kind: 'connected', a: end('a', 'pin'), b: end('b', 'beam-7') }]);
    expect(r.satisfied).toBe(false);
    expect(r.results[0]!.bindings).toEqual({ a: 'a' });
  });

  it('simOutput compares against simulation outputs', () => {
    const e = build(carCommands());
    const sim: SimOutputs = {
      perGroup: { 'g:rear-axle': { rpm: 60, direction: 'cw', turns: 1 } },
      perInstance: { 'wheel-rl': { rpm: 60, direction: 'cw' } },
      ratio: 1,
      vehicle: { linearSpeed: 2, distance: 5 },
      scalars: { rigid: 'stays' },
    };
    const g = (x: Partial<Extract<StepGoal, { kind: 'simOutput' }>>): StepGoal => ({ kind: 'simOutput', output: 'ratio', op: 'eq', value: 1, ...x });
    const res = e.validate(
      [
        g({}),
        g({ output: 'rpm', target: 'wheel-rl', op: 'gt', value: 30 }),
        g({ output: 'direction', target: 'wheel-rl', value: 'cw' }),
        g({ output: 'turns', target: 'wheel-rl', op: 'between', value: [0.9, 1.1] }),
        g({ output: 'linearSpeed', op: 'lt', value: 3 }),
        g({ output: 'distance', value: 5 }),
        g({ output: 'turns', target: 'nope', value: 1 }),
      ],
      sim,
    );
    expect(res.results.map((r) => r.satisfied)).toEqual([true, true, true, true, true, true, false]);
    expect(e.validate([g({})]).satisfied).toBe(false);
  });
});

describe('snap', () => {
  it('snaps a tray pin into the nearest free hole within the radius', () => {
    const e = build([add('beam', 'beam-7')]);
    const snap = e.querySnap({ moving: { partId: 'pin' }, pose: at(2.3, 0.2, 1.0) });
    expect(snap).not.toBeNull();
    expect(snap!.primary.female).toEqual({ instance: 'beam', port: 'hole-3' });
    expect(snap!.primary.male).toEqual({ tray: 'shaft' });
    expect(snap!.pose.position[0]).toBeCloseTo(2);
    expect(e.querySnap({ moving: { partId: 'pin' }, pose: at(2.3, 5, 1) })).toBeNull();
    expect(e.querySnap({ moving: { partId: 'nope' }, pose: ORIGIN })).toBeNull();
    // Touch radius reaches further.
    expect(e.querySnap({ moving: { partId: 'pin' }, pose: at(2, 0.9, 1.3), radius: 0.75 })).toBeNull();
    expect(e.querySnap({ moving: { partId: 'pin' }, pose: at(2, 0.9, 1.3), radius: 1.5 })).not.toBeNull();
  });

  it('placeAndConnect applies a snap result, including secondary pairs', () => {
    const e = build([add('b1', 'beam-7'), add('p1', 'pin'), add('p2', 'pin'), link('p1', 'shaft', 'b1', 'hole-1'), link('p2', 'shaft', 'b1', 'hole-3')]);
    // A second beam laid over both pins: one snap, two connections.
    const snap = e.querySnap({ moving: { partId: 'beam-7' }, pose: at(0.2, 0.1, -0.6) });
    expect(snap).not.toBeNull();
    expect(snap!.extra).toHaveLength(1);
    const r = e.dispatch({ type: 'placeAndConnect', instanceId: 'b2', partId: 'beam-7', snap: snap! });
    expect(r.ok).toBe(true);
    expect(e.rigidCluster('b2')).toHaveLength(4);
    expect(Object.keys(e.store.getState().assembly.connections)).toHaveLength(4);
    expect(e.dispatch({ type: 'placeAndConnect', partId: 'nope', snap: snap! })).toMatchObject({ reason: 'unknown-part' });
  });

  it('snaps an existing part (moving cluster) and a hub onto an axle; through holes accept either face', () => {
    const e = build([add('ax', 'axle-8'), add('g', 'gear-24t', at(0.3, 0.2, -2.2))]);
    const snap = e.querySnap({ moving: { instanceIds: ['g'] }, pose: at(0.3, 0.2, -2.2) });
    expect(snap?.primary).toMatchObject({ male: { instance: 'ax', port: 'shaft' }, female: { instance: 'g', port: 'hub' } });
    const flipped: Pose = { position: [0, 0, -3], rotation: [1, 0, 0, 0] }; // hub facing the other way
    expect(e.querySnap({ moving: { instanceIds: ['g'] }, pose: flipped })).not.toBeNull();
    expect(e.querySnap({ moving: { instanceIds: ['missing'] }, pose: ORIGIN })).toBeNull();
  });

  it('collision rejects overlapping placements; off disables it', () => {
    const e = build([add('a', 'beam-9')]);
    expect(e.checkCollision({ moving: { partId: 'beam-7' }, pose: at(1, 0, 0) })).toBe(true);
    expect(e.checkCollision({ moving: { partId: 'beam-7' }, pose: at(1, 0, 1) })).toBe(false);
    expect(e.checkCollision({ moving: { partId: 'pin' }, pose: at(1, 0, 0) })).toBe(false); // shafts are exempt
    expect(e.checkCollision({ moving: { partId: 'nope' }, pose: ORIGIN })).toBe(false);
    const off = createAssemblyEngine({ catalog: MAKING, collision: 'off' });
    off.dispatch(add('a', 'beam-9'));
    expect(off.checkCollision({ moving: { partId: 'beam-7' }, pose: at(1, 0, 0) })).toBe(false);
  });

  it('obb overlap: cylinders and rotated boxes; degenerate boxes never overlap', () => {
    const idx = indexCatalog(MAKING);
    const [gear] = instanceObbs(idx, 'gear-40t', ORIGIN);
    const [beam] = instanceObbs(idx, 'beam-7', { position: [0, 0, 0.2], rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2] });
    expect(obbOverlap(gear!, beam!)).toBe(true);
    expect(instanceObbs(idx, 'nope', ORIGIN)).toEqual([]);
    const flat = { center: [0, 0, 0] as const, axes: gear!.axes, half: [0, 1, 1] as const };
    expect(obbOverlap(flat, gear!)).toBe(false);
  });
});

describe('assemblyBounds', () => {
  it('covers every collider; null for an empty selection', async () => {
    const { assemblyBounds } = await import('./index');
    const e = build([add('b', 'beam-7')]);
    const b = assemblyBounds(e.store.getState().assembly, MAKING)!;
    expect(b.min).toEqual([-0.5, -0.5, -0.5]);
    expect(b.max).toEqual([6.5, 0.5, 0.5]);
    expect(assemblyBounds(e.store.getState().assembly, MAKING, ['missing'])).toBeNull();
  });
});
