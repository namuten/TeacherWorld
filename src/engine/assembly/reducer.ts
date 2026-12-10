import { SavedAssembly } from '@/contracts';
import type {
  AssemblyConnection,
  CommandError,
  EngineCommand,
  InstanceId,
  PartInstance,
  Pose,
  PortRef,
  Quat,
  SnapResult,
  Vec3,
} from '@/contracts';
import type { CatalogIndex } from '../catalog-index';
import {
  EPS_POS,
  add,
  clean,
  dot,
  length,
  negate,
  parallel,
  quatFromAxisAngle,
  quatFromUnitVectors,
  quatConj,
  quatMul,
  quatNormalize,
  scale,
  signedAngle,
  sub,
  transformPose,
  cleanVec,
} from '../math';
import type { AssemblyState } from '../types';
import { cluster, connectionsOf, connectionsOnPort, femaleEntries, worldPort, type FemaleEntry } from './topology';

export interface ReducerContext {
  readonly idx: CatalogIndex;
  readonly newId: (prefix: 'p' | 'c', state: AssemblyState) => string;
}

export type ReduceResult =
  | { readonly ok: true; readonly state: AssemblyState; readonly created: readonly InstanceId[] }
  | { readonly ok: false; readonly reason: CommandError; readonly detail?: string };

const fail = (reason: CommandError, detail?: string): ReduceResult => ({ ok: false, reason, ...(detail ? { detail } : {}) });
const ok = (state: AssemblyState, created: readonly InstanceId[] = []): ReduceResult => ({ ok: true, state, created });

export const EMPTY_ASSEMBLY: AssemblyState = { instances: {}, connections: {}, order: [] };

// ── helpers ──────────────────────────────────────────────────────────────────

function withInstances(state: AssemblyState, updates: readonly PartInstance[]): AssemblyState {
  if (updates.length === 0) return state;
  const instances = { ...state.instances };
  for (const u of updates) instances[u.id] = u;
  return { ...state, instances };
}

function canonicalPose(pose: Pose): Pose {
  return { position: cleanVec(pose.position), rotation: quatNormalize(pose.rotation) };
}

function anyLocked(state: AssemblyState, ids: readonly InstanceId[]): boolean {
  return ids.some((id) => state.instances[id]?.locked);
}

/** Moves every instance in `ids` by the rigid transform (rotate q about pivot, pivot → target). */
function moveRigid(state: AssemblyState, ids: readonly InstanceId[], q: Quat, pivot: Vec3, target: Vec3): AssemblyState {
  return withInstances(
    state,
    ids.map((id) => {
      const inst = state.instances[id]!;
      return { ...inst, pose: transformPose(inst.pose, q, pivot, target) };
    }),
  );
}

function femaleDepth(state: AssemblyState, idx: CatalogIndex, ref: PortRef): number {
  const inst = state.instances[ref.instance];
  return (inst && idx.port(inst.partId, ref.port)?.depth) ?? 0;
}

/** Axial intervals [start, end] already used on a male port. */
function occupied(state: AssemblyState, idx: CatalogIndex, male: PortRef): [number, number][] {
  return connectionsOnPort(state, male)
    .filter((c) => c.male.instance === male.instance && c.male.port === male.port)
    .map((c) => [c.axialOffset, c.axialOffset + femaleDepth(state, idx, c.female)]);
}

function isFree(intervals: readonly [number, number][], start: number, end: number): boolean {
  return intervals.every(([a, b]) => end <= a + EPS_POS || start >= b - EPS_POS);
}

function candidateOffsets(maxOffset: number, step: number): number[] {
  const out: number[] = [];
  for (let o = 0; o <= maxOffset + EPS_POS; o += step) out.push(clean(o));
  return out;
}

interface PortPair {
  readonly male: PortRef;
  readonly female: PortRef;
  readonly maxOffset: number;
  readonly step: number;
  readonly joint: 'rigid' | 'revolute';
  readonly fDepth: number;
}

