import type { InstanceId, Pose, PortRef, SnapResult } from '@/contracts';
import { connect, type ReducerContext } from './assembly/reducer';
import { cluster, connectionsOnPort, worldPort } from './assembly/topology';
import { collides } from './collision';
import { distance, quatConj, quatMul, quatNormalize, transformPose } from './math';
import type { AssemblyState, SnapQuery } from './types';

export const SNAP_RADIUS_MOUSE = 0.75;
export const SNAP_RADIUS_TOUCH = 1.0;
const TRAY_ID = '__tray__';
const MAX_CANDIDATES = 8;

/** State with the moving part(s) placed at the proposed pose, plus the moving ids and reference id. */
function stage(state: AssemblyState, ctx: ReducerContext, q: SnapQuery): { s: AssemblyState; moving: InstanceId[]; ref: InstanceId } | null {
  if ('partId' in q.moving) {
    const def = ctx.idx.part(q.moving.partId);
    if (!def) return null;
    const inst = { id: TRAY_ID, partId: def.id, pose: q.pose, color: def.defaultColor };
    return { s: { ...state, instances: { ...state.instances, [TRAY_ID]: inst }, order: [...state.order, TRAY_ID] }, moving: [TRAY_ID], ref: TRAY_ID };
  }
  const ref = q.moving.instanceIds[0];
  const refInst = ref ? state.instances[ref] : undefined;
  if (!ref || !refInst) return null;
  const moving = cluster(state, ref);
  const rot = quatMul(q.pose.rotation, quatConj(refInst.pose.rotation));
  const instances = { ...state.instances };
  for (const id of moving) instances[id] = { ...instances[id]!, pose: transformPose(instances[id]!.pose, rot, refInst.pose.position, q.pose.position) };
  return { s: { ...state, instances }, moving, ref };
}

function freePorts(s: AssemblyState, ctx: ReducerContext, ids: readonly InstanceId[]): PortRef[] {
  const out: PortRef[] = [];
  for (const id of ids) {
    const def = ctx.idx.part(s.instances[id]!.partId);
    for (const p of def?.ports ?? []) {
      const ref = { instance: id, port: p.id };
      if (connectionsOnPort(s, ref).length < (p.capacity ?? 1)) out.push(ref);
    }
  }
  return out;
}

function rotationAngle(a: Pose, b: Pose): number {
  const d = quatNormalize(quatMul(b.rotation, quatConj(a.rotation)));
  return 2 * Math.acos(Math.min(1, Math.abs(d[3])));
}

const toEnd = (r: PortRef): PortRef | { tray: string } => (r.instance === TRAY_ID ? { tray: r.port } : r);

/** Collision check for a proposed pose (contract §8). */
export function checkCollisionAt(state: AssemblyState, ctx: ReducerContext, q: SnapQuery): boolean {
  const staged = stage(state, ctx, q);
  return staged ? collides(staged.s, ctx.idx, staged.moving) : false;
}

/**
 * Nearest compatible port pair within the snap radius (contract §7). The moving side is aligned
 * exactly as `connect` would align it; candidates that collide are skipped.
 */
