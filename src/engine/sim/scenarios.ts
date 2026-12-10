import type { InstanceId, PartCatalog, Pose, Vec3 } from '@/contracts';
import { instanceObbs } from '../collision';
import { add, cross, dot, localToWorld, normalize, perpendicular, quatFromAxisAngle, rotate, scale, sub, transformPose } from '../math';
import { worldPort } from '../assembly/topology';
import type { AssemblyEngine, AssemblyState, SimInput, SimOutputs, Simulation } from '../types';
import { analyse, propagate, resolveDrivers, rotationOutputs, RPM, type KinematicSolution } from './kinematics';
import { createSimulationShell, type FrameState, type ScenarioModel } from './shell';
import { analyseLoad, sagAt, type LoadAnalysis } from './frame-load';
import { rank } from './helpers';
import { pulleyModel, winchModel } from './hoist';
import { leverModel } from './lever';
import { camModel } from './cam';
import { rubberCarModel } from './rubber';

export { rank };

export type SimParams = Readonly<Record<string, number | string | boolean>>;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// ── gear-train / vehicle ─────────────────────────────────────────────────────

const GROUND_EPS = 0.05;

function obbMinY(o: { center: Vec3; axes: readonly Vec3[]; half: Vec3 }): number {
  return o.center[1] - o.axes.reduce((s, ax, i) => s + o.half[i]! * Math.abs(ax[1]), 0);
}

/** Wheel centre + radius for each wheel instance. */
function wheels(state: AssemblyState, sol: KinematicSolution) {
  return state.order.flatMap((id) => {
    const inst = state.instances[id]!;
    const def = sol.idx.part(inst.partId);
    const r = def?.mechanics?.wheel?.radius;
    if (!def || !r) return [];
    const hub = def.ports.find((p) => p.gender === 'female');
    const center = hub ? add(localToWorld(inst.pose, hub.position), scale(rotate(inst.pose.rotation, hub.axis), hub.depth / 2)) : inst.pose.position;
    return [{ id, r, center }];
  });
}

