import type { InstanceId, Vec3 } from '@/contracts';
import { cross, dot, normalize, scale, sub } from '../math';
import { worldPort } from '../assembly/topology';
import { axleConnections, context, ease, num, reach, rotatedPoses, str, UP, type SimContext } from './helpers';
import type { SimParams } from './scenarios';
import type { ScenarioModel } from './shell';

interface Lever {
  readonly bar: InstanceId;
  readonly pivot: Vec3;
  readonly axis: Vec3;
  readonly moving: InstanceId[];
  readonly leftMoment: number;
  readonly rightMoment: number;
  readonly leftMass: number;
  readonly rightMass: number;
  /** Rotation sign that lowers the right end. */
  readonly rightDownSign: number;
}

const EPS = 1e-9;

/**
 * `loads` param: extra masses on bar holes, e.g. "hole-2:1,hole-8:2" (used when a trial changes the
 * number of weights without changing the build).
 */
function parseLoads(v: unknown): { port: string; mass: number }[] {
  const s = str(v);
  if (!s) return [];
  return s.split(',').flatMap((part) => {
    const [port, m] = part.split(':').map((x) => x.trim());
    const mass = Number(m ?? '1');
    return port && Number.isFinite(mass) ? [{ port, mass }] : [];
  });
}

function findLever(ctx: SimContext, params: SimParams): Lever | null {
  const { state, idx } = ctx;
  const massOf = (id: InstanceId) => idx.part(state.instances[id]!.partId)?.mechanics?.massHint ?? 0;
  const weightsOn = (bar: InstanceId) =>
    Object.values(state.connections).filter((c) => c.female.instance === bar && massOf(c.male.instance) > 0);
  const named = str(params['beam']);
  const candidates = (named ? [named] : state.order).filter(
    (id) => state.instances[id] && idx.part(state.instances[id].partId)?.category === 'beam' && axleConnections(ctx, id).length > 0,
  );
  if (!candidates.length) return null;
  const holes = (id: InstanceId) => idx.part(state.instances[id]!.partId)!.ports.length;
  const centreness = (id: InstanceId) => {
    const c = axleConnections(ctx, id)[0]!;
    const n = Number(c.female.port.replace(/\D+/g, ''));
    return Math.abs(n - (holes(id) + 1) / 2);
  };
  // Prefer the beam carrying weights, then the one pivoted nearest its centre (towers pivot at an end).
  const bar = [...candidates].sort((a, b) => weightsOn(b).length - weightsOn(a).length || centreness(a) - centreness(b))[0]!;
  const pivotConns = axleConnections(ctx, bar);
  const pivotPort = worldPort(state, idx, pivotConns[0]!.female)!;
  const axis = normalize(pivotPort.axis);
  const pivot = pivotPort.position;
  // "Right" = horizontal direction across the axis, oriented towards +X (else −Z) — the front view.
  let right = normalize(cross(UP, axis));
  if (dot(right, [1, 0, 0]) < -EPS || (Math.abs(dot(right, [1, 0, 0])) <= EPS && dot(right, [0, 0, -1]) < 0)) right = scale(right, -1);

  let leftMoment = 0;
  let rightMoment = 0;
  let leftMass = 0;
  let rightMass = 0;
  const addMass = (at: Vec3, m: number) => {
    const x = dot(sub(at, pivot), right);
    if (x > EPS) {
      rightMoment += m * x;
      rightMass += m;
    } else if (x < -EPS) {
      leftMoment += m * -x;
      leftMass += m;
    }
  };
  // A weight in a bar hole carries any weights stacked behind it (weight-1 `stack` hole).
  for (const c of weightsOn(bar)) {
    const stack = reach(state, c.male.instance, new Set([c.id]));
    addMass(worldPort(state, idx, c.female)!.position, stack.reduce((s, id) => s + massOf(id), 0));
  }
  for (const l of parseLoads(params['loads'])) {
    const wp = worldPort(state, idx, { instance: bar, port: l.port });
    if (wp) addMass(wp.position, l.mass);
  }
  const moving = reach(state, bar, new Set(pivotConns.map((c) => c.id)));
  // Rotating by +a about `axis` moves the right end by a·(axis × right); lower it ⇒ sign of −(…)·up.
  const rightDownSign = dot(cross(axis, right), UP) > 0 ? -1 : 1;
  // Hole positions are float poses: round moments so equal moments compare exactly (1 × 4 = 2 × 2).
  const r9 = (x: number) => Math.round(x * 1e9) / 1e9;
  return { bar, pivot, axis, moving, leftMoment: r9(leftMoment), rightMoment: r9(rightMoment), leftMass, rightMass, rightDownSign };
}

/**
 * lever-balance (seesaw): a beam pivoted on an axle, weight-1 parts (massHint) in its holes and/or
 * `loads` param masses. Net moment = Σ mass × horizontal distance from the pivot (no "torque" in
 * student text). Tilts the bar (and everything riding on it) towards the heavier moment.
 * Params: `beam` (instance id), `loads` ("hole-2:1,hole-8:2"), `maxTilt` (deg, default 12).
 * Outputs (scalars): tilt 'level' | 'left-down' | 'right-down', leftMoment, rightMoment, netMoment
 * (right − left), leftMass, rightMass.
 */
export function leverModel(params: SimParams): ScenarioModel {
  let lever: Lever | null = null;
  let state: SimContext['state'] | null = null;
  const maxTilt = (num(params['maxTilt'], 12) * Math.PI) / 180;
  const settle = 1.2;

  const net = () => (lever ? lever.rightMoment - lever.leftMoment : 0);
  const tilt = () => (Math.abs(net()) < 1e-6 ? 'level' : net() > 0 ? 'right-down' : 'left-down');

  return {
    build(s, catalog) {
      state = s;
      lever = findLever(context(s, catalog), params);
      return lever ? { ok: true } : { ok: false, warning: { kind: 'noDriver' } };
    },
    advance(_dt, f) {
      if (!lever || !state) return;
      const dir = tilt() === 'level' ? 0 : tilt() === 'right-down' ? 1 : -1;
      const angle = dir * lever.rightDownSign * maxTilt * ease(f.time, settle);
      f.overrides = dir === 0 ? {} : rotatedPoses(state, lever.moving, lever.axis, lever.pivot, angle);
      if (f.time >= settle) return 'paused';
    },
    reset(f) {
      f.time = 0;
      f.overrides = {};
      f.visuals = [];
      f.rootOffset = [0, 0, 0];
    },
    setInput() {},
    outputs: () =>
      lever
        ? {
            perGroup: {},
            perInstance: {},
            scalars: {
              tilt: tilt(),
              leftMoment: lever.leftMoment,
              rightMoment: lever.rightMoment,
              netMoment: net(),
              leftMass: lever.leftMass,
              rightMass: lever.rightMass,
            },
          }
        : { perGroup: {}, perInstance: {} },
    groupCount: () => 0,
    groupIndexOf: () => ({}),
  };
}