export function querySnap(state: AssemblyState, ctx: ReducerContext, q: SnapQuery, collision: 'obb' | 'off'): SnapResult | null {
  const staged = stage(state, ctx, q);
  if (!staged) return null;
  const { s, moving, ref } = staged;
  const radius = q.radius ?? SNAP_RADIUS_MOUSE;
  const movingSet = new Set(moving);
  const stationary = s.order.filter((id) => !movingSet.has(id));
  const mPorts = freePorts(s, ctx, moving);
  const target = q.target;
  const sPorts = freePorts(s, ctx, stationary).filter((p) => !target || (p.instance === target.instance && p.port === target.port));

  type Cand = { score: number; male: PortRef; female: PortRef; moveMale: boolean };
  const cands: Cand[] = [];
  for (const mp of mPorts) {
    const mw = worldPort(s, ctx.idx, mp)!;
    for (const sp of sPorts) {
      const sw = worldPort(s, ctx.idx, sp)!;
      const reach = radius + Math.max(mw.port.depth, sw.port.depth) + 1;
      if (!target && distance(mw.position, sw.position) > reach) continue;
      const movingIsMale = mw.port.gender === 'male' && sw.port.gender === 'female';
      const movingIsFemale = mw.port.gender === 'female' && sw.port.gender === 'male';
      if (!movingIsMale && !movingIsFemale) continue;
      const male = movingIsMale ? mp : sp;
      const female = movingIsMale ? sp : mp;
      if (!ctx.idx.compat((movingIsMale ? mw : sw).port.type, (movingIsMale ? sw : mw).port.type)) continue;
      cands.push({ score: distance(mw.position, sw.position), male, female, moveMale: movingIsMale });
    }
  }
  cands.sort((a, b) => a.score - b.score || a.female.instance.localeCompare(b.female.instance) || a.female.port.localeCompare(b.female.port));

  /** Aligns candidate `c` with `orient` quarter turns; null when it moves too far or collides. */
  const evaluate = (c: Cand, orient: number): SnapResult | null => {
    const res = connect(s, ctx, c.male, c.female, { forceMove: c.moveMale ? 'male' : 'female', allowSwing: false, nearest: true, orient });
    if (!res.ok) return null;
    const before = s.instances[ref]!.pose;
    const after = res.state.instances[ref]!.pose;
    const movedBy = distance(before.position, after.position);
    if (!target && movedBy > radius + 1e-9) return null;
    if (collision === 'obb' && collides(res.state, ctx.idx, moving)) return null;
    const conn = Object.values(res.state.connections).find((x) => !s.connections[x.id])!;

    // Secondary pairs: other free moving ports now coincident with free stationary ports.
    const extra: SnapResult['extra'][number][] = [];
    let cur = res.state;
    for (const mp of freePorts(cur, ctx, moving)) {
      for (const sp of freePorts(cur, ctx, stationary)) {
        const mGender = ctx.idx.port(cur.instances[mp.instance]!.partId, mp.port)!.gender;
        const male = mGender === 'male' ? mp : sp;
        const female = mGender === 'male' ? sp : mp;
        const r2 = connect(cur, ctx, male, female, { allowSwing: false });
        if (!r2.ok) continue;
        const c2 = Object.values(r2.state.connections).find((x) => !cur.connections[x.id])!;
        // Only accept pairs that needed no movement.
        if (distance(r2.state.instances[ref]!.pose.position, cur.instances[ref]!.pose.position) > 1e-6) continue;
        extra.push({ male: toEnd(male), female: toEnd(female), axialOffset: c2.axialOffset });
        cur = r2.state;
      }
    }
    return {
      pose: after,
      primary: { male: toEnd(c.male), female: toEnd(c.female), axialOffset: conn.axialOffset },
      extra,
      score: movedBy + 0.25 * (rotationAngle(before, after) / (Math.PI / 2)),
    };
  };
  /** More secondary connections first (a second pin makes a tower rigid), then the smaller move. */
  const better = (a: SnapResult, b: SnapResult | null) => !b || a.extra.length > b.extra.length || (a.extra.length === b.extra.length && a.score < b.score - 1e-9);

  // Each candidate is tried at all four quarter turns about its axis: a touch student has no way
  // to spin a part about the connection axis, so the snap picks the turn that seats the most ports
  // (QA stage 3 #1). An explicit marker tap (`target`) compares every candidate this way; a drag
  // keeps the nearest valid candidate (only its turn is chosen) to stay cheap per pointer move.
  let best: SnapResult | null = null;
  let tried = 0;
  for (const c of cands) {
    if (tried >= MAX_CANDIDATES) break;
    let found = false;
    for (let orient = 0; orient < 4; orient++) {
      const r = evaluate(c, orient);
      if (!r) continue;
      found = true;
      if (better(r, best)) best = r;
    }
    if (!found) continue;
    tried++;
    if (!target) break;
  }
  return best;
}
