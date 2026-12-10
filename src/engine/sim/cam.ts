import type { InstanceId, Vec3 } from '@/contracts';
import { add, cross, dot, length, normalize, quatFromAxisAngle, rotate, scale, sub } from '../math';
import { assemblyBounds } from '../bounds';
import { worldPort } from '../assembly/topology';
import { analyse, propagate, resolveDrivers, rotationOutputs, type KinematicSolution } from './kinematics';
import { axleConnections, context, num, pick, projectOnAxis, str, translatedPoses, UP, type SimContext } from './helpers';
import type { SimParams } from './scenarios';
import type { FrameState, ScenarioModel } from './shell';

interface Cam {
  readonly cam: InstanceId;
  readonly group: number;
  readonly axis: Vec3;
  readonly onAxis: Vec3;
  /** Disc centre relative to the axle line at rest. */
  readonly arm: Vec3;
  readonly offset: number;
  readonly follower: InstanceId | null;
  readonly up: Vec3;
  /** Disc radius (cam top = centre height + radius). */
  readonly radius: number;
  /** Follower foot point (its lowest shaft end along `up`) at the rest pose, if it is an axle/pin. */
  readonly foot: Vec3 | null;
  /** Lift of the whole model so the disc's lowest point over a turn never goes below the rest bounds (floor). */
  readonly lift: number;
}

/** Flat follower foot plate thickness (U). A plate wide enough to span ±e keeps travel = 2e exact. */
export const FOOT_PLATE = 0.2;

/** Lowest end (along `up`) of a follower shaft at its rest pose. */
function footOf(ctx: SimContext, id: InstanceId, up: Vec3): Vec3 | null {
  const def = ctx.idx.part(ctx.state.instances[id]!.partId);
  const shaft = def?.ports.find((p) => p.gender === 'male');
  if (!shaft) return null;
  const wp = worldPort(ctx.state, ctx.idx, { instance: id, port: shaft.id })!;
  const end = add(wp.position, scale(wp.axis, shaft.depth));
  return dot(end, up) < dot(wp.position, up) ? end : wp.position;
}

/** The axle standing in a follower-guide slot (or `params.follower`). */
function findFollower(ctx: SimContext, params: SimParams): { id: InstanceId; up: Vec3 } | null {
  const { state, idx } = ctx;
  const named = str(params['follower']);
  const conn = Object.values(state.connections).find((c) => {
    const guide = idx.part(state.instances[c.female.instance]!.partId);
    return guide?.tags?.includes('follower-guide') && c.female.port === 'slot' && (!named || c.male.instance === named);
  });
  if (conn) {
    const axis = worldPort(state, idx, conn.female)!.axis;
    return { id: conn.male.instance, up: dot(axis, UP) >= 0 ? normalize(axis) : normalize(scale(axis, -1)) };
  }
  return named && state.instances[named] ? { id: named, up: UP } : null;
}

/**
 * cam-follower: an eccentric round cam (cam-disc on hub-k) turned by a crank drives a flat follower
 * (an axle in a follower-guide slot) up and down — no prismatic joint: the follower is moved with
 * SimFrame.overrides. Height of the follower above its lowest point = e·(1 + sin θ) where θ is the
 * disc centre's angle in the follower direction; from the lowest point that is e·(1 − cos φ).
 * Travel = 2e. Params: `cam`, `follower`, `rpm` (30). Outputs (scalars): offset, travel,
 * displacement (current, above lowest), motion 'up-down' | 'still'; plus perGroup turns.
 */
