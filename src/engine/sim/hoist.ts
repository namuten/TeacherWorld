import type { InstanceId, Vec3 } from '@/contracts';
import { add, cross, dot, normalize, rotate, scale } from '../math';
import type { SimVisual } from '../types';
import { analyse, propagate, resolveDrivers, rotationOutputs, type KinematicSolution } from './kinematics';
import { context, ease, num, pick, reach, rotatedPoses, str, translatedPoses, UP, type SimContext } from './helpers';
import type { SimParams } from './scenarios';
import type { FrameState, ScenarioModel } from './shell';

/** Visual lift height cap in U (lesson heights are in cm and only feed the outputs). */
const VIS_LIFT = 3;

interface Wheel {
  readonly id: InstanceId;
  readonly centre: Vec3;
  readonly axis: Vec3;
  readonly radius: number;
}

function pulleyWheel(ctx: SimContext, id: InstanceId): Wheel {
  const inst = ctx.state.instances[id]!;
  const def = ctx.idx.part(inst.partId)!;
  const hub = def.ports.find((p) => p.gender === 'female')!;
  // Hub axis in world space; the part origin is the wheel centre.
  return { id, centre: inst.pose.position, axis: normalize(rotate(inst.pose.rotation, hub.axis)), radius: def.mechanics?.pulley?.radius ?? 1 };
}

/** Horizontal direction in the wheel plane, towards +X (else −Z): where the hanging side is drawn. */
function side(axis: Vec3): Vec3 {
  let s = normalize(cross(UP, axis));
  if (!Number.isFinite(s[0])) s = [1, 0, 0];
  if (dot(s, [1, 0, 0]) < -1e-9 || (Math.abs(s[0]) < 1e-9 && s[2] > 0)) s = scale(s, -1);
  return s;
}

/** Points along the top (over = +1) or bottom (−1) half of a wheel rim, from −side to +side. */
function arc(w: Wheel, over: 1 | -1, n = 8): Vec3[] {
  const s = side(w.axis);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = Math.PI - (i / n) * Math.PI; // π → 0
    return add(w.centre, add(scale(s, w.radius * Math.cos(a)), scale(UP, over * w.radius * Math.sin(a))));
  });
}

const mainCluster = (ctx: SimContext): Set<InstanceId> => {
  const { state, idx } = ctx;
  const base = state.order.find((id) => idx.part(state.instances[id]!.partId)?.category === 'base');
  if (base) return new Set(reach(state, base));
  let best: InstanceId[] = [];
  for (const id of state.order) {
    const r = reach(state, id);
    if (r.length > best.length) best = r;
  }
  return new Set(best);
};

const massOf = (ctx: SimContext, id: InstanceId) => ctx.idx.part(ctx.state.instances[id]!.partId)?.mechanics?.massHint ?? 0;

/**
 * pulley-lift: `mode` 'direct' | 'fixed' | 'movable' (default: movable if a pulley hangs outside the
 * main structure, else fixed if a pulley exists, else direct). Ideal machine (no friction):
 *   direct  F = W,           rope = h,   pull up
 *   fixed   F = W,           rope = h,   pull down (direction changes)
 *   movable F = (W + w) / 2, rope = 2h,  pull up (down when the rope also runs over a fixed pulley)
 * Params: `load` W (default 1), `pulleyWeight` w (default 0), `lift` h (default 10), `loadPart`.
 * Outputs (scalars): force, forceRatio (F/W), ropeRatio, ropePulled, lift, load, mode, pullDirection.
 */
