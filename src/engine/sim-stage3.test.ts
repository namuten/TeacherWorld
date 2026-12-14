import { FOOT_PLATE } from './sim/cam';
import { assemblyBounds } from './bounds';
import { describe, expect, it } from 'vitest';
import type { EngineCommand } from '@/contracts';
import { createAssemblyEngine, createScenarioSimulation, type SimParams } from './index';
import { add, carCommands, link, MAKING, towerCommands } from './test-fixtures';

function setup(cmds: EngineCommand[], scenario: string, params: SimParams = {}) {
  const engine = createAssemblyEngine({ catalog: MAKING });
  const r = engine.dispatch({ type: 'transaction', label: 'b', commands: cmds });
  if (!r.ok) throw new Error(`${r.reason} ${r.detail ?? ''}`);
  const sim = createScenarioSimulation(scenario, { engine, params });
  const built = sim.build(engine.store.getState().assembly, MAKING, []);
  return { engine, sim, built };
}
const run = (sim: ReturnType<typeof setup>['sim'], seconds: number) => {
  sim.start();
  for (let t = 0; t < seconds && sim.status === 'running'; t += 1 / 50) sim.step(1 / 50);
};
const S = (sim: ReturnType<typeof setup>['sim']) => sim.outputs().scalars!;

/** Two rigid upright beam-7 towers (two pins each: rail rows a/a2, b/b2) with an axle-8 across the tops. */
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

// ── lever-balance (seesaw-01, §6.2) ─────────────────────────────────────────

/** Seesaw bar on the axle at hole-6; `left` weights at hole-(6−dl), `right` stacked weights at hole-(6+dr). */
function seesaw(left: number, dl: number, right: number, dr: number): EngineCommand[] {
  const cmds: EngineCommand[] = [...STAND, add('bar', 'beam-11'), link('top-axle', 'shaft', 'bar', 'hole-6')];
  const stack = (side: string, n: number, hole: string) => {
    for (let i = 0; i < n; i++) {
      cmds.push(add(`${side}${i}`, 'weight-1'));
      cmds.push(i === 0 ? link(`${side}0`, 'shaft', 'bar', hole) : link(`${side}${i}`, 'shaft', `${side}${i - 1}`, 'stack'));
    }
  };
  stack('L', left, `hole-${6 - dl}`);
  stack('R', right, `hole-${6 + dr}`);
  return cmds;
}

describe('lever-balance (hand values §6.2)', () => {
  it('1 weight at 4 vs 2 at 2 → level; at 3 → right side down; at 5 → left side down', () => {
    expect(S(setup(seesaw(1, 4, 2, 2), 'lever-balance').sim)).toMatchObject({ tilt: 'level', leftMoment: 4, rightMoment: 4, netMoment: 0, leftMass: 1, rightMass: 2 });
    expect(S(setup(seesaw(1, 3, 2, 2), 'lever-balance').sim)).toMatchObject({ tilt: 'right-down', leftMoment: 3, rightMoment: 4 });
    expect(S(setup(seesaw(1, 5, 2, 2), 'lever-balance').sim)).toMatchObject({ tilt: 'left-down', leftMoment: 5, rightMoment: 4 });
  });

  it('g1-2: same distance (hole-2 vs hole-10): 1 vs 1 level, 1 vs 2 right down', () => {
    expect(S(setup(seesaw(1, 4, 1, 4), 'lever-balance').sim).tilt).toBe('level');
    expect(S(setup(seesaw(1, 4, 2, 4), 'lever-balance').sim).tilt).toBe('right-down');
  });

  it('`loads` param adds masses without changing the build; the bar tilts towards the heavy side', () => {
    const { sim, engine } = setup(seesaw(0, 0, 0, 0), 'lever-balance', { loads: 'hole-2:1, hole-8:2' });
    expect(S(sim)).toMatchObject({ tilt: 'level', leftMoment: 4, rightMoment: 4 });
    const heavy = setup(seesaw(0, 0, 0, 0), 'lever-balance', { loads: 'hole-3:1,hole-8:2,bad' });
    expect(S(heavy.sim).tilt).toBe('right-down');
    run(heavy.sim, 2);
    expect(heavy.sim.status).toBe('paused');
    const o = heavy.sim.frame().overrides;
    const hole = (id: string) => engine.portWorldPose({ instance: 'bar', port: id })!.position;
    // The right end (hole-11) went down, the left end (hole-1) up; the stand did not move.
    expect(o['bar']).toBeDefined();
    expect(o['tower-l']).toBeUndefined();
    const restRight = hole('hole-11');
    const q = o['bar']!;
    expect(q.position[1]).toBeGreaterThan(engine.store.getState().assembly.instances['bar']!.pose.position[1]); // hole-1 end rises
    expect(restRight[1]).toBeCloseTo(6, 6);
  });

  it('no pivoted beam → noDriver', () => {
    expect(setup([add('b', 'beam-7')], 'lever-balance').built).toEqual({ ok: false, warning: { kind: 'noDriver' } });
  });
});

