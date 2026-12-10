import { describe, expect, it, vi } from 'vitest';
import type { EngineCommand } from '@/contracts';
import { createAssemblyEngine, createScenarioSimulation, type SimParams } from './index';
import { rank } from './sim/scenarios';
import { add, carCommands, link, MAKING, towerCommands } from './test-fixtures';

const RPM = (2 * Math.PI) / 60;

function setup(cmds: EngineCommand[], scenario: string, params: SimParams = {}) {
  const engine = createAssemblyEngine({ catalog: MAKING });
  const r = engine.dispatch({ type: 'transaction', label: 'b', commands: cmds });
  if (!r.ok) throw new Error(`${r.reason} ${r.detail ?? ''}`);
  const sim = createScenarioSimulation(scenario, { engine, params });
  const built = sim.build(engine.store.getState().assembly, MAKING, []);
  return { engine, sim, built };
}
const run = (sim: ReturnType<typeof setup>['sim'], seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 50) sim.step(1 / 50);
};

describe('gear-train (hand-computed fixtures from gear-car-01)', () => {
  it('A: crank 24T → wheel 24T: same speed, opposite direction (ratio −1)', () => {
    const { sim, built } = setup(carCommands(24, 24), 'gear-train', { rpm: 30 });
    expect(built).toEqual({ ok: true });
    expect(sim.inputs).toEqual([{ id: 'crank-handle', target: 'crank-handle', min: -120, max: 120, step: 5, value: 30 }]);
    const o = sim.outputs();
    expect(o.ratio).toBeCloseTo(-1, 9);
    expect(o.perInstance['crank-handle']).toEqual({ rpm: 30, direction: 'ccw' });
    expect(o.perInstance['wheel-rl']).toEqual({ rpm: 30, direction: 'cw' });
    expect(o.perInstance['side-left']).toEqual({ rpm: 0, direction: 'still' });
  });

  it('B: crank 40T → wheel 8T: wheel turns 5× per crank turn', () => {
    const { sim } = setup(carCommands(40, 8), 'gear-train', { rpm: 30, crankTurns: 1 });
    expect(sim.outputs().ratio).toBeCloseTo(-5, 9);
    expect(sim.outputs().perInstance['wheel-rr']!.rpm).toBeCloseTo(150, 9);
    sim.start();
    run(sim, 3);
    expect(sim.status).toBe('paused'); // stops after crankTurns
    const turns = sim.outputs().perGroup;
    const wheel = Object.values(turns).find((g) => g.rpm > 100)!;
    expect(wheel.turns).toBeCloseTo(5, 3);
  });

  it('C: crank 8T → wheel 40T: 5 crank turns give 1 wheel turn', () => {
    const { sim } = setup(carCommands(8, 40), 'gear-train', { rpm: 60, crankTurns: 5 });
    expect(sim.outputs().ratio).toBeCloseTo(-0.2, 9);
    sim.start();
    run(sim, 10);
    const groups = Object.values(sim.outputs().perGroup).filter((g) => g.rpm > 0);
    expect(groups.map((g) => Math.round(g.turns * 1000) / 1000).sort()).toEqual([1, 5]);
  });

  it('D: an idler gear keeps the ratio and makes the output turn the same way', () => {
    const cmds: EngineCommand[] = [
      add('frame', 'beam-11'),
      ...['a', 'b', 'c'].flatMap((n, i) => [add(`ax-${n}`, 'axle-8'), add(`g-${n}`, 'gear-24t'), link(`ax-${n}`, 'shaft', 'frame', `hole-${1 + i * 3}`), link(`ax-${n}`, 'shaft', `g-${n}`, 'hub')]),
    ];
    const engine = createAssemblyEngine({ catalog: MAKING });
    engine.dispatch({ type: 'transaction', label: 'idler', commands: cmds });
    expect(engine.derived().meshes).toHaveLength(2);
    const sim = createScenarioSimulation('gear-train', { engine });
    sim.build(engine.store.getState().assembly, MAKING, [{ id: 'in', target: 'g-a', kind: 'angularVelocity', value: 20 }]);
    const o = sim.outputs();
    expect(o.ratio).toBeCloseTo(1, 9);
    expect(o.perInstance['g-c']!.direction).toBe(o.perInstance['g-a']!.direction);
    expect(o.perInstance['g-b']!.direction).not.toBe(o.perInstance['g-a']!.direction);
  });

  it('content params: driver/output instance ids and inputRpm (A03 gear-car-01)', () => {
    const { sim, built } = setup(carCommands(40, 8), 'gear-train', { driver: 'crank-axle', output: 'rear-axle', inputRpm: 60, slowMotion: true });
    expect(built).toEqual({ ok: true });
    expect(sim.inputs.map((i) => [i.id, i.value])).toEqual([['crank-axle', 60]]);
    const o = sim.outputs();
    expect(o.ratio).toBeCloseTo(-5, 9);
    expect(o.perInstance['rear-axle']!.rpm).toBeCloseTo(300, 9); // A03: B at 60 rpm → 300
    sim.setInput('crank-axle', -60);
    expect(sim.outputs().ratio).toBeCloseTo(-5, 9);
    expect(sim.outputs().perInstance['crank-axle']!.direction).toBe('cw');
  });

  it('D via params: output past the idler → +1, output on the idler → −1', () => {
    const cmds: EngineCommand[] = [
      add('frame', 'beam-11'),
      ...['a', 'b', 'c'].flatMap((n, i) => [add(`ax-${n}`, 'axle-8'), add(`g-${n}`, 'gear-24t'), link(`ax-${n}`, 'shaft', 'frame', `hole-${1 + i * 3}`), link(`ax-${n}`, 'shaft', `g-${n}`, 'hub')]),
    ];
    expect(setup(cmds, 'gear-train', { driver: 'ax-a', output: 'ax-c' }).sim.outputs().ratio).toBeCloseTo(1, 9);
    expect(setup(cmds, 'gear-train', { driver: 'ax-a', output: 'g-b' }).sim.outputs().ratio).toBeCloseTo(-1, 9);
  });

  it('conflicting drivers jam the train; no driver reports noDriver', () => {
    const { engine } = setup(carCommands(24, 24), 'gear-train');
    const sim = createScenarioSimulation('gear-train', { engine });
    const warn = vi.fn();
    sim.on('warning', warn);
    const res = sim.build(engine.store.getState().assembly, MAKING, [
      { id: 'x', target: 'crank-gear', kind: 'angularVelocity', value: 30 },
      { id: 'y', target: 'wheel-gear', kind: 'angularVelocity', value: 30 },
    ]);
    expect(res).toMatchObject({ ok: false, warning: { kind: 'jammed' } });
    expect(sim.status).toBe('jammed');
    expect(warn).toHaveBeenCalled();
    sim.start();
    expect(sim.status).toBe('jammed');

    const bare = setup([add('a', 'gear-24t')], 'gear-train');
    expect(bare.built).toEqual({ ok: false, warning: { kind: 'noDriver' } });
    expect(bare.sim.outputs()).toEqual({ perGroup: {}, perInstance: {} });
  });

  it('a driven grounded (locked) group jams', () => {
    const { engine } = setup(carCommands(24, 24), 'gear-train');
    engine.dispatch({ type: 'setLocked', instanceId: 'wheel-rl', locked: true });
    const sim = createScenarioSimulation('gear-train', { engine });
    expect(sim.build(engine.store.getState().assembly, MAKING, [])).toMatchObject({ ok: false, warning: { kind: 'jammed' } });
  });
});