function checkPair(state: AssemblyState, idx: CatalogIndex, male: PortRef, female: PortRef): PortPair | ReduceResult {
  const mi = state.instances[male.instance];
  const fi = state.instances[female.instance];
  if (!mi || !fi) return fail('unknown-instance');
  if (mi.id === fi.id) return fail('invalid-pose', 'cannot connect a part to itself');
  const mp = idx.port(mi.partId, male.port);
  const fp = idx.port(fi.partId, female.port);
  if (!mp || !fp) return fail('unknown-port');
  if (mp.gender !== 'male' || fp.gender !== 'female') return fail('incompatible-ports', 'male/female mismatch');
  const compat = idx.compat(mp.type, fp.type);
  if (!compat) return fail('incompatible-ports', `${mp.type} → ${fp.type}`);
  const onMale = connectionsOnPort(state, male).filter((c) => c.male.instance === male.instance);
  if (onMale.some((c) => c.female.instance === female.instance && c.female.port === female.port)) {
    return fail('port-occupied', 'already connected');
  }
  if (onMale.length >= (mp.capacity ?? 1)) return fail('port-occupied', `${male.instance}.${male.port}`);
  if (connectionsOnPort(state, female).length >= (fp.capacity ?? 1)) return fail('port-occupied', `${female.instance}.${female.port}`);
  return { male, female, maxOffset: mp.depth - fp.depth, step: compat.axialSteps ?? 1, joint: compat.joint, fDepth: fp.depth };
}

function makeConnection(ctx: ReducerContext, state: AssemblyState, pair: PortPair, offset: number): AssemblyState {
  const conn: AssemblyConnection = {
    id: ctx.newId('c', state),
    male: pair.male,
    female: pair.female,
    axialOffset: clean(offset),
    joint: pair.joint,
  };
  return { ...state, connections: { ...state.connections, [conn.id]: conn } };
}

function pickOffset(state: AssemblyState, ctx: ReducerContext, pair: PortPair, requested?: number, near?: number): number | undefined {
  const used = occupied(state, ctx.idx, pair.male);
  const offsets = requested !== undefined ? [requested] : candidateOffsets(pair.maxOffset, pair.step);
  if (near !== undefined) offsets.sort((a, b) => Math.abs(a - near) - Math.abs(b - near));
  return offsets.find((o) => o >= -EPS_POS && o <= pair.maxOffset + EPS_POS && isFree(used, o, o + pair.fDepth));
}

// ── connect ──────────────────────────────────────────────────────────────────

/** Closing connection inside one cluster: ports must already be geometrically aligned. */
function closeLoop(state: AssemblyState, ctx: ReducerContext, pair: PortPair, requested?: number): ReduceResult | undefined {
  const mw = worldPort(state, ctx.idx, pair.male)!;
  const fw = worldPort(state, ctx.idx, pair.female)!;
  const used = occupied(state, ctx.idx, pair.male);
  for (const e of femaleEntries(fw)) {
    if (!parallel(e.direction, mw.axis)) continue;
    const d = sub(e.position, mw.position);
    const s = dot(d, mw.axis);
    if (length(sub(d, scale(mw.axis, s))) > EPS_POS * 10) continue;
    if (s < -EPS_POS || s > pair.maxOffset + EPS_POS) continue;
    if (requested !== undefined && Math.abs(requested - s) > EPS_POS) continue;
    if (!isFree(used, s, s + pair.fDepth)) continue;
    return ok(makeConnection(ctx, state, pair, s));
  }
  return undefined;
}

/**
 * Swing-to-fit: a leaf part hanging on a single revolute joint may rotate about that joint so a
 * closing connection lines up (e.g. a diagonal brace on a pin).
 */
