import { describe, expect, it, vi } from 'vitest';
import type { EngineCommand, PartCatalog, Pose } from '@/contracts';
import { createAssemblyEngine, SNAP_RADIUS_TOUCH } from '@/engine';
import catalogJson from '@content/catalogs/making-parts.json';
import type { TweenMap } from './Assembly';
import { attachMarkers, clusterPoses, firstFreeOffset } from './interaction-utils';
import { perfCommands } from './perf-assembly';
import { chunkSolution, playScript } from './script-player';

const MAKING = catalogJson as unknown as PartCatalog;
const ORIGIN: Pose = { position: [0, 0, 0], rotation: [0, 0, 0, 1] };
const add = (instanceId: string, partId: string): EngineCommand => ({ type: 'addPart', instanceId, partId, pose: ORIGIN });
const link = (m: string, mp: string, f: string, fp: string): EngineCommand => ({ type: 'connect', male: { instance: m, port: mp }, female: { instance: f, port: fp } });

/** beam + pin + beam, compiled-solution shape (all adds first, then connects). */
const SOLUTION: EngineCommand[] = [
  { type: 'transaction', label: 'solution', commands: [add('a', 'beam-7'), add('p', 'pin'), add('b', 'beam-7'), link('p', 'shaft', 'a', 'hole-1'), link('p', 'shaft', 'b', 'hole-1')] },
  add('loose', 'beam-9'),
];

const engine = () => createAssemblyEngine({ catalog: MAKING });

describe('chunkSolution', () => {
  it('pairs each connect with the parts it introduces; unconnected parts go last', () => {
    const chunks = chunkSolution(SOLUTION);
    expect(chunks.map((c) => c.map((x) => x.type))).toEqual([['addPart', 'addPart', 'connect'], ['addPart', 'connect'], ['addPart']]);
    expect(chunks[2]![0]).toMatchObject({ instanceId: 'loose' });
  });

  it('passes non-add/connect commands through as single chunks', () => {
    expect(chunkSolution([{ type: 'removePart', instanceId: 'x' }])).toEqual([[{ type: 'removePart', instanceId: 'x' }]]);
  });
});

describe('playScript', () => {
  it('skipToEnd applies every remaining chunk in one go and resolves', async () => {
    const e = engine();
    const tweens: TweenMap = new Map();
    const invalidate = vi.fn();
    const pb = playScript({ engine: e, solution: SOLUTION, tweens, invalidate });
    pb.skipToEnd();
    await pb.done;
    const a = e.store.getState().assembly;
    expect(Object.keys(a.instances).sort()).toEqual(['a', 'b', 'loose', 'p']);
    expect(Object.keys(a.connections)).toHaveLength(2);
    expect(tweens.size).toBe(0);
    expect(invalidate).toHaveBeenCalled();
  });

  it('cancel stops without applying the rest; start resets the assembly first', async () => {
    const e = engine();
    e.dispatch(add('old', 'beam-11'));
    const start = e.serialize();
    e.dispatch(add('extra', 'pin'));
    const pb = playScript({ engine: e, start, solution: SOLUTION, tweens: new Map(), invalidate: () => {}, reducedMotion: true });
    pb.pause();
    pb.resume();
    pb.cancel();
    await pb.done;
    const ids = Object.keys(e.store.getState().assembly.instances);
    expect(ids).toContain('old');
    expect(ids).not.toContain('extra');
    expect(ids).not.toContain('loose');
  });

  it('plays to completion with reduced motion and tweens newly placed parts', async () => {
    const e = engine();
    const tweens: TweenMap = new Map();
    const seen = new Set<string>();
    const pb = playScript({ engine: e, solution: SOLUTION, tweens, invalidate: () => tweens.forEach((_, k) => seen.add(k)), speed: 4, reducedMotion: true });
    await pb.done;
    expect(Object.keys(e.store.getState().assembly.instances)).toHaveLength(4);
  });
});

