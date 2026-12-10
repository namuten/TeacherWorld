import type { Vec3 } from '@/contracts';
import { add, cross, dot, normalize, scale, sub } from '../math';
import { worldPort } from '../assembly/topology';
import { analyse, propagate, type KinematicSolution } from './kinematics';
import { context, num, pick, projectOnAxis, str, UP, type SimContext } from './helpers';
import type { SimParams } from './scenarios';
import type { FrameState, ScenarioModel } from './shell';

/** Energy budget of a wound rubber band (arbitrary units; only ratios matter for students). */
export interface BandEnergy {
  /** Total travel (U) = released energy / rolling loss. */
  readonly distance: number;
  /** Peak speed (U/s) and the time to roll to a stop under the constant rolling loss. */
  readonly peakSpeed: number;
  readonly time: number;
}

/**
 * Saturating band: E(n) = Emax·(1 − e^(−n/n0)), with winds above `slipAt` slipping off. Distance
 * grows with winds but by less each time — never "2배 감으면 2배 멀리" — and stops growing at the
 * slip limit. A constant rolling loss f turns it into distance D = E / f; speed falls linearly from
 * v0 = vMax·√(E/Emax) to 0, so the trip takes T = 2D / v0.
 */
export function bandEnergy(params: SimParams): BandEnergy {
  const winds = Math.max(0, num(params['winds'], 0));
  const slipAt = num(params['slipAt'], 20);
  const n0 = num(params['windScale'], 8);
  const eMax = num(params['bandStrength'], 250);
  const loss = Math.max(1e-6, num(params['rollingLoss'], 1));
  const vMax = num(params['maxSpeed'], 30);
  const energy = eMax * (1 - Math.exp(-Math.min(winds, slipAt) / n0));
  const distance = energy / loss;
  const peakSpeed = vMax * Math.sqrt(energy / eMax);
  return { distance, peakSpeed, time: peakSpeed > 0 ? (2 * distance) / peakSpeed : 0 };
}

/**
 * vehicle + elastic energy source (rubber-car): the band (hook-pin `hook` → driven axle) unwinds,
 * the car rolls `distance` and stops; wheels turn distance / (2π·r). Params: `winds`, `slipAt`,
 * `windScale`, `bandStrength`, `rollingLoss`, `maxSpeed`, `bandFrom` (hook instance), `bandTo`
 * (driven axle; default: the axle of the first wheel). Outputs: vehicle {linearSpeed, distance}
 * (current), scalars distance / wheelTurns / time / speed (whole trip), winds, and the energy split
 * energyElastic / energyMotion / energyHeat (fractions, current).
 */