function rotationModel(params: SimParams, vehicle: boolean): ScenarioModel {
  let sol: KinematicSolution | null = null;
  let state: AssemblyState | null = null;
  let catalog: PartCatalog | null = null;
  let inputs: SimInput[] = [];
  let distance = 0;
  let speed = 0;
  let forward: Vec3 = [0, 0, 0];
  const stopAfter = num(params['crankTurns'], 0);
  const defaultRpm = num(params['inputRpm'], num(params['rpm'], params['slowMotion'] ? 15 : 30));
  const driverParam = typeof params['driver'] === 'string' ? params['driver'] : undefined;
  const outputParam = typeof params['output'] === 'string' ? params['output'] : undefined;

  const solve = () => {
    const a = analyse(state!, catalog!);
    // Content names the driven instance via `params.driver`; otherwise 'driver'-tagged parts drive.
    const eff: SimInput[] =
      inputs.length || !driverParam || !state!.instances[driverParam] ? inputs : [{ id: driverParam, target: driverParam, kind: 'angularVelocity', value: defaultRpm }];
    const { drivers, specs } = resolveDrivers(a, state!, eff, defaultRpm);
    sol = propagate(a, drivers);
    speed = 0;
    if (vehicle) {
      const ws = wheels(state!, sol);
      const driven = ws.find((w) => Math.abs(sol!.omega[sol!.indexOf[w.id] ?? -1] ?? 0) > 0);
      if (driven) {
        const g = sol.groups[sol.indexOf[driven.id]!]!;
        const w = sol.omega[sol.indexOf[driven.id]!]!;
        forward = normalize(cross(g.axisWorld, [0, 1, 0]));
        speed = w * driven.r;
        for (const other of ws) {
          const gi = sol.indexOf[other.id];
          if (gi === undefined || sol.omega[gi] !== 0 || sol.groups[gi]!.grounded) continue;
          sol.omega[gi] = (speed / other.r) * Math.sign(dot(sol.groups[gi]!.axisWorld, g.axisWorld) || 1);
        }
      }
    }
    return { a, drivers, specs };
  };

  const ratio = (): number | undefined => {
    if (!sol || sol.driverGroups.length === 0) return undefined;
    const input = sol.driverGroups[0]!;
    const win = sol.omega[input]!;
    if (win === 0) return undefined;
    const named = outputParam !== undefined ? sol.indexOf[outputParam] : undefined;
    if (named !== undefined && named !== input) return sol.omega[named]! / win;
    const meshed = new Set(sol.derived.meshes.flatMap((m) => [sol!.indexOf[m.a], sol!.indexOf[m.b]]));
    const candidates = sol.groups.map((_, i) => i).filter((i) => i !== input && meshed.has(i) && sol!.omega[i] !== 0);
    const hasWheel = (i: number) => sol!.groups[i]!.members.some((m) => sol!.idx.part(state!.instances[m]!.partId)?.category === 'wheel');
    const out = candidates.find(hasWheel) ?? candidates[candidates.length - 1];
    return out === undefined ? undefined : sol.omega[out]! / win;
  };

  return {
    build(s, c, ins) {
      state = s;
      catalog = c;
      inputs = [...ins];
      const { drivers, specs } = solve();
      if (drivers.length === 0) return { ok: false, warning: { kind: 'noDriver' }, inputs: specs };
      if (sol!.jammed.length) return { ok: false, warning: { kind: 'jammed', groups: sol!.jammed }, inputs: specs };
      if (vehicle) {
        const ws = wheels(s, sol!);
        const ground = Math.min(...ws.map((w) => w.center[1] - w.r));
        const wheelIds = new Set(ws.map((w) => w.id));
        const touching = s.order.filter(
          (id) => !wheelIds.has(id) && instanceObbs(sol!.idx, s.instances[id]!.partId, s.instances[id]!.pose, 0).some((o) => obbMinY(o) < ground - GROUND_EPS),
        );
        if (ws.length && touching.length) return { ok: false, warning: { kind: 'groundContact', instances: touching }, inputs: specs };
      }
      return { ok: true, inputs: specs };
    },
    advance(dt, f) {
      if (!sol) return;
      for (let i = 0; i < f.angle.length; i++) f.angle[i] = f.angle[i]! + sol.omega[i]! * dt;
      if (vehicle && speed !== 0) {
        distance += Math.abs(speed) * dt;
        f.rootOffset = add(f.rootOffset, scale(forward, speed * dt));
      }
      const d = sol.driverGroups[0];
      if (stopAfter > 0 && d !== undefined && Math.abs(f.angle[d]!) >= stopAfter * 2 * Math.PI - 1e-6) {
        // Land exactly on the target turn count so the record table reads whole numbers.
        const k = (stopAfter * 2 * Math.PI) / Math.abs(f.angle[d]!);
        for (let i = 0; i < f.angle.length; i++) f.angle[i] = f.angle[i]! * k;
        return 'paused';
      }
    },
    reset(f) {
      f.angle.fill(0);
      f.rootOffset = [0, 0, 0];
      f.overrides = {};
      f.time = 0;
      distance = 0;
    },
    setInput(id, value) {
      if (!state || !catalog) return;
      if (!inputs.length && driverParam && state.instances[driverParam]) inputs = [{ id: driverParam, target: driverParam, kind: 'angularVelocity', value: defaultRpm }];
      const existing = inputs.find((i) => i.id === id);
      inputs = existing
        ? inputs.map((i) => (i.id === id ? { ...i, value } : i))
        : [...inputs, { id, target: id, kind: 'angularVelocity', value }];
      solve();
    },
    outputs(f): SimOutputs {
      if (!sol) return { perGroup: {}, perInstance: {} };
      const r = ratio();
      return {
        ...rotationOutputs(sol, f),
        ...(r !== undefined ? { ratio: r } : {}),
        ...(vehicle ? { vehicle: { linearSpeed: Math.abs(speed), distance } } : {}),
      };
    },
    groupCount: () => sol?.groups.length ?? 0,
    groupIndexOf: () => ({ ...(sol?.indexOf ?? {}) }),
  };
}

// ── frame-rigidity ───────────────────────────────────────────────────────────

export interface Frame2D {
  readonly joints: InstanceId[];
  readonly beams: Map<InstanceId, InstanceId[]>;
  readonly dof: number;
}

/**
 * Planar pin-jointed frame: joints = pins, each beam = rigid body over its pins (complete graph of
 * bars). DOF = 2V − 3 − rank(rigidity matrix) at generic positions (Laman-generic).
 */