describe('simulation shell', () => {
  it('build / stop / reset always emit status (idle → idle) so the scene repaints the rest frame', () => {
    const { engine, sim } = setup(carCommands(24, 24), 'gear-train', { rpm: 60 });
    const statuses: string[] = [];
    const off = sim.on('status', (s) => statuses.push(s));
    sim.build(engine.store.getState().assembly, MAKING, []);
    sim.reset();
    sim.stop();
    expect(statuses).toEqual(['idle', 'idle', 'idle']);
    off();
  });

  it('locks the engine while running/paused, scales time, and stop resets', () => {
    const { engine, sim } = setup(carCommands(24, 24), 'gear-train', { rpm: 60 });
    const statuses: string[] = [];
    const off = sim.on('status', (s) => statuses.push(s));
    sim.step(0.5);
    expect(sim.frame().time).toBe(0); // not running
    sim.setTimeScale(5); // clamped to 2
    sim.start();
    expect(engine.store.getState().locked).toBe(true);
    expect(engine.dispatch(add('x', 'pin'))).toMatchObject({ reason: 'simulation-running' });
    sim.step(0.5); // dt clamped to 1/20, ×2
    expect(sim.frame().time).toBeCloseTo(0.1);
    const g = sim.frame().groupIndexOf['crank-handle']!;
    expect(sim.frame().angle[g]).toBeCloseTo(60 * RPM * 0.1, 5);
    sim.pause();
    expect(engine.store.getState().locked).toBe(true);
    sim.stop();
    expect(engine.store.getState().locked).toBe(false);
    expect(sim.frame().angle[g]).toBe(0);
    sim.start();
    sim.step(0.05);
    sim.reset();
    expect(sim.frame().time).toBe(0);
    expect(sim.frame().angle[g]).toBe(0);
    expect(sim.status).toBe('idle');
    expect(engine.store.getState().locked).toBe(false);
    sim.start();
    sim.pause();
    sim.reset();
    expect(engine.store.getState().locked).toBe(false);
    off();
    expect(statuses).toEqual(['running', 'paused', 'idle', 'running', 'idle', 'running', 'paused', 'idle']);
  });

  it('setInput re-solves (reverse crank) and updates the input list', () => {
    const { sim } = setup(carCommands(24, 24), 'gear-train', { rpm: 30 });
    sim.setInput('crank-handle', -60);
    expect(sim.inputs[0]!.value).toBe(-60);
    expect(sim.outputs().perInstance['crank-handle']).toEqual({ rpm: 60, direction: 'cw' });
    sim.setInput('new-input', 10);
  });

  it('stub scenarios and unknown ids report noDriver', () => {
    for (const id of ['lever-balance', 'winch', 'cam-follower', 'nope']) {
      const { sim, built } = setup([add('a', 'pin')], id);
      expect(built).toEqual({ ok: false, warning: { kind: 'noDriver' } });
      expect(sim.scenarioId).toBe(id);
      sim.setInput('x', 1);
      sim.start();
      expect(sim.status).toBe('idle');
      sim.reset();
    }
    const unbuilt = createScenarioSimulation('gear-train');
    unbuilt.setInput('x', 1);
    expect(unbuilt.outputs()).toEqual({ perGroup: {}, perInstance: {} });
  });
});