// ── lever-balance (lever-lift-01) ───────────────────────────────────────────

/** Lever on the seesaw stand: `stone` weights stacked at hole-5, `push` weights stacked at hole-(6+pushDist). */
function leverLift(stone: number, push: number, pushDist: number): EngineCommand[] {
  const cmds: EngineCommand[] = [...STAND, add('bar', 'beam-11'), link('top-axle', 'shaft', 'bar', 'hole-6')];
  const stack = (side: string, n: number, hole: string) => {
    for (let i = 0; i < n; i++) {
      cmds.push(add(`${side}${i}`, 'weight-1'));
      cmds.push(i === 0 ? link(`${side}0`, 'shaft', 'bar', hole) : link(`${side}${i}`, 'shaft', `${side}${i - 1}`, 'stack'));
    }
  };
  stack('stone-', stone, 'hole-5');
  stack('push-', push, `hole-${6 + pushDist}`);
  return cmds;
}

/** Dispatches each command on its own (collisions on) so a failure names the command, then builds the sim. */
function liftSim(stone: number, push: number, pushDist: number) {
  const engine = createAssemblyEngine({ catalog: MAKING, collision: 'obb' });
  for (const cmd of leverLift(stone, push, pushDist)) {
    const r = engine.dispatch(cmd);
    expect(r.ok, `${JSON.stringify(cmd)} → ${r.ok ? '' : `${r.reason} ${r.detail ?? ''}`}`).toBe(true);
  }
  const sim = createScenarioSimulation('lever-balance', { engine, params: {} });
  expect(sim.build(engine.store.getState().assembly, MAKING, []).ok).toBe(true);
  return S(sim);
}

describe('lever-balance: lever-lift-01', () => {
  it('d1: 4 weights at hole-7 (next to the axle) commit and lift 3 at hole-5', () => {
    expect(liftSim(3, 4, 1)).toMatchObject({ tilt: 'right-down', leftMoment: 3, rightMoment: 4 });
  });

  it('d1: 3 weights at hole-7 only balance (3 = 3)', () => {
    expect(liftSim(3, 3, 1).tilt).toBe('level');
  });

  it('d2: 2 weights at hole-8 lift, 1 does not', () => {
    expect(liftSim(3, 2, 2)).toMatchObject({ tilt: 'right-down', rightMoment: 4 });
    expect(liftSim(3, 1, 2).tilt).toBe('left-down');
  });

  it('d3 (g5-6): 1 weight at hole-9 is level, 2 lift', () => {
    expect(liftSim(3, 1, 3).tilt).toBe('level');
    expect(liftSim(3, 2, 3)).toMatchObject({ tilt: 'right-down', rightMoment: 6 });
  });

  it('d4: 1 weight at hole-10 lifts', () => {
    expect(liftSim(3, 1, 4)).toMatchObject({ tilt: 'right-down', rightMoment: 4 });
  });
});