export function pulleyModel(params: SimParams): ScenarioModel {
  let ctx: SimContext | null = null;
  let mode: 'direct' | 'fixed' | 'movable' = 'direct';
  let fixed: Wheel | null = null;
  let movable: Wheel | null = null;
  let lifted: InstanceId[] = [];
  /** Rest offset that hangs a loose block / load under the fixed pulley (it is not connected to anything). */
  let hang: Vec3 = [0, 0, 0];
  const W = num(params['load'], 1);
  const w = num(params['pulleyWeight'], 0);
  const h = num(params['lift'], 10);

  const force = () => (mode === 'movable' ? (W + w) / 2 : W);
  const ropeRatio = () => (mode === 'movable' ? 2 : 1);
  const pullDirection = () => (mode === 'fixed' || (mode === 'movable' && fixed) ? 'down' : 'up');

  const draw = (f: FrameState, p: number) => {
    const s = ctx!.state;
    const y = p * VIS_LIFT;
    const lift: Vec3 = add(hang, [0, y, 0]);
    f.overrides = lifted.length ? translatedPoses(s, lifted, lift) : {};
    const visuals: SimVisual[] = [];
    if (mode === 'fixed' && fixed) {
      const sd = side(fixed.axis);
      const left = add(fixed.centre, scale(sd, -fixed.radius));
      const right = add(fixed.centre, scale(sd, fixed.radius));
      const drop = fixed.centre[1] - 1;
      const loadTop: Vec3 = lifted.length
        ? add(s.instances[lifted[0]!]!.pose.position, add(lift, [0, 0.8, 0]))
        : [left[0], Math.min(drop, left[1] - 3) + y, left[2]];
      if (!lifted.length) visuals.push({ kind: 'load', id: 'load', position: add(loadTop, [0, -0.5, 0]), size: 1, mass: W });
      const hand: Vec3 = [right[0], loadTop[1] - 2 * y, right[2]];
      visuals.push({ kind: 'rope', id: 'rope', points: [loadTop, ...arc(fixed, 1), hand] });
      f.overrides = { ...f.overrides, ...rotatedPoses(s, [fixed.id], fixed.axis, fixed.centre, -y / fixed.radius) };
    } else if (mode === 'movable' && movable) {
      const m: Wheel = { ...movable, centre: add(movable.centre, lift) };
      const sd = side(m.axis);
      const under = arc(m, -1); // −side → +side along the bottom of the movable pulley
      // Anchor strand: straight up from the movable's −side rim to the structure (fixed-pulley height).
      // Rising strand: +side rim → the fixed pulley's −side rim, over its top, down the +side to the hand.
      const mLeft = add(m.centre, scale(sd, -m.radius));
      const anchor: Vec3 = fixed ? [mLeft[0], fixed.centre[1], mLeft[2]] : add(movable.centre, [-m.radius, 6, 0]);
      const top = fixed ? [...arc(fixed, 1)] : [];
      const handStart = fixed ? add(fixed.centre, scale(sd, fixed.radius)) : add(movable.centre, [m.radius, 6, 0]);
      const hand: Vec3 = fixed ? add(handStart, [0, -2 - 2 * y, 0]) : add(handStart, [0, 2 * y, 0]);
      visuals.push({ kind: 'rope', id: 'rope', points: [anchor, ...under, ...top, hand] });
      f.overrides = { ...f.overrides, ...rotatedPoses(s, [movable.id], movable.axis, movable.centre, y / movable.radius) };
      if (f.overrides[movable.id]) f.overrides[movable.id] = { ...f.overrides[movable.id]!, position: add(f.overrides[movable.id]!.position, lift) };
    } else {
      const base = lifted.length ? s.instances[lifted[0]!]!.pose.position : ([0, 1, 0] as Vec3);
      if (!lifted.length) visuals.push({ kind: 'load', id: 'load', position: add(base, [0, y, 0]), size: 1, mass: W });
      visuals.push({ kind: 'rope', id: 'rope', points: [add(base, [0, y + 0.6, 0]), add(base, [0, y + 4, 0])] });
    }
    f.visuals = visuals;
  };

  return {
    build(state, catalog) {
      ctx = context(state, catalog);
      const main = mainCluster(ctx);
      const pulleys = pick(state, ctx.idx, {}, '', 'pulley').map((id) => pulleyWheel(ctx!, id));
      fixed = pulleys.find((p) => main.has(p.id)) ?? null;
      movable = pulleys.find((p) => !main.has(p.id)) ?? null;
      const m = str(params['mode']);
      mode = m === 'direct' || m === 'fixed' || m === 'movable' ? m : movable ? 'movable' : fixed ? 'fixed' : 'direct';
      const named = str(params['loadPart']);
      if (named && state.instances[named]) lifted = reach(state, named);
      else if (mode === 'movable' && movable) lifted = reach(state, movable.id);
      else lifted = state.order.filter((id) => !main.has(id) && massOf(ctx!, id) > 0).flatMap((id) => reach(state, id));
      lifted = [...new Set(lifted)].filter((id) => !main.has(id));
      // Hang the loose block below the fixed pulley at rest: the movable pulley centred `hangDrop`
      // (default 4 U) under it, or a loose load under the pulley's left rope side.
      hang = [0, 0, 0];
      const drop = num(params['hangDrop'], 4);
      if (fixed && lifted.length) {
        const sd = side(fixed.axis);
        const ref = mode === 'movable' && movable ? movable.centre : state.instances[lifted[0]!]!.pose.position;
        // Movable: centred r_f + r_m to the −side, so its rising (+side) strand meets the fixed
        // pulley's −side rim straight up and the rope never crosses (QA S3 #3).
        const target =
          mode === 'movable' && movable
            ? add(add(fixed.centre, scale(sd, -(fixed.radius + movable.radius))), [0, -drop, 0])
            : add(add(fixed.centre, scale(sd, -fixed.radius)), [0, -drop, 0]);
        hang = [target[0] - ref[0], target[1] - ref[1], target[2] - ref[2]];
      }
      if (mode === 'movable' && !movable) return { ok: false, warning: { kind: 'disconnectedOutput', instance: str(params['loadPart']) ?? 'pulley' } };
      return { ok: true };
    },
    advance(_dt, f) {
      if (!ctx) return;
      const p = ease(f.time, 2.5);
      draw(f, p);
      if (f.time >= 2.5) return 'paused';
    },
    reset(f) {
      f.time = 0;
      f.overrides = {};
      f.rootOffset = [0, 0, 0];
      f.visuals = [];
      if (ctx) draw(f, 0);
    },
    setInput() {},
    outputs: () => ({
      perGroup: {},
      perInstance: {},
      scalars: {
        mode,
        load: W,
        force: force(),
        forceRatio: force() / W,
        ropeRatio: ropeRatio(),
        ropePulled: ropeRatio() * h,
        lift: h,
        pullDirection: pullDirection(),
      },
    }),
    groupCount: () => 0,
    groupIndexOf: () => ({}),
  };
}

