import type { InstanceId, PartCatalog, Pose, Vec3 } from '@/contracts';
import { add, cross, dot, normalize, quatFromAxisAngle, scale, sub, transformPose } from '../math';
import { worldPort } from '../assembly/topology';
import type { AssemblyState } from '../types';
import { context, ease, num, rank, str, UP } from './helpers';
import type { Frame2D, SimParams } from './scenarios';

const TOL = 0.25;

export interface LoadAnalysis {
  /** The load can move down (first order) with the supports held: the frame sags. */
  readonly sags: boolean;
  /** Planar DOF relative to the supports, at the *actual* joint positions. */
  readonly dof: number;
  readonly supports: readonly InstanceId[];
  readonly loadAt: readonly InstanceId[];
  /** Override poses for a sag of `amount` U at the load (empty when it holds). */
  pose(amount: number): Record<InstanceId, Pose>;
}

const list = (v: unknown): InstanceId[] =>
  (str(v) ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

/** Solve (A Aᵀ + λI) y = b, return Aᵀ y: the minimum-norm v with A v ≈ b. */
function minNorm(A: number[][], b: number[]): number[] {
  const m = A.length;
  const n = A[0]?.length ?? 0;
  const M = A.map((ri, i) => [...A.map((rj, j) => ri.reduce((s, x, k) => s + x * rj[k]!, 0) + (i === j ? 1e-9 : 0)), b[i]!]);
  for (let c = 0; c < m; c++) {
    let p = c;
    for (let i = c + 1; i < m; i++) if (Math.abs(M[i]![c]!) > Math.abs(M[p]![c]!)) p = i;
    [M[c], M[p]] = [M[p]!, M[c]!];
    const piv = M[c]![c]!;
    if (Math.abs(piv) < 1e-15) continue;
    for (let i = 0; i < m; i++) {
      if (i === c) continue;
      const k = M[i]![c]! / piv;
      for (let j = c; j <= m; j++) M[i]![j] = M[i]![j]! - k * M[c]![j]!;
    }
  }
  const y = M.map((r, i) => (Math.abs(r[i]!) < 1e-15 ? 0 : r[m]! / r[i]!));
  return Array.from({ length: n }, (_, k) => A.reduce((s, row, i) => s + row[k]! * y[i]!, 0));
}

/**
 * frame-rigidity under a point load (strong-bridge). Uses the ACTUAL joint positions (not generic
 * ones): a straight pinned chain is an instantaneous mechanism even when both ends are pinned
 * (collinear three-hinge span), so it must sag; a triangulated truss holds.
 * Supports (param `supports`, default: the lowest joints at the far left and right) — the first is
 * pinned, the rest rest on the support (vertical contact only) unless `supportType: 'pinned'`.
 * Load joints (param `loadAt`, default: the lowest joints nearest mid-span).
 */
export function analyseLoad(state: AssemblyState, catalog: PartCatalog, frame: Frame2D, params: SimParams): LoadAnalysis | null {
  const ctx = context(state, catalog);
  const joints = frame.joints;
  if (joints.length < 2) return null;
  const pinPort = (j: InstanceId) => worldPort(state, ctx.idx, { instance: j, port: ctx.idx.part(state.instances[j]!.partId)!.ports[0]!.id })!;
  const k = normalize(pinPort(joints[0]!).axis);
  const v2 = normalize(sub(UP, scale(k, dot(UP, k))));
  const u2 = cross(v2, k);
  const p3 = new Map(joints.map((j) => [j, pinPort(j).position] as const));
  const p2 = new Map(joints.map((j) => [j, [dot(p3.get(j)!, u2), dot(p3.get(j)!, v2)] as const]));
  const col = new Map(joints.map((j, i) => [j, 2 * i]));
  const n = joints.length * 2;

  const rows: number[][] = [];
  for (const [, js] of frame.beams) {
    if (js.length < 2) continue;
    for (let i = 0; i < js.length; i++)
      for (let q = i + 1; q < js.length; q++) {
        const a = p2.get(js[i]!)!;
        const b = p2.get(js[q]!)!;
        const row = new Array<number>(n).fill(0);
        row[col.get(js[i]!)!] = a[0] - b[0];
        row[col.get(js[i]!)! + 1] = a[1] - b[1];
        row[col.get(js[q]!)!] = b[0] - a[0];
        row[col.get(js[q]!)! + 1] = b[1] - a[1];
        rows.push(row);
      }
  }

  const xs = joints.map((j) => p2.get(j)![0]);
  const minY = Math.min(...joints.map((j) => p2.get(j)![1]));
  const lowest = joints.filter((j) => p2.get(j)![1] <= minY + TOL);
  const named = list(params['supports']).filter((j) => col.has(j));
  const minX = Math.min(...lowest.map((j) => p2.get(j)![0]));
  const maxX = Math.max(...lowest.map((j) => p2.get(j)![0]));
  const supports = named.length ? named : lowest.filter((j) => p2.get(j)![0] <= minX + TOL || p2.get(j)![0] >= maxX - TOL);
  const allPinned = params['supportType'] === 'pinned';
  supports.forEach((j, i) => {
    const c = col.get(j)!;
    const ry = new Array<number>(n).fill(0);
    ry[c + 1] = 1;
    rows.push(ry);
    if (i === 0 || allPinned) {
      const rx = new Array<number>(n).fill(0);
      rx[c] = 1;
      rows.push(rx);
    }
  });

  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const namedLoad = list(params['loadAt']).filter((j) => col.has(j));
  const free = lowest.filter((j) => !supports.includes(j));
  const pool = free.length ? free : lowest;
  const best = Math.min(...pool.map((j) => Math.abs(p2.get(j)![0] - mid)));
  const loadAt = namedLoad.length ? namedLoad : pool.filter((j) => Math.abs(p2.get(j)![0] - mid) <= best + TOL);

  const loadRow = new Array<number>(n).fill(0);
  for (const j of loadAt) loadRow[col.get(j)! + 1] = -1 / loadAt.length;
  const r = rows.length ? rank(rows, 1e-7) : 0;
  const sags = rank([...rows, loadRow], 1e-7) > r;
  const dof = n - r;

  let mode: number[] | null = null;
  if (sags) {
    const v = minNorm([...rows, loadRow], [...rows.map(() => 0), 1]);
    const down = loadAt.reduce((s, j) => s - v[col.get(j)! + 1]!, 0) / loadAt.length;
    mode = down > 1e-9 ? v.map((x) => x / down) : null;
  }

  const rotAxis = normalize(cross(u2, v2));
  return {
    sags,
    dof,
    supports,
    loadAt,
    pose(amount) {
      if (!mode) return {};
      const d3 = (j: InstanceId): Vec3 => {
        const c = col.get(j)!;
        return add(scale(u2, amount * mode[c]!), scale(v2, amount * mode[c + 1]!));
      };
      const out: Record<InstanceId, Pose> = {};
      for (const [beam, js] of frame.beams) {
        if (js.length < 2) continue;
        const [a, b] = [js[0]!, js[1]!];
        const pa = p2.get(a)!;
        const pb = p2.get(b)!;
        const da = d3(a);
        const db = d3(b);
        const ang0 = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
        const qa: [number, number] = [pa[0] + dot(da, u2), pa[1] + dot(da, v2)];
        const qb: [number, number] = [pb[0] + dot(db, u2), pb[1] + dot(db, v2)];
        const ang1 = Math.atan2(qb[1] - qa[1], qb[0] - qa[0]);
        const pivot = p3.get(a)!;
        out[beam] = transformPose(state.instances[beam]!.pose, quatFromAxisAngle(rotAxis, ang1 - ang0), pivot, add(pivot, da));
      }
      for (const j of joints) {
        const inst = state.instances[j]!;
        out[j] = { position: add(inst.pose.position, d3(j)), rotation: inst.pose.rotation };
      }
      return out;
    },
  };
}

/** Sag animation amount (U) at time t: eases to `sag` (default 0.8 U) over 1.5 s. */
export const sagAt = (params: SimParams, t: number): number => num(params['sag'], 0.8) * ease(t, 1.5);