export function analyseFrame(state: AssemblyState, catalog: PartCatalog): Frame2D {
  const a = analyse(state, catalog);
  const beams = new Map<InstanceId, InstanceId[]>();
  for (const c of Object.values(state.connections)) {
    const fi = state.instances[c.female.instance]!;
    const mi = state.instances[c.male.instance]!;
    // Beams and the base-plate are rigid bodies over their pins (a tower pinned twice to the plate is rigid).
    const cat = a.idx.part(fi.partId)?.category;
    if ((cat !== 'beam' && cat !== 'base') || a.idx.port(mi.partId, c.male.port)?.type !== 'pin') continue;
    beams.set(fi.id, [...new Set([...(beams.get(fi.id) ?? []), mi.id])]);
  }
  const rigidBeams = [...beams].filter(([, js]) => js.length >= 2);
  const joints = [...new Set(rigidBeams.flatMap(([, js]) => js))].sort();
  if (joints.length < 2) return { joints, beams, dof: 0 };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 10;
  const pos = new Map(joints.map((j) => [j, [rnd(), rnd()] as const]));
  const col = new Map(joints.map((j, i) => [j, i * 2]));
  const rows: number[][] = [];
  for (const [, js] of rigidBeams) {
    for (let i = 0; i < js.length; i++) {
      for (let k = i + 1; k < js.length; k++) {
        const p = pos.get(js[i]!)!;
        const q = pos.get(js[k]!)!;
        const row = new Array<number>(joints.length * 2).fill(0);
        const dx = p[0] - q[0];
        const dy = p[1] - q[1];
        row[col.get(js[i]!)!] = dx;
        row[col.get(js[i]!)! + 1] = dy;
        row[col.get(js[k]!)!] = -dx;
        row[col.get(js[k]!)! + 1] = -dy;
        rows.push(row);
      }
    }
  }
  return { joints, beams, dof: Math.max(0, 2 * joints.length - 3 - rank(rows)) };
}

/** Four-bar loop ground A–B, crank A–D, rocker B–C, coupler D–C (all two-pin beams). */
function findFourBar(state: AssemblyState, frame: Frame2D, jointPos: (j: InstanceId) => Vec3, fixed?: InstanceId) {
  const two = [...frame.beams].filter(([, js]) => js.length === 2) as [InstanceId, [InstanceId, InstanceId]][];
  const meanY = (js: InstanceId[]) => js.reduce((s, j) => s + jointPos(j)[1], 0) / js.length;
  // Ground link: `params.fixed` if it is a two-pin beam, else the lowest one.
  const grounds = [...two].sort((x, y) => Number(y[0] === fixed) - Number(x[0] === fixed) || meanY(x[1]) - meanY(y[1]) || x[0].localeCompare(y[0]));
  for (const [g, [A, B]] of grounds) {
    for (const [crank, cj] of two) {
      if (crank === g || !cj.includes(A) || cj.includes(B)) continue;
      const D = cj[0] === A ? cj[1] : cj[0];
      for (const [rocker, rj] of two) {
        if (rocker === g || rocker === crank || !rj.includes(B) || rj.includes(A)) continue;
        const C = rj[0] === B ? rj[1] : rj[0];
        const coupler = two.find(([id, js]) => id !== g && id !== crank && id !== rocker && js.includes(C) && js.includes(D));
        if (coupler) return { A, B, C, D, crank, rocker, coupler: coupler[0], state };
      }
    }
  }
  return undefined;
}