function swing(state: AssemblyState, ctx: ReducerContext, pair: PortPair): AssemblyState | undefined {
  const mw = worldPort(state, ctx.idx, pair.male)!;
  const fw = worldPort(state, ctx.idx, pair.female)!;
  for (const leaf of [pair.female.instance, pair.male.instance]) {
    const conns = connectionsOf(state, leaf);
    const hinge = conns[0];
    if (conns.length !== 1 || !hinge || hinge.joint !== 'revolute' || state.instances[leaf]?.locked) continue;
    const pivot = worldPort(state, ctx.idx, hinge.male)!;
    const k = pivot.axis;
    if (Math.abs(dot(k, mw.axis)) < 1 - 1e-3) continue;
    const moving: Vec3[] = leaf === pair.female.instance ? femaleEntries(fw).map((e: FemaleEntry) => e.position) : [mw.position];
    for (const m of moving) {
      const target =
        leaf === pair.female.instance
          ? add(mw.position, scale(mw.axis, dot(sub(m, mw.position), mw.axis)))
          : sub(fw.position, scale(k, dot(sub(fw.position, m), k)));
      const rm = sub(m, pivot.position);
      const rt = sub(target, pivot.position);
      const perp = (v: Vec3) => length(sub(v, scale(k, dot(v, k))));
      if (Math.abs(perp(rm) - perp(rt)) > EPS_POS * 10) continue;
      const theta = signedAngle(rm, rt, k);
      return moveRigid(state, [leaf], quatFromAxisAngle(k, theta), pivot.position, pivot.position);
    }
  }
  return undefined;
}

export interface ConnectOptions {
  /** Axial offset on the male port; default = lowest free position. */
  readonly offset?: number;
  /** Quarter turns of the moved side about the connection axis (CCW seen from the hole entry). */
  readonly orient?: number;
  /** Which side moves; default = the smaller cluster (male on ties), avoiding locked parts. */
  readonly forceMove?: 'male' | 'female';
  /** Closing connections may swing a leaf part on its revolute joint (default true). */
  readonly allowSwing?: boolean;
  /** Snap: prefer the free axial offset nearest to where the parts currently are. */
  readonly nearest?: boolean;
}

export function connect(
  state: AssemblyState,
  ctx: ReducerContext,
  male: PortRef,
  female: PortRef,
  opts: ConnectOptions = {},
): ReduceResult {
  const { offset: requested, orient = 0, forceMove, allowSwing = true } = opts;
  const pair = checkPair(state, ctx.idx, male, female);
  if ('ok' in pair) return pair;

  const cm = cluster(state, male.instance);
  if (cm.includes(female.instance)) {
    const closed = closeLoop(state, ctx, pair, requested);
    if (closed) return closed;
    const swung = allowSwing ? swing(state, ctx, pair) : undefined;
    const reclosed = swung && closeLoop(swung, ctx, pair, requested);
    return reclosed ?? fail('invalid-pose', 'ports are not aligned');
  }

  const mw = worldPort(state, ctx.idx, male)!;
  const fw = worldPort(state, ctx.idx, female)!;
  // The entry needing the least rotation wins (through holes accept either face).
  const entry = femaleEntries(fw).reduce((best, e) => (dot(e.direction, mw.axis) > dot(best.direction, mw.axis) + 1e-9 ? e : best));
  const near = opts.nearest ? dot(sub(entry.position, mw.position), mw.axis) : undefined;
  const offset = pickOffset(state, ctx, pair, requested, near);
  if (offset === undefined) return fail('port-occupied', 'no free axial position');

  const cf = cluster(state, female.instance);
  let moveMale = forceMove ? forceMove === 'male' : cm.length <= cf.length;
  if (!forceMove && anyLocked(state, moveMale ? cm : cf)) moveMale = !moveMale;
  const moving = moveMale ? cm : cf;
  if (anyLocked(state, moving)) return fail('locked');

  const from = moveMale ? mw.axis : entry.direction;
  const to = moveMale ? entry.direction : mw.axis;
  const spin = quatFromAxisAngle(negate(to), (orient * Math.PI) / 2);
  const q = quatMul(spin, quatFromUnitVectors(from, to));
  const pivot = moveMale ? add(mw.position, scale(mw.axis, offset)) : entry.position;
  const target = moveMale ? entry.position : add(mw.position, scale(mw.axis, offset));

  const moved = moveRigid(state, moving, q, pivot, target);
  return ok(makeConnection(ctx, moved, pair, offset));
}