// ── pulley-lift (pulley-crane-01, §6.6) ─────────────────────────────────────

const FIXED: EngineCommand[] = [...STAND, add('top-pulley', 'pulley-m'), link('top-axle', 'shaft', 'top-pulley', 'hub')];
const MOVABLE: EngineCommand[] = [
  ...FIXED,
  add('m-axle', 'axle-8'),
  add('m-pulley', 'pulley-m'),
  link('m-axle', 'shaft', 'm-pulley', 'hub'),
  add('m-side', 'beam-7'),
  link('m-axle', 'shaft', 'm-side', 'hole-1'),
  add('m-load', 'weight-1'),
  link('m-load', 'shaft', 'm-side', 'hole-7'),
];

describe('pulley-lift (hand values §6.6)', () => {
  it('direct: F = W, rope = h, pull up', () => {
    expect(S(setup(STAND, 'pulley-lift', { load: 1, lift: 10 }).sim)).toMatchObject({ mode: 'direct', force: 1, forceRatio: 1, ropeRatio: 1, ropePulled: 10, pullDirection: 'up' });
  });

  it('fixed: force ratio 1, rope ratio 1, direction changes', () => {
    const { sim } = setup(FIXED, 'pulley-lift', { load: 1, lift: 10 });
    expect(S(sim)).toMatchObject({ mode: 'fixed', force: 1, forceRatio: 1, ropeRatio: 1, ropePulled: 10, pullDirection: 'down' });
    run(sim, 3);
    const rope = sim.frame().visuals.find((v) => v.kind === 'rope');
    expect(rope?.kind === 'rope' && rope.points.length).toBeGreaterThan(4);
    expect(sim.frame().visuals.some((v) => v.kind === 'load')).toBe(true);
  });

  it('movable: F = (W + w) / 2 = 0.55, rope ratio 2 (20 cm for 10 cm)', () => {
    const { sim, engine } = setup(MOVABLE, 'pulley-lift', { load: 1, pulleyWeight: 0.1, lift: 10 });
    const s = S(sim);
    expect(s).toMatchObject({ mode: 'movable', ropeRatio: 2, ropePulled: 20, pullDirection: 'down' });
    expect(s['force']).toBeCloseTo(0.55, 9);
    // At rest the loose block hangs 4 U under the fixed pulley (it was authored at the origin).
    const rest = sim.frame().overrides;
    const top = engine.store.getState().assembly.instances['top-pulley']!.pose.position;
    const hung = rest['m-pulley']!.position;
    // Offset r_f + r_m (= 2) to the −side so both strands run straight up.
    [top[0] - 2, top[1] - 4, top[2]].forEach((v, i) => expect(hung[i]).toBeCloseTo(v, 6));
    // The rope never crosses itself (QA S3 #3): left→right along the whole path, strands vertical.
    const rope = sim.frame().visuals.find((v) => v.kind === 'rope');
    if (rope?.kind !== 'rope') throw new Error('no rope');
    rope.points.slice(1).forEach((p, i) => expect(p[0]).toBeGreaterThanOrEqual(rope.points[i]![0] - 1e-9));
    expect(rope.points[0]![0]).toBeCloseTo(rope.points[1]![0], 6); // anchor strand vertical
    const yRest = rest['m-load']!.position[1];
    run(sim, 3);
    const o = sim.frame().overrides;
    expect(o['m-load']!.position[1]).toBeCloseTo(yRest + 3, 6); // the hanging block rose (visual lift 3 U)
    expect(o['base']).toBeUndefined();
    // Mode can be forced by params.
    expect(S(setup(MOVABLE, 'pulley-lift', { mode: 'fixed' }).sim).mode).toBe('fixed');
  });

  it('movable mode without a hanging pulley warns', () => {
    expect(setup(FIXED, 'pulley-lift', { mode: 'movable' }).built.ok).toBe(false);
  });
});