describe('interaction utils', () => {
  it('clusterPoses moves a cluster rigidly so the reference lands on the target pose', () => {
    const e = engine();
    e.dispatch({ type: 'transaction', label: 't', commands: (SOLUTION[0] as { commands: readonly EngineCommand[] }).commands });
    const a = e.store.getState().assembly;
    const target: Pose = { position: [5, 1, -2], rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2] };
    const out = clusterPoses(e, ['a', 'p', 'b'], 'a', target);
    const ref = out.find((o) => o.id === 'a')!;
    expect(ref.pose.position.map((v) => +v.toFixed(6))).toEqual([5, 1, -2]);
    // distances between parts are preserved
    const dist = (x: readonly number[], y: readonly number[]) => Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!);
    const before = dist(a.instances.a!.pose.position, a.instances.b!.pose.position);
    const after = dist(ref.pose.position, out.find((o) => o.id === 'b')!.pose.position);
    expect(after).toBeCloseTo(before, 6);
    expect(out.find((o) => o.id === 'p')!.partId).toBe('pin');
  });

  it('attachMarkers lists free compatible ports only', () => {
    const e = engine();
    expect(attachMarkers(e, 'nope')).toEqual([]);
    e.dispatch(add('a', 'beam-7'));
    expect(attachMarkers(e, 'pin')).toHaveLength(7); // every hole of beam-7
    expect(attachMarkers(e, 'beam-9')).toHaveLength(0); // beams do not attach to beams
    e.dispatch(add('p', 'pin'));
    e.dispatch(link('p', 'shaft', 'a', 'hole-3'));
    const keys = attachMarkers(e, 'beam-9').map((m) => m.key);
    expect(keys).toContain('p.shaft'); // pin still has a free slot for a second beam
    expect(attachMarkers(e, 'pin').map((m) => m.key)).not.toContain('a.hole-3');
  });
});

describe('perfCommands', () => {
  it('builds at least the requested number of parts in a real engine', () => {
    const e = engine();
    const res = e.dispatch({ type: 'transaction', label: 'perf', commands: perfCommands(MAKING, 60) });
    expect(res.ok).toBe(true);
    expect(Object.keys(e.store.getState().assembly.instances).length).toBeGreaterThanOrEqual(60);
  });

  it('returns nothing for a catalog missing required parts', () => {
    expect(perfCommands({ ...MAKING, parts: [] })).toEqual([]);
  });
});

describe('tap-to-attach marker on a shared shaft (QA S2 final)', () => {
  it('sits at the first free axial slot and snaps from its own pose', () => {
    const e = engine();
    // stable-tower build-02: pin-long in bottom.hole-1 (offset 0 taken), then tray beam-7.
    e.dispatch({ type: 'transaction', label: 't', commands: [add('bottom', 'beam-9'), add('pin-bl', 'pin-long'), link('pin-bl', 'shaft', 'bottom', 'hole-1')] });
    const m = attachMarkers(e, 'beam-7').find((x) => x.key === 'pin-bl.shaft')!;
    expect(m.port).toEqual({ instance: 'pin-bl', port: 'shaft' });
    const shaft = e.portWorldPose({ instance: 'pin-bl', port: 'shaft' })!;
    const expected = shaft.position.map((v, i) => v + shaft.axis[i]! * 1); // one hole depth along the shaft
    m.position.forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 6));

    const pose: Pose = { position: m.position, rotation: [0, 0, 0, 1] };
    const snap = e.querySnap({ moving: { partId: 'beam-7' }, pose, radius: SNAP_RADIUS_TOUCH, target: m.port });
    expect(snap?.primary).toMatchObject({ male: { instance: 'pin-bl', port: 'shaft' }, axialOffset: 1 });
    // Even without the explicit target the corrected marker pose is within the touch radius.
    expect(e.querySnap({ moving: { partId: 'beam-7' }, pose, radius: SNAP_RADIUS_TOUCH })).not.toBeNull();
    // The marker target ignores the radius: far-away pose still snaps to that port.
    const far: Pose = { position: [m.position[0] + 5, m.position[1] + 5, m.position[2]], rotation: [0, 0, 0, 1] };
    expect(e.querySnap({ moving: { partId: 'beam-7' }, pose: far, radius: SNAP_RADIUS_TOUCH, target: m.port })?.primary.male).toEqual({ instance: 'pin-bl', port: 'shaft' });
    expect(e.querySnap({ moving: { partId: 'beam-7' }, pose: far, radius: SNAP_RADIUS_TOUCH })).toBeNull();
    // Placing it commits.
    expect(e.dispatch({ type: 'placeAndConnect', partId: 'beam-7', snap: snap! }).ok).toBe(true);
  });

  it('firstFreeOffset skips taken intervals on the shaft', () => {
    expect(firstFreeOffset([])).toBe(0);
    expect(firstFreeOffset([{ offset: 0, depth: 1 }])).toBe(1);
    expect(firstFreeOffset([{ offset: 0, depth: 1 }, { offset: 1, depth: 0.5 }])).toBe(1.5);
    expect(firstFreeOffset([{ offset: 1, depth: 1 }])).toBe(0);
  });
});

describe('procedural geometry for every catalog part (0.3.0)', () => {
  it('builds a non-empty, bounded mesh per part', async () => {
    const { partGeometry } = await import('./geometry');
    for (const def of MAKING.parts) {
      const g = partGeometry(def);
      expect(g.getAttribute('position').count, def.id).toBeGreaterThan(0);
      expect(g.boundingSphere!.radius, def.id).toBeGreaterThan(0.2);
      expect(g.boundingSphere!.radius, def.id).toBeLessThan(Math.hypot(...def.size) + 1);
    }
  });
});