/**
 * winch (crank + drum): ideal wheel and axle. Handle force F = W · r / R; turns to lift h =
 * h / (2πr), independent of the arm; hand path per turn 2πR (work conserved).
 * Params: `drumRadius` (default: the drum part), `armLength` (default: the crank part in the build),
 * `load` W (1), `lift` h (20), `rpm` (30). Outputs (scalars): force, forceRatio, turnsToLift,
 * liftPerTurn, handPathPerTurn, handPath, drumRadius, armLength, load, lift; plus perGroup turns.
 */
export function winchModel(params: SimParams): ScenarioModel {
  let ctx: SimContext | null = null;
  let sol: KinematicSolution | null = null;
  let r = 0.5;
  let R = 2;
  let drum: InstanceId | null = null;
  const W = num(params['load'], 1);
  const h = num(params['lift'], 20);
  const rpm = num(params['rpm'], 30);

  const turns = () => h / (2 * Math.PI * r);
  /** Drum angle at which the load reaches `lift` (the crank pauses there; capped at 20 turns). */
  const target = () => 2 * Math.PI * Math.min(turns(), 20);

  const draw = (f: FrameState) => {
    if (!ctx || !drum || !sol) return;
    const g = sol.indexOf[drum];
    const angle = g === undefined ? 0 : Math.abs(f.angle[g] ?? 0);
    const wheel = pulleyWheel(ctx, drum);
    const sd = side(wheel.axis);
    const tangent = add(wheel.centre, scale(sd, r));
    // Visual rise is scaled so the cup reaches VIS_LIFT exactly when the drum has turned `turnsToLift`.
    const rise = VIS_LIFT * Math.min(1, angle / target());
    const loadTop: Vec3 = add(tangent, [0, -4 + rise, 0]);
    f.visuals = [
      { kind: 'rope', id: 'rope', points: [tangent, loadTop] },
      { kind: 'load', id: 'load', position: add(loadTop, [0, -0.5, 0]), size: 1, mass: W },
    ];
  };

  return {
    build(s, catalog, inputs) {
      ctx = context(s, catalog);
      const drums = pick(s, ctx.idx, params, 'drum', 'drum');
      drum = drums[0] ?? null;
      const cranks = pick(s, ctx.idx, params, 'crank', 'crank');
      r = num(params['drumRadius'], drum ? (ctx.idx.part(s.instances[drum]!.partId)?.mechanics?.pulley?.radius ?? 0.5) : 0.5);
      R = num(params['armLength'], cranks[0] ? (ctx.idx.part(s.instances[cranks[0]]!.partId)?.mechanics?.crank?.armLength ?? 2) : 2);
      const a = analyse(s, catalog);
      const { drivers, specs } = resolveDrivers(a, s, inputs, rpm);
      sol = propagate(a, drivers);
      if (!drum) return { ok: false, warning: { kind: 'noDriver' }, inputs: specs };
      return drivers.length ? { ok: true, inputs: specs } : { ok: false, warning: { kind: 'noDriver' }, inputs: specs };
    },
    advance(dt, f) {
      if (!sol) return;
      for (let i = 0; i < f.angle.length; i++) f.angle[i] = f.angle[i]! + sol.omega[i]! * dt;
      draw(f);
      const g = drum ? sol.indexOf[drum] : undefined;
      if (g !== undefined && Math.abs(f.angle[g]!) >= target() - 1e-9) {
        // Land exactly on the target turn count (record tables read whole turns).
        const k = target() / Math.abs(f.angle[g]!);
        for (let i = 0; i < f.angle.length; i++) f.angle[i] = f.angle[i]! * k;
        draw(f);
        return 'paused';
      }
    },
    reset(f) {
      f.angle.fill(0);
      f.time = 0;
      f.overrides = {};
      f.rootOffset = [0, 0, 0];
      f.visuals = [];
      draw(f);
    },
    setInput() {},
    outputs(f) {
      const base = sol ? rotationOutputs(sol, f) : { perGroup: {}, perInstance: {} };
      return {
        ...base,
        scalars: {
          load: W,
          lift: h,
          drumRadius: r,
          armLength: R,
          force: (W * r) / R,
          forceRatio: r / R,
          turnsToLift: turns(),
          liftPerTurn: 2 * Math.PI * r,
          handPathPerTurn: 2 * Math.PI * R,
          handPath: turns() * 2 * Math.PI * R,
        },
      };
    },
    groupCount: () => sol?.groups.length ?? 0,
    groupIndexOf: () => ({ ...(sol?.indexOf ?? {}) }),
  };
}