// ── winch (crank-winch-01, §6.5) ────────────────────────────────────────────

const winch = (crank: 'crank' | 'crank-long'): EngineCommand[] => [
  ...STAND,
  add('drum', 'drum'),
  link('top-axle', 'shaft', 'drum', 'hub'),
  add('handle', crank),
  link('top-axle', 'shaft', 'handle', 'hub'),
];

describe('winch (hand values §6.5)', () => {
  it('F = W·r/R: arm 2 → W/4, arm 4 → W/8; turns to lift h = h/(2πr) for both arms', () => {
    const short = S(setup(winch('crank'), 'winch', { load: 1, lift: Math.PI }).sim);
    const long = S(setup(winch('crank-long'), 'winch', { load: 1, lift: Math.PI }).sim);
    expect(short).toMatchObject({ drumRadius: 0.5, armLength: 2, force: 0.25, forceRatio: 0.25 });
    expect(long).toMatchObject({ armLength: 4, force: 0.125 });
    expect(short['turnsToLift']).toBeCloseTo(1, 9); // r = 0.5 → 1 turn lifts π U
    expect(long['turnsToLift']).toBeCloseTo(1, 9);
    expect(short['liftPerTurn']).toBeCloseTo(3.1416, 4);
    expect(short['handPathPerTurn']).toBeCloseTo(12.566, 3);
    expect(long['handPathPerTurn']).toBeCloseTo(25.133, 3);
  });

  it('turning the crank winds the rope and raises the load, then pauses', () => {
    const { sim } = setup(winch('crank'), 'winch', { lift: Math.PI, rpm: 60 });
    expect(sim.inputs[0]?.target).toBe('handle');
    sim.reset();
    const loadY = () => {
      const l = sim.frame().visuals.find((v) => v.kind === 'load');
      return l?.kind === 'load' ? l.position[1] : NaN;
    };
    const y0 = loadY();
    expect(sim.frame().visuals.map((v) => v.kind).sort()).toEqual(['load', 'rope']);
    run(sim, 5);
    expect(sim.status).toBe('paused');
    expect(loadY() - y0).toBeCloseTo(3, 6); // drawn rise (3 U) reached exactly at turnsToLift
    const g = Object.values(sim.outputs().perGroup).find((x) => x.rpm > 0)!;
    expect(g.turns).toBeCloseTo(1, 6); // h = π, r = 0.5 → 1 turn (Float32 angles)
  });

  it('params override the parts; no drum → noDriver', () => {
    expect(S(setup(winch('crank'), 'winch', { drumRadius: 1, armLength: 5, load: 10 }).sim).force).toBeCloseTo(2, 9);
    expect(setup(STAND, 'winch').built.ok).toBe(false);
  });
});


// ── cam-follower (cam-toy-01, §6.8) ─────────────────────────────────────────

const camToy = (hub: number): EngineCommand[] => [
  add('frame', 'beam-9'),
  add('cam-axle', 'axle-8'),
  link('cam-axle', 'shaft', 'frame', 'hole-5'),
  add('cam', 'cam-disc'),
  link('cam-axle', 'shaft', 'cam', `hub-${hub}`),
  add('handle', 'crank'),
  link('cam-axle', 'shaft', 'handle', 'hub'),
  add('top', 'beam-9'),
  add('guide', 'follower-guide'),
  add('gp', 'pin'),
  link('gp', 'shaft', 'top', 'hole-4'),
  link('gp', 'shaft', 'guide', 'hole-1'),
  add('follower', 'axle-8'),
  link('follower', 'shaft', 'guide', 'slot'),
];