// ── other commands ───────────────────────────────────────────────────────────

function addPart(
  state: AssemblyState,
  ctx: ReducerContext,
  cmd: { instanceId?: string; partId: string; pose: Pose; color?: string; role?: string },
): ReduceResult {
  const def = ctx.idx.part(cmd.partId);
  if (!def) return fail('unknown-part', cmd.partId);
  const id = cmd.instanceId ?? ctx.newId('p', state);
  if (state.instances[id]) return fail('invalid-pose', `duplicate instance id ${id}`);
  const inst: PartInstance = {
    id,
    partId: def.id,
    pose: canonicalPose(cmd.pose),
    color: cmd.color ?? def.defaultColor,
    ...(cmd.role ? { role: cmd.role } : {}),
  };
  return ok({ ...state, instances: { ...state.instances, [id]: inst }, order: [...state.order, id] }, [id]);
}

function removeConnections(state: AssemblyState, ids: readonly string[]): AssemblyState {
  if (ids.length === 0) return state;
  const connections = { ...state.connections };
  for (const id of ids) delete connections[id];
  return { ...state, connections };
}

function removePart(state: AssemblyState, id: InstanceId): ReduceResult {
  const inst = state.instances[id];
  if (!inst) return fail('unknown-instance', id);
  if (inst.locked) return fail('locked');
  const next = removeConnections(state, connectionsOf(state, id).map((c) => c.id));
  const instances = { ...next.instances };
  delete instances[id];
  return ok({ ...next, instances, order: next.order.filter((i) => i !== id) });
}

const AXES: Record<'x' | 'y' | 'z', Vec3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

function loadAssembly(ctx: ReducerContext, raw: unknown): ReduceResult {
  const parsed = SavedAssembly.safeParse(raw);
  if (!parsed.success) return fail('load-failed', parsed.error.issues[0]?.message);
  const a = parsed.data;
  if (a.catalogId !== ctx.idx.catalog.catalogId) return fail('load-failed', `catalog ${a.catalogId}`);
  const instances: Record<string, PartInstance> = {};
  for (const inst of a.instances) {
    if (!ctx.idx.part(inst.partId)) return fail('load-failed', `unknown part ${inst.partId}`);
    if (instances[inst.id]) return fail('load-failed', `duplicate instance ${inst.id}`);
    instances[inst.id] = { ...inst, pose: canonicalPose(inst.pose) };
  }
  const connections: Record<string, AssemblyConnection> = {};
  for (const c of a.connections) {
    const mi = instances[c.male.instance];
    const fi = instances[c.female.instance];
    if (!mi || !fi || !ctx.idx.port(mi.partId, c.male.port) || !ctx.idx.port(fi.partId, c.female.port)) {
      return fail('load-failed', `connection ${c.id} references a missing part or port`);
    }
    connections[c.id] = c;
  }
  return ok({ instances, connections, order: a.instances.map((i) => i.id) });
}

function placeAndConnect(
  state: AssemblyState,
  ctx: ReducerContext,
  cmd: { instanceId?: string; partId: string; snap: SnapResult; color?: string; role?: string },
): ReduceResult {
  const added = addPart(state, ctx, { ...cmd, pose: cmd.snap.pose });
  if (!added.ok) return added;
  const id = added.created[0]!;
  const resolve = (end: PortRef | { tray: string }): PortRef => ('tray' in end ? { instance: id, port: end.tray } : end);
  let cur = added.state;
  for (const p of [cmd.snap.primary, ...cmd.snap.extra]) {
    const res = connect(cur, ctx, resolve(p.male), resolve(p.female), { offset: p.axialOffset, allowSwing: false });
    if (!res.ok) return res;
    cur = res.state;
  }
  return ok(cur, [id]);
}