export function camModel(params: SimParams): ScenarioModel {
  let sol: KinematicSolution | null = null;
  let cam: Cam | null = null;
  let ctx: SimContext | null = null;
  const rpm = num(params['rpm'], 30);

  const height = (phi: number) => (cam ? dot(rotate(quatFromAxisAngle(cam.axis, phi), cam.arm), cam.up) : 0);
  const angleOf = (f: FrameState) => (cam ? (f.angle[cam.group] ?? 0) : 0);
  /**
   * Flat-faced follower (QA S3 #2): a foot plate (FOOT_PLATE thick, 2e + 1 wide) sits on the top of
   * the disc (centre height + radius — exact for a flat face wide enough to reach the contact point,
   * which wanders ±e sideways), and the rod stands on the plate, whatever its authored rest height:
   * a swapped cam (hub-0 / hub-2 trial) never floats or overlaps. The whole model is lifted by
   * `cam.lift` so the turning disc never dips below the floor. Without a measurable foot the rod
   * just moves by the change in disc height.
   */
  const place = (f: FrameState) => {
    if (!cam || !ctx) return;
    f.rootOffset = scale(UP, cam.lift);
    if (!cam.follower) return;
    const top = dot(cam.onAxis, cam.up) + height(angleOf(f)) + cam.radius;
    if (!cam.foot) {
      f.overrides = translatedPoses(ctx.state, [cam.follower], scale(cam.up, height(angleOf(f)) - height(0)));
      return;
    }
    const dy = top + FOOT_PLATE - dot(cam.foot, cam.up);
    f.overrides = translatedPoses(ctx.state, [cam.follower], scale(cam.up, dy));
    const side = cross(cam.axis, cam.up);
    const width = 2 * cam.offset + 1;
    const centre = add(cam.foot, scale(cam.up, dy - FOOT_PLATE / 2));
    const size: Vec3 = [0, 1, 2].map(
      (i) => Math.abs(side[i]!) * width + Math.abs(cam!.axis[i]!) * 1 + Math.abs(cam!.up[i]!) * FOOT_PLATE,
    ) as unknown as Vec3;
    f.visuals = [{ kind: 'plate', id: 'follower-foot', position: centre, size }];
  };

  return {
    build(s, catalog, inputs) {
      ctx = context(s, catalog);
      const a = analyse(s, catalog);
      const { drivers, specs } = resolveDrivers(a, s, inputs, rpm);
      sol = propagate(a, drivers);
      const camId = pick(s, ctx.idx, params, 'cam', 'cam')[0];
      const axle = camId ? axleConnections(ctx, camId)[0] : undefined;
      const group = camId ? sol.indexOf[camId] : undefined;
      if (!camId || !axle || group === undefined) return { ok: false, warning: { kind: 'noDriver' }, inputs: specs };
      const shaft = worldPort(s, ctx.idx, axle.male)!;
      const axis = normalize(sol.groups[group]!.axisWorld);
      const centre = s.instances[camId]!.pose.position;
      const onAxis = projectOnAxis(shaft.position, axis, centre);
      const arm = sub(centre, onAxis);
      const f = findFollower(ctx, params);
      const up = f?.up ?? UP;
      const radius = (ctx.idx.part(s.instances[camId]!.partId)?.size[0] ?? 0) / 2;
      // Lowest disc point over a turn (axle ⟂ up) vs the rest bounds the workspace sits on the floor.
      const restMin = assemblyBounds(s, catalog)?.min[1] ?? 0;
      const lowest = dot(onAxis, UP) - length(arm) - radius;
      const lift = Math.max(0, restMin - lowest);
      cam = { cam: camId, group, axis, onAxis, arm, offset: length(arm), follower: f?.id ?? null, up, radius, foot: f ? footOf(ctx, f.id, up) : null, lift };
      if (!drivers.length) return { ok: false, warning: { kind: 'noDriver' }, inputs: specs };
      if (!f) return { ok: false, warning: { kind: 'disconnectedOutput', instance: str(params['follower']) ?? 'follower' }, inputs: specs };
      return { ok: true, inputs: specs };
    },
    advance(dt, f) {
      if (!sol || !cam || !ctx) return;
      for (let i = 0; i < f.angle.length; i++) f.angle[i] = f.angle[i]! + sol.omega[i]! * dt;
      place(f);
    },
    reset(f) {
      f.angle.fill(0);
      f.time = 0;
      f.overrides = {};
      f.rootOffset = [0, 0, 0];
      f.visuals = [];
      place(f);
    },
    setInput() {},
    outputs(f) {
      const base = sol ? rotationOutputs(sol, f) : { perGroup: {}, perInstance: {} };
      if (!cam) return base;
      const e = cam.offset < 1e-6 ? 0 : cam.offset;
      return {
        ...base,
        scalars: {
          offset: e,
          travel: 2 * e,
          displacement: Math.max(0, height(angleOf(f)) + e),
          motion: e === 0 ? 'still' : 'up-down',
        },
      };
    },
    groupCount: () => sol?.groups.length ?? 0,
    groupIndexOf: () => ({ ...(sol?.indexOf ?? {}) }),
  };
}