function frameModel(params: SimParams): ScenarioModel {
  let frame: Frame2D | null = null;
  let anim: { amp: number; apply: (theta: number) => Record<InstanceId, Pose> } | null = null;
  let loaded: LoadAnalysis | null = null;
  const amp = ((params['push'] === 'strong' ? 25 : 12) * Math.PI) / 180;
  const period = 2;
  const load = params['load'];
  const withLoad = load !== undefined && load !== false && load !== 0;

  return {
    build(state, catalog) {
      frame = analyseFrame(state, catalog);
      anim = null;
      loaded = null;
      if (frame.joints.length < 3) return { ok: false, warning: { kind: 'noDriver' } };
      if (withLoad) {
        // Stage 3 (strong-bridge): point load with supports; actual-geometry rigidity.
        loaded = analyseLoad(state, catalog, frame, params);
        return { ok: true };
      }
      if (frame.dof > 0) {
        const a = analyse(state, catalog);
        const pinPort = (j: InstanceId) => worldPort(state, a.idx, { instance: j, port: a.idx.part(state.instances[j]!.partId)!.ports[0]!.id })!;
        const jointPos = (j: InstanceId) => pinPort(j).position;
        const fb = findFourBar(state, frame, jointPos, typeof params['fixed'] === 'string' ? params['fixed'] : undefined);
        if (fb) {
          const k = normalize(pinPort(fb.A).axis);
          const u = perpendicular(k);
          const v = cross(k, u);
          const to2 = (p: Vec3) => [dot(p, u), dot(p, v)] as const;
          const P = (j: InstanceId) => to2(jointPos(j));
          const [A, B, C, D] = [P(fb.A), P(fb.B), P(fb.C), P(fb.D)];
          const len = (p: readonly number[], q: readonly number[]) => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!);
          const lAD = len(A, D);
          const lBC = len(B, C);
          const lCD = len(C, D);
          const th0 = Math.atan2(D[1] - A[1], D[0] - A[0]);
          const ang = (p: readonly number[], q: readonly number[]) => Math.atan2(q[1]! - p[1]!, q[0]! - p[0]!);
          const lift = (p: readonly number[], ref: Vec3): Vec3 => add(scale(u, p[0]!), add(scale(v, p[1]!), scale(k, dot(ref, k))));
          anim = {
            amp,
            apply(theta) {
              const D2 = [A[0] + lAD * Math.cos(th0 + theta), A[1] + lAD * Math.sin(th0 + theta)];
              // C2: intersection of circle(B, lBC) and circle(D2, lCD) nearest the rest position C.
              const dx = D2[0]! - B[0];
              const dy = D2[1]! - B[1];
              const d = Math.hypot(dx, dy);
              const aa = (lBC * lBC - lCD * lCD + d * d) / (2 * d);
              const h = Math.sqrt(Math.max(0, lBC * lBC - aa * aa));
              const mx = B[0] + (aa * dx) / d;
              const my = B[1] + (aa * dy) / d;
              const c1 = [mx + (h * dy) / d, my - (h * dx) / d];
              const c2 = [mx - (h * dy) / d, my + (h * dx) / d];
              const C2 = len(c1, C) <= len(c2, C) ? c1 : c2;
              const out: Record<InstanceId, Pose> = {};
              const moveBeam = (beam: InstanceId, p0: readonly number[], q0: readonly number[], p1: readonly number[], q1: readonly number[], refJ: InstanceId) => {
                const ref = jointPos(refJ);
                const rot = quatFromAxisAngle(k, ang(p1, q1) - ang(p0, q0));
                out[beam] = transformPose(state.instances[beam]!.pose, rot, lift(p0, ref), lift(p1, ref));
              };
              moveBeam(fb.crank, A, D, A, D2, fb.A);
              moveBeam(fb.rocker, B, C, B, C2, fb.B);
              moveBeam(fb.coupler, D, C, D2, C2, fb.D);
              for (const [j, from, to] of [[fb.D, D, D2], [fb.C, C, C2]] as const) {
                const inst = state.instances[j]!;
                out[j] = { position: add(inst.pose.position, sub(lift(to, jointPos(j)), lift(from, jointPos(j)))), rotation: inst.pose.rotation };
              }
              return out;
            },
          };
        }
      }
      return { ok: true };
    },
    advance(_dt, f) {
      if (loaded) {
        f.overrides = loaded.pose(sagAt(params, f.time));
        if (f.time >= 1.6) return 'paused';
        return;
      }
      if (anim) f.overrides = anim.apply(anim.amp * Math.sin((2 * Math.PI * f.time) / period));
    },
    reset(f) {
      f.time = 0;
      f.overrides = {};
      f.rootOffset = [0, 0, 0];
    },
    setInput() {},
    outputs: () => {
      const scalars: Record<string, string | number> = loaded
        ? { frameShape: loaded.sags ? 'changes' : 'stays', underLoad: loaded.sags ? 'sags' : 'holds', dof: loaded.dof }
        : { frameShape: frame && frame.dof > 0 ? 'changes' : 'stays', dof: frame?.dof ?? 0 };
      return { perGroup: {}, perInstance: {}, scalars };
    },
    groupCount: () => 0,
    groupIndexOf: () => ({}),
  };
}

// ── stubs ────────────────────────────────────────────────────────────────────

/** Unknown scenario ids: a typed stub (always `noDriver`). */
function stubModel(): ScenarioModel {
  return {
    build: () => ({ ok: false, warning: { kind: 'noDriver' } }),
    advance() {},
    reset(f) {
      f.time = 0;
    },
    setInput() {},
    outputs: () => ({ perGroup: {}, perInstance: {} }),
    groupCount: () => 0,
    groupIndexOf: () => ({}),
  };
}

/**
 * Simulation for a content scenario (architecture §4). Pass `engine` so start/stop lock it
 * (invariant 7). Call `build(engine.store.getState().assembly, catalog, [])` before `start()`.
 */
export function createScenarioSimulation(scenarioId: string, opts: { engine?: AssemblyEngine; params?: SimParams } = {}): Simulation {
  const params = opts.params ?? {};
  const factories: Record<string, () => ScenarioModel> = {
    'gear-train': () => rotationModel(params, false),
    // Stage 3: `winds` switches the vehicle to the rubber-band energy model.
    vehicle: () => (params['winds'] !== undefined ? rubberCarModel(params) : rotationModel(params, true)),
    'frame-rigidity': () => frameModel(params),
    'lever-balance': () => leverModel(params),
    'pulley-lift': () => pulleyModel(params),
    winch: () => winchModel(params),
    'cam-follower': () => camModel(params),
  };
  const model = (factories[scenarioId] ?? stubModel)();
  return createSimulationShell(scenarioId, model, opts.engine);
}

export { RPM };
export type { FrameState };