/** Pure reducer: (state, command) → new state or a typed error. Never mutates `state`. */
export function reduce(state: AssemblyState, cmd: EngineCommand, ctx: ReducerContext): ReduceResult {
  switch (cmd.type) {
    case 'addPart':
      return addPart(state, ctx, cmd);
    case 'movePart': {
      const inst = state.instances[cmd.instanceId];
      if (!inst) return fail('unknown-instance', cmd.instanceId);
      const ids = cluster(state, inst.id);
      if (anyLocked(state, ids)) return fail('locked');
      const target = canonicalPose(cmd.pose);
      const q = quatMul(target.rotation, quatConj(inst.pose.rotation));
      return ok(moveRigid(state, ids, q, inst.pose.position, target.position));
    }
    case 'rotatePart': {
      const inst = state.instances[cmd.instanceId];
      if (!inst) return fail('unknown-instance', cmd.instanceId);
      const ids = cluster(state, inst.id);
      if (anyLocked(state, ids)) return fail('locked');
      const q = quatFromAxisAngle(AXES[cmd.axis], (cmd.quarterTurns * Math.PI) / 2);
      return ok(moveRigid(state, ids, q, inst.pose.position, inst.pose.position));
    }
    case 'connect':
      return connect(state, ctx, cmd.male, cmd.female, {
        ...(cmd.axialOffset !== undefined ? { offset: cmd.axialOffset } : {}),
        orient: cmd.orient ?? 0,
      });
    case 'placeAndConnect':
      return placeAndConnect(state, ctx, cmd);
    case 'disconnect': {
      const c = state.connections[cmd.connectionId];
      if (!c) return fail('unknown-instance', `connection ${cmd.connectionId}`);
      if (state.instances[c.male.instance]?.locked && state.instances[c.female.instance]?.locked) return fail('locked');
      return ok(removeConnections(state, [c.id]));
    }
    case 'detachPart': {
      const inst = state.instances[cmd.instanceId];
      if (!inst) return fail('unknown-instance', cmd.instanceId);
      if (inst.locked) return fail('locked');
      const next = removeConnections(state, connectionsOf(state, inst.id).map((c) => c.id));
      const lifted = { ...inst, pose: { ...inst.pose, position: cleanVec(add(inst.pose.position, [0, 0.5, 0])) } };
      return ok(withInstances(next, [lifted]));
    }
    case 'removePart':
      return removePart(state, cmd.instanceId);
    case 'setColor': {
      const inst = state.instances[cmd.instanceId];
      if (!inst) return fail('unknown-instance', cmd.instanceId);
      return ok(withInstances(state, [{ ...inst, color: cmd.color }]));
    }
    case 'setLocked': {
      const inst = state.instances[cmd.instanceId];
      if (!inst) return fail('unknown-instance', cmd.instanceId);
      const { locked: _drop, ...rest } = inst;
      return ok(withInstances(state, [cmd.locked ? { ...rest, locked: true } : rest]));
    }
    case 'loadAssembly':
      return loadAssembly(ctx, cmd.assembly);
    case 'clear':
      return ok(EMPTY_ASSEMBLY);
    case 'transaction': {
      let cur = state;
      const created: InstanceId[] = [];
      for (const [i, sub] of cmd.commands.entries()) {
        const res = reduce(cur, sub, ctx);
        if (!res.ok) return { ...res, detail: `${cmd.label}[${i}] ${sub.type}${res.detail ? `: ${res.detail}` : ''}` };
        cur = res.state;
        created.push(...res.created);
      }
      return ok(cur, created);
    }
  }
}