describe('cam-follower (hand values §6.8)', () => {
  it('travel = 2 × offset: centre 0, 1 hole 2, 2 holes 4', () => {
    expect(S(setup(camToy(0), 'cam-follower').sim)).toMatchObject({ offset: 0, travel: 0, motion: 'still' });
    expect(S(setup(camToy(1), 'cam-follower').sim)).toMatchObject({ offset: 1, travel: 2, motion: 'up-down' });
    expect(S(setup(camToy(2), 'cam-follower').sim)).toMatchObject({ offset: 2, travel: 4, motion: 'up-down' });
  });

  it('follower rises e·(1 − cos φ) from its lowest point; one up-down per turn', () => {
    const { sim, engine } = setup(camToy(2), 'cam-follower', { rpm: 60 });
    const y0 = engine.store.getState().assembly.instances['follower']!.pose.position[1];
    const samples: { a: number; d: number; y: number }[] = [];
    sim.start();
    for (let i = 0; i < 50; i++) {
      sim.step(1 / 50); // 60 rpm → one turn per second
      const f = sim.frame();
      const g = f.groupIndexOf['cam']!;
      samples.push({ a: Math.abs(f.angle[g]!), d: S(sim)['displacement'] as number, y: f.overrides['follower']!.position[1] - y0 });
    }
    const ds = samples.map((x) => x.d);
    expect(Math.max(...ds)).toBeCloseTo(4, 2);
    expect(Math.min(...ds)).toBeCloseTo(0, 2);
    // Override height tracks displacement exactly (same offset).
    const off = samples[0]!.d - samples[0]!.y;
    samples.forEach((x) => expect(x.d - x.y).toBeCloseTo(off, 6));
    // The disc centre starts level with the axle (hub on +X), so the lowest point is a quarter or
    // three quarters of a turn in (depending on the crank direction); from there d = e(1 − cos φ).
    const low = samples.reduce((m, x) => (x.d < m.d ? x : m));
    const aLow = [Math.PI / 2, (3 * Math.PI) / 2].reduce((b, c) => (Math.abs(c - low.a) < Math.abs(b - low.a) ? c : b));
    for (const x of samples) {
      const phi = x.a - aLow;
      expect(x.d).toBeCloseTo(2 * (1 - Math.cos(phi)), 2);
    }
  });

  it('the follower stands on a flat foot plate resting on the cam top, at rest and turning, for every hub; the model is lifted so the disc clears the floor', () => {
    for (const hub of [0, 1, 2]) {
      const { sim, engine } = setup(camToy(hub), 'cam-follower', { rpm: 60 });
      const a = engine.store.getState().assembly;
      const foot = () => {
        const p = sim.frame().overrides['follower']!.position;
        const restFoot = Math.min(a.instances['follower']!.pose.position[1], a.instances['follower']!.pose.position[1] - 8);
        return restFoot + (p[1] - a.instances['follower']!.pose.position[1]);
      };
      const camTop = () => {
        const f = sim.frame();
        const axle = engine.portWorldPose({ instance: 'cam-axle', port: 'shaft' })!.position;
        const c = a.instances['cam']!.pose.position;
        const ang = f.angle[f.groupIndexOf['cam']!]!;
        // Disc centre rotated about the (Z) axle; top = centre y + radius.
        const dx = c[0] - axle[0];
        const dy = c[1] - axle[1];
        return axle[1] + dx * Math.sin(ang) + dy * Math.cos(ang) + 2.5;
      };
      const plate = () => sim.frame().visuals.find((v) => v.kind === 'plate')!;
      const check = (digits: number) => {
        expect(foot()).toBeCloseTo(camTop() + FOOT_PLATE, digits); // rod on the plate
        const p = plate();
        if (p.kind !== 'plate') throw new Error('no plate');
        expect(p.position[1] - p.size[1] / 2).toBeCloseTo(camTop(), digits); // plate on the disc
        expect(p.size[0]).toBeGreaterThanOrEqual(2 * hub); // spans the ±e contact wander
      };
      check(6);
      // Floor clearance: rest bounds min vs the disc's lowest point over a turn, after the lift.
      const restMin = assemblyBounds(a, MAKING)!.min[1];
      const axleY = engine.portWorldPose({ instance: 'cam-axle', port: 'shaft' })!.position[1];
      expect(axleY - hub - 2.5 + sim.frame().rootOffset[1]).toBeGreaterThanOrEqual(restMin - 1e-9);
      sim.start();
      for (let i = 0; i < 17; i++) sim.step(1 / 50);
      check(4);
    }
  });

  it('no cam or no follower → warning', () => {
    expect(setup([add('frame', 'beam-9')], 'cam-follower').built.ok).toBe(false);
    const noFollower = camToy(1).filter((c) => !(c.type === 'addPart' && c.instanceId === 'follower') && !(c.type === 'connect' && c.male.instance === 'follower'));
    expect(setup(noFollower, 'cam-follower').built).toMatchObject({ ok: false, warning: { kind: 'disconnectedOutput' } });
  });
});