describe('vehicle', () => {
  it('drives forward at ω·r and free wheels follow', () => {
    const { sim, built } = setup(carCommands(24, 24), 'vehicle', { rpm: 30 });
    expect(built).toEqual({ ok: true });
    const v = 30 * RPM * 2.5;
    expect(sim.outputs().vehicle!.linearSpeed).toBeCloseTo(v, 9);
    expect(sim.outputs().perInstance['wheel-fl']!.rpm).toBeCloseTo(30, 9);
    sim.start();
    run(sim, 1);
    const d = sim.outputs().vehicle!.distance;
    expect(d).toBeCloseTo(v * 1, 1);
    const off = sim.frame().rootOffset;
    expect(Math.hypot(...off)).toBeCloseTo(d, 6);
  });

  it('a 40T gear reaching below the wheel rim reports groundContact', () => {
    const { built } = setup(carCommands(24, 40), 'vehicle');
    expect(built.ok).toBe(false);
    const w = !built.ok ? built.warning : null;
    expect(w?.kind).toBe('groundContact');
    expect(w?.kind === 'groundContact' && w.instances).toContain('wheel-gear');
  });
});

describe('frame-rigidity (stable-tower-01)', () => {
  it('unbraced rectangle: 1 DOF → shape changes, and the frame shears', () => {
    const { sim, built } = setup(towerCommands(true, false), 'frame-rigidity', { push: 'gentle' });
    expect(built).toEqual({ ok: true });
    expect(sim.outputs().scalars).toEqual({ frameShape: 'changes', dof: 1 });
    sim.start();
    run(sim, 0.5);
    const o = sim.frame().overrides;
    expect(Object.keys(o).sort()).toEqual(['left', 'pin-tl', 'pin-tr', 'right', 'top']);
    expect(o['top']!.position[0]).not.toBeCloseTo(0, 3);
    expect(o['top']!.position[1]).toBeLessThan(6 + 1e-9);
  });

  it('braced rectangle: rigid → stays, no animation', () => {
    const { sim } = setup(towerCommands(true, true), 'frame-rigidity', { push: 'strong' });
    expect(sim.outputs().scalars).toEqual({ frameShape: 'stays', dof: 0 });
    sim.start();
    run(sim, 0.5);
    expect(sim.frame().overrides).toEqual({});
  });

  it('params.fixed picks the ground link of the shear animation', () => {
    const { sim } = setup(towerCommands(true, false), 'frame-rigidity', { fixed: 'left', pushAt: 'pin-tr', push: 'gentle' });
    sim.start();
    run(sim, 0.5);
    expect(Object.keys(sim.frame().overrides)).not.toContain('left');
    expect(Object.keys(sim.frame().overrides)).toContain('bottom');
  });

  it('too few joints → noDriver', () => {
    expect(setup([add('b', 'beam-7')], 'frame-rigidity').built).toEqual({ ok: false, warning: { kind: 'noDriver' } });
  });

  it('rank helper', () => {
    expect(rank([[1, 2], [2, 4]])).toBe(1);
    expect(rank([[0, 1], [1, 0]])).toBe(2);
    expect(rank([])).toBe(0);
  });
});