export function rubberCarModel(params: SimParams): ScenarioModel {
  let sol: KinematicSolution | null = null;
  let ctx: SimContext | null = null;
  let radius = 2.5;
  let driven = -1;
  let forward: Vec3 = [1, 0, 0];
  /** +1 when forward = axis × up (positive wheel turns roll that way), −1 when flipped toward the hook. */
  let dir = 1;
  let hook: Vec3 | null = null;
  let axlePoint: Vec3 | null = null;
  let axleAxis: Vec3 = [0, 0, 1];
  let travelled = 0;
  const e = bandEnergy(params);
  const winds = num(params['winds'], 0);

  const speedAt = (t: number) => (e.time > 0 && t < e.time ? e.peakSpeed * (1 - t / e.time) : 0);
  const distanceAt = (t: number) => {
    const s = Math.min(t, e.time);
    return e.time > 0 ? e.peakSpeed * s - (e.peakSpeed * s * s) / (2 * e.time) : 0;
  };
  const split = (t: number) => {
    const release = 0.15 * e.time;
    const elastic = e.time > 0 ? Math.max(0, 1 - t / release) : 1;
    const v = e.peakSpeed > 0 ? speedAt(t) / e.peakSpeed : 0;
    const motion = (1 - elastic) * v * v;
    return { elastic, motion, heat: Math.max(0, 1 - elastic - motion) };
  };

  const draw = (f: FrameState) => {
    if (!hook || !axlePoint) {
      f.visuals = [];
      return;
    }
    const coil = split(f.time).elastic;
    // Band from the hook to the axle, plus a small wound coil on the axle that shrinks as it unwinds.
    const side = normalize(cross(axleAxis, UP));
    const coilR = 0.3 + 0.25 * coil;
    const loop = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * 2 * Math.PI;
      return add(axlePoint!, add(scale(side, coilR * Math.cos(a)), scale(UP, coilR * Math.sin(a))));
    });
    f.visuals = [{ kind: 'band', id: 'band', points: [hook, ...loop], tension: coil }];
  };

  return {
    build(s, catalog) {
      ctx = context(s, catalog);
      const a = analyse(s, catalog);
      const wheels = s.order.filter((id) => ctx!.idx.part(s.instances[id]!.partId)?.mechanics?.wheel);
      const target = str(params['bandTo']) ?? wheels[0];
      const g = target !== undefined ? a.indexOf[target] : undefined;
      if (g === undefined || !wheels.length) {
        sol = null;
        return { ok: false, warning: { kind: 'noDriver' } };
      }
      driven = g;
      sol = propagate(a, [{ group: g, omega: 1 }]);
      radius = ctx.idx.part(s.instances[wheels[0]!]!.partId)!.mechanics!.wheel!.radius;
      const grp = sol.groups[g]!;
      axleAxis = normalize(grp.axisWorld);
      forward = normalize(cross(axleAxis, UP));
      const hookId = pick(s, ctx.idx, params, 'bandFrom', 'hook')[0];
      hook = hookId ? (worldPort(s, ctx.idx, { instance: hookId, port: 'hook' })?.position ?? s.instances[hookId]!.pose.position) : null;
      const axleMember = grp.members.find((m) => ctx!.idx.part(s.instances[m]!.partId)?.category === 'axle') ?? grp.members[0]!;
      const axlePos = s.instances[axleMember]!.pose.position;
      axlePoint = hook ? projectOnAxis(axlePos, axleAxis, hook) : null;
      // The released band pulls the driven axle toward the hook: the car rolls hook-first (QA S3 #4).
      dir = hook && axlePoint && dot(sub(hook, axlePoint), forward) < 0 ? -1 : 1;
      forward = scale(forward, dir);
      return { ok: true };
    },
    advance(dt, f) {
      if (!sol) return;
      const before = distanceAt(f.time - dt);
      const now = distanceAt(f.time);
      const ds = now - before;
      travelled = now;
      // Wheels: relative ω from the unit-driver solution, scaled so the driven group rolls ds.
      const w = sol.omega[driven]!;
      for (let i = 0; i < f.angle.length; i++) f.angle[i] = f.angle[i]! + (sol.omega[i]! / (w || 1)) * dir * (ds / radius);
      f.rootOffset = scale(forward, now);
      draw(f);
      if (f.time >= e.time) return 'paused';
    },
    reset(f) {
      f.angle.fill(0);
      f.time = 0;
      f.overrides = {};
      f.rootOffset = [0, 0, 0];
      travelled = 0;
      draw(f);
    },
    setInput() {},
    outputs(f) {
      const parts = split(f.time);
      return {
        perGroup: {},
        perInstance: {},
        vehicle: { linearSpeed: speedAt(f.time), distance: travelled },
        scalars: {
          winds,
          distance: e.distance,
          wheelTurns: e.distance / (2 * Math.PI * radius),
          time: e.time,
          speed: e.time > 0 ? e.distance / e.time : 0,
          energyElastic: parts.elastic,
          energyMotion: parts.motion,
          energyHeat: parts.heat,
        },
      };
    },
    groupCount: () => sol?.groups.length ?? 0,
    groupIndexOf: () => ({ ...(sol?.indexOf ?? {}) }),
  };
}