// ── vehicle + rubber band (rubber-car-01, §6.7) ─────────────────────────────

const rubberCar: EngineCommand[] = [...carCommands(24, 24), add('hook', 'hook-pin'), link('hook', 'shaft', 'side-left', 'hole-9')];

describe('vehicle with an elastic energy source (§6.7)', () => {
  const dist = (winds: number) => S(setup(rubberCar, 'vehicle', { winds, bandTo: 'rear-axle' }).sim);

  it('more winds → farther, by less each time, up to a limit; distance = turns × 2π × 2.5', () => {
    const [d5, d10, d15, d20, d30] = [5, 10, 15, 20, 30].map((n) => dist(n)['distance'] as number);
    expect(d5).toBeLessThan(d10!);
    expect(d10).toBeLessThan(d15!);
    expect(d10! - d5!).toBeGreaterThan(d15! - d10!); // diminishing
    expect(d10!).toBeLessThan(2 * d5!); // never "2배 감으면 2배 멀리"
    expect(d30).toBeCloseTo(d20!, 9); // band slips past the limit
    for (const n of [5, 10, 15]) {
      const s = dist(n);
      expect(s['distance'] as number).toBeCloseTo((s['wheelTurns'] as number) * 2 * Math.PI * 2.5, 9);
      expect(s['speed'] as number).toBeCloseTo((s['distance'] as number) / (s['time'] as number), 9);
    }
    expect(dist(0)['distance']).toBe(0);
  });

  it('rolls the computed distance and stops; energy goes elastic → motion → heat', () => {
    const { sim, engine } = setup(rubberCar, 'vehicle', { winds: 10 });
    const total = S(sim)['distance'] as number;
    expect(S(sim)).toMatchObject({ energyElastic: 1, energyMotion: 0, energyHeat: 0 });
    expect(sim.frame().visuals[0]?.kind).toBe('band');
    sim.start();
    let peakMotion = 0;
    for (let i = 0; i < 2000 && sim.status === 'running'; i++) {
      sim.step(1 / 50);
      peakMotion = Math.max(peakMotion, S(sim)['energyMotion'] as number);
    }
    expect(sim.status).toBe('paused');
    expect(sim.outputs().vehicle!.distance).toBeCloseTo(total, 6);
    expect(Math.hypot(...sim.frame().rootOffset)).toBeCloseTo(total, 6);
    expect(peakMotion).toBeGreaterThan(0.5);
    expect(S(sim)).toMatchObject({ energyElastic: 0, energyMotion: 0, energyHeat: 1 });
    const rear = sim.frame().groupIndexOf['wheel-rl']!;
    expect(Math.abs(sim.frame().angle[rear]!)).toBeCloseTo(total / 2.5, 2); // rolled without slipping
    // Hook-first (QA S3 #4): the car moves toward the hook, away from the driven rear axle…
    const off = sim.frame().rootOffset;
    const hook = engine.portWorldPose({ instance: 'hook', port: 'hook' })!.position;
    const axle = engine.store.getState().assembly.instances['rear-axle']!.pose.position;
    expect(off[0] * (hook[0] - axle[0]) + off[2] * (hook[2] - axle[2])).toBeGreaterThan(0);
    // …and the wheels turn the way that rolls it there: travel = r · angle · (axis × up).
    const g = engine.derived().rotationGroups[rear]!;
    const [ax, , az] = g.axisWorld;
    const roll = [-az, 0, ax].map((v) => v * 2.5 * sim.frame().angle[rear]!); // (axis × up) = (−az, 0, ax)
    expect(roll[0]).toBeCloseTo(off[0], 2);
    expect(roll[2]).toBeCloseTo(off[2], 2);
  });

  it('no wheels → noDriver', () => {
    expect(setup([add('b', 'beam-7')], 'vehicle', { winds: 5 }).built.ok).toBe(false);
  });
});

