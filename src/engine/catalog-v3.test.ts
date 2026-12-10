import { describe, expect, it } from 'vitest';
import type { EngineCommand } from '@/contracts';
import { PartCatalog } from '@/contracts';
import { createAssemblyEngine } from './index';
import { add, link, MAKING, ORIGIN } from './test-fixtures';

const NEW_PARTS = ['base-plate', 'weight-1', 'drum', 'crank-long', 'pulley-m', 'hook-pin', 'cam-disc', 'follower-guide'];

function build(cmds: EngineCommand[]) {
  const e = createAssemblyEngine({ catalog: MAKING });
  const r = e.dispatch({ type: 'transaction', label: 'b', commands: cmds });
  if (!r.ok) throw new Error(`${r.reason} ${r.detail ?? ''}`);
  return e;
}
const near = (a: readonly number[], b: readonly number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));

/** Winch / seesaw stand: two upright beam-7 towers on the base-plate rails, axle-8 across the tops. */
const STAND: EngineCommand[] = [
  add('base', 'base-plate'),
  add('pin-l', 'pin'),
  add('tower-l', 'beam-7'),
  link('pin-l', 'shaft', 'base', 'a-3'),
  link('pin-l', 'shaft', 'tower-l', 'hole-1', 1),
  add('pin-r', 'pin'),
  add('tower-r', 'beam-7'),
  link('pin-r', 'shaft', 'base', 'b-3'),
  link('pin-r', 'shaft', 'tower-r', 'hole-1', 1),
  add('drum-axle', 'axle-8'),
  link('drum-axle', 'shaft', 'tower-l', 'hole-7'),
  link('drum-axle', 'shaft', 'tower-r', 'hole-7'),
];

describe('catalog 0.3.0 (Stage 3 parts)', () => {
  it('validates, keeps every 0.2.0 part, and adds the new ids', () => {
    expect(PartCatalog.safeParse(MAKING).success).toBe(true);
    expect(MAKING.catalogVersion).toBe('0.3.0');
    const ids = MAKING.parts.map((p) => p.id);
    for (const id of [...NEW_PARTS, 'beam-7', 'beam-9', 'beam-11', 'pin', 'pin-long', 'axle-8', 'axle-10', 'gear-8t', 'gear-24t', 'gear-40t', 'wheel-m', 'crank', 'bushing']) {
      expect(ids).toContain(id);
    }
    expect(MAKING.parts.find((p) => p.id === 'pulley-m')!.mechanics?.pulley?.radius).toBe(1);
    expect(MAKING.parts.find((p) => p.id === 'drum')!.mechanics?.pulley?.radius).toBe(0.5);
    expect(MAKING.parts.find((p) => p.id === 'crank-long')!.mechanics?.crank?.armLength).toBe(4);
    expect(MAKING.parts.find((p) => p.id === 'weight-1')!.mechanics?.massHint).toBe(1);
  });

  it('base-plate rails hold upright towers 5 U apart with a cross axle on top', () => {
    const e = build(STAND);
    const w = (i: string, p: string) => e.portWorldPose({ instance: i, port: p })!.position;
    near(w('tower-l', 'hole-7'), [2, 6, -0.5]);
    near(w('tower-r', 'hole-7'), [2, 6, -6.5]);
    // Towers do not overlap the plate.
    for (const t of ['tower-l', 'tower-r']) {
      const pose = e.store.getState().assembly.instances[t]!.pose;
      expect(e.checkCollision({ moving: { instanceIds: [t] }, pose })).toBe(false);
    }
  });

  it('two pins (rail rows a-k and a2-k into hole-1 and hole-2) hold a tower rigidly upright', () => {
    const tower: EngineCommand[] = [
      add('base', 'base-plate'),
      add('t', 'beam-7'),
      add('p1', 'pin'),
      link('p1', 'shaft', 'base', 'a-3'),
      link('p1', 'shaft', 't', 'hole-1', 1),
      add('p2', 'pin'),
      link('p2', 'shaft', 'base', 'a2-3'),
      link('p2', 'shaft', 't', 'hole-2'), // closing connection: already aligned
    ];
    const e = build(tower);
    near(e.portWorldPose({ instance: 't', port: 'hole-7' })!.position, [2, 6, -0.5]);
    expect(e.checkCollision({ moving: { instanceIds: ['t'] }, pose: e.store.getState().assembly.instances['t']!.pose })).toBe(false);
    // Rigid: a third pin cannot swing the tower to another hole (no single-hinge swing-to-fit).
    const swung = e.dispatch({ type: 'transaction', label: 'x', commands: [add('p3', 'pin'), link('p3', 'shaft', 'base', 'a-6'), link('p3', 'shaft', 't', 'hole-4')] });
    expect(swung).toMatchObject({ ok: false, reason: 'invalid-pose' });
    // With one pin the tower is a hinge: swing-to-fit can lay it down onto the rail.
    const hinge = build(tower.slice(0, 5));
    expect(hinge.dispatch({ type: 'transaction', label: 'x', commands: [add('p3', 'pin'), link('p3', 'shaft', 'base', 'a-6'), link('p3', 'shaft', 't', 'hole-4')] }).ok).toBe(true);
  });

  it('touch tap snap: one tap on the pin marker stands beam-7 upright on both pins (QA S3 #1)', () => {
    const e = build([add('base', 'base-plate'), add('p1', 'pin'), link('p1', 'shaft', 'base', 'a-3'), add('p2', 'pin'), link('p2', 'shaft', 'base', 'a2-3')]);
    // Tray beam lying flat in front of the plate, as the placement preview shows it.
    for (const pose of [ORIGIN, { position: [6, 1, 3] as const, rotation: [0, 0, 0, 1] as const }]) {
      const snap = e.querySnap({ moving: { partId: 'beam-7' }, pose, target: { instance: 'p1', port: 'shaft' }, radius: 1 })!;
      expect(snap.extra).toHaveLength(1); // the second pin is seated too
      const before = Object.keys(e.store.getState().assembly.connections).length;
      const r = e.dispatch({ type: 'placeAndConnect', instanceId: 't', partId: 'beam-7', snap });
      expect(r.ok).toBe(true);
      expect(Object.keys(e.store.getState().assembly.connections).length).toBe(before + 2);
      const top = e.portWorldPose({ instance: 't', port: 'hole-7' })!.position;
      const bottom = e.portWorldPose({ instance: 't', port: 'hole-1' })!.position;
      expect(Math.abs(top[1] - bottom[1])).toBeCloseTo(6, 6); // upright, not lying along x
      e.undo();
    }
  });

  it('frame analysis treats the plate as a rigid body: two-pin tower → portal is rigid; one pin → it racks', async () => {
    const { analyseFrame } = await import('./sim/scenarios');
    const portal = (twoPins: boolean): EngineCommand[] => [
      add('base', 'base-plate'),
      add('t', 'beam-7'),
      add('p1', 'pin'),
      link('p1', 'shaft', 'base', 'a-3'),
      link('p1', 'shaft', 't', 'hole-1', 1),
      ...(twoPins ? [add('p2', 'pin'), link('p2', 'shaft', 'base', 'a2-3'), link('p2', 'shaft', 't', 'hole-2')] : []),
      add('u', 'beam-7'),
      add('q1', 'pin'),
      link('q1', 'shaft', 'base', 'a-9'),
      link('q1', 'shaft', 'u', 'hole-1', 1),
      add('top', 'beam-7'),
      add('p3', 'pin-long'),
      link('p3', 'shaft', 't', 'hole-7'),
      link('p3', 'shaft', 'top', 'hole-1'),
      add('p4', 'pin-long'),
      link('p4', 'shaft', 'u', 'hole-7'),
      link('p4', 'shaft', 'top', 'hole-7'),
    ];
    const rigid = build(portal(true));
    near(rigid.portWorldPose({ instance: 'top', port: 'hole-7' })!.position.slice(0, 2), [8, 6]);
    expect(analyseFrame(rigid.store.getState().assembly, MAKING).dof).toBe(0);
    expect(analyseFrame(build(portal(false)).store.getState().assembly, MAKING).dof).toBe(1);
  });

  it('drum + crank-long on the drum axle; weight-1 plugs into a beam hole', () => {
    const e = build([
      ...STAND,
      add('drum', 'drum'),
      link('drum-axle', 'shaft', 'drum', 'hub'),
      add('handle', 'crank-long'),
      link('drum-axle', 'shaft', 'handle', 'hub'),
      add('bar', 'beam-11'),
      add('w', 'weight-1'),
      link('w', 'shaft', 'bar', 'hole-2'),
    ]);
    const a = e.store.getState().assembly;
    const cx = Object.values(a.connections).filter((c) => c.male.instance === 'drum-axle').map((c) => [c.female.instance, c.axialOffset]);
    expect(cx).toContainEqual(['drum', 1]); // first free slot after tower-l
    expect(e.rigidCluster('drum')).toContain('handle');
    expect(e.derived().rotationGroups.some((g) => g.members.includes('drum') && g.members.includes('handle'))).toBe(true);
    expect(e.rigidCluster('w')).toContain('bar');
  });

  it('cam-disc on an off-centre hub sits that far from the axle', () => {
    for (const k of [0, 1, 2]) {
      const e = build([add('ax', 'axle-8'), add('cam', 'cam-disc'), link('ax', 'shaft', 'cam', `hub-${k}`)]);
      const centre = e.store.getState().assembly.instances['cam']!.pose.position;
      const axle = e.portWorldPose({ instance: 'ax', port: 'shaft' })!.position;
      expect(Math.hypot(centre[0] - axle[0], centre[1] - axle[1])).toBeCloseTo(k, 6);
    }
  });

  it('follower-guide: an axle stands vertically in the slot; end holes pin to a frame beam', () => {
    const e = build([add('frame', 'beam-9'), add('g', 'follower-guide'), add('gp', 'pin'), link('gp', 'shaft', 'frame', 'hole-4'), link('gp', 'shaft', 'g', 'hole-1'), add('f', 'axle-8'), link('f', 'shaft', 'g', 'slot')]);
    const f = e.portWorldPose({ instance: 'f', port: 'shaft' })!;
    const slot = e.portWorldPose({ instance: 'g', port: 'slot' })!;
    near(f.axis.map(Math.abs), slot.axis.map(Math.abs));
    expect(Math.abs(slot.axis[2])).toBeLessThan(1e-6); // perpendicular to the frame's hole axis (Z)
  });

  it('hook-pin: pins like a pin; its anchor port is never a snap target', () => {
    const e = build([add('side', 'beam-11'), add('hp', 'hook-pin'), link('hp', 'shaft', 'side', 'hole-11')]);
    expect(e.portWorldPose({ instance: 'hp', port: 'hook' })).not.toBeNull();
    for (const partId of MAKING.parts.map((p) => p.id)) {
      const anchorSnap = e.querySnap({ moving: { partId }, pose: ORIGIN, target: { instance: 'hp', port: 'hook' } });
      expect(anchorSnap).toBeNull();
    }
  });
});