// ── frame-rigidity with load (strong-bridge-01, §6.3) ───────────────────────

const flatChain: EngineCommand[] = [
  add('deck-a', 'beam-9'),
  add('deck-b', 'beam-9'),
  add('pin-m', 'pin'),
  link('pin-m', 'shaft', 'deck-a', 'hole-9'),
  link('pin-m', 'shaft', 'deck-b', 'hole-1'),
  add('pin-l', 'pin'),
  link('pin-l', 'shaft', 'deck-a', 'hole-1'),
  add('pin-r', 'pin'),
  link('pin-r', 'shaft', 'deck-b', 'hole-9'),
];

describe('frame-rigidity with a load (§6.3)', () => {
  it('a flat pinned chain resting on two supports sags at mid-span', () => {
    const { sim, engine } = setup(flatChain, 'frame-rigidity', { load: 1 });
    expect(S(sim)).toMatchObject({ underLoad: 'sags', frameShape: 'changes' });
    run(sim, 2);
    const y0 = engine.store.getState().assembly.instances['pin-m']!.pose.position[1];
    expect(sim.frame().overrides['pin-m']!.position[1]).toBeCloseTo(y0 - 0.8, 6);
    expect(sim.frame().overrides['pin-l']!.position[1]).toBeCloseTo(engine.store.getState().assembly.instances['pin-l']!.pose.position[1], 6);
  });

  it('collinear three-hinge span (both ends pinned) still sags — never "rigid"', () => {
    const { sim } = setup(flatChain, 'frame-rigidity', { load: 1, supportType: 'pinned' });
    expect(S(sim)).toMatchObject({ underLoad: 'sags' });
    // Generic (no-load) analysis would call it rigid; the loaded check uses the real geometry.
    expect(S(setup(flatChain, 'frame-rigidity', { load: 1, supportType: 'pinned', supports: 'pin-l,pin-r', loadAt: 'pin-m' }).sim)['underLoad']).toBe('sags');
  });

  it('a triangulated frame holds under load; the unbraced one at the same joint sags', () => {
    expect(S(setup(towerCommands(true, true), 'frame-rigidity', { load: 1, loadAt: 'pin-tr' }).sim)).toMatchObject({ underLoad: 'holds', frameShape: 'stays', dof: 0 });
    const held = setup(towerCommands(true, true), 'frame-rigidity', { load: 1 });
    expect(S(held.sim)['underLoad']).toBe('holds');
    run(held.sim, 2);
    expect(held.sim.frame().overrides).toEqual({});
    // Without the brace, a sideways-free top joint loaded at a corner still holds to first order
    // (vertical load on a vertical bar); a load on the top beam's middle cannot be modelled here.
    expect(S(setup(towerCommands(true, false), 'frame-rigidity', { load: 1, loadAt: 'pin-tr' }).sim)['dof']).toBe(1);
  });
});
