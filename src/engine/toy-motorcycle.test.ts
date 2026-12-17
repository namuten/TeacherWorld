import { describe, expect, it } from 'vitest';
import { PartCatalog } from '@/contracts';
import { createAssemblyEngine, DEMO_ASSEMBLIES } from './index';
import { MAKING } from './test-fixtures';

const OLD_PARTS = [
  'beam-7', 'beam-9', 'beam-11', 'pin', 'pin-long', 'axle-8', 'axle-10', 'gear-8t', 'gear-24t', 'gear-40t', 'wheel-m',
  'crank', 'bushing', 'base-plate', 'weight-1', 'drum', 'crank-long', 'pulley-m', 'hook-pin', 'cam-disc', 'follower-guide',
];
const NEW_PARTS = ['mdf-side', 'mdf-cross', 'mdf-wheel', 'mdf-wheel-rear', 'axle-4', 'axle-5'];
const WHEELS = new Set(['mdf-wheel', 'mdf-wheel-rear']);

function buildMotorcycle() {
  const e = createAssemblyEngine({ catalog: MAKING });
  const r = e.dispatch({ type: 'transaction', label: 'toy-motorcycle', commands: DEMO_ASSEMBLIES['toy-motorcycle']() });
  if (!r.ok) throw new Error(`${r.reason} ${r.detail ?? ''}`);
  return e;
}

describe('catalog 0.6.0 (toy motorcycle MDF parts)', () => {
  it('validates, keeps all 21 earlier parts and adds the MDF parts', () => {
    expect(PartCatalog.safeParse(MAKING).success).toBe(true);
    expect(MAKING.catalogVersion).toBe('0.6.0');
    const ids = MAKING.parts.map((p) => p.id);
    for (const id of [...OLD_PARTS, ...NEW_PARTS]) expect(ids).toContain(id);
    expect(MAKING.portTypes).toEqual(expect.arrayContaining(['tab', 'slot']));
    expect(MAKING.compatibility).toContainEqual({ male: 'tab', female: 'slot', joint: 'rigid' });
    expect(MAKING.parts.find((p) => p.id === 'mdf-wheel')!.mechanics?.wheel?.radius).toBe(2);
    // The rear wheel joins the motor: same size and hub as the front wheel, ring face drawn on +z.
    const front = MAKING.parts.find((p) => p.id === 'mdf-wheel')!;
    const rear = MAKING.parts.find((p) => p.id === 'mdf-wheel-rear')!;
    expect(rear.size).toEqual(front.size);
    expect(rear.ports).toEqual(front.ports);
    expect(rear.colliders).toEqual(front.colliders);
    expect(rear.mechanics?.wheel?.radius).toBe(2);
    expect(rear.geometry.kind === 'procedural' && rear.geometry.params['ring']).toBe(1);
    expect(MAKING.parts.find((p) => p.id === 'bushing')!.colorOptions).toEqual(['gray', 'orange']);
  });
});

describe('toy-motorcycle demo assembly', () => {
  it('replays as one transaction without a failing connect', () => {
    expect(() => buildMotorcycle()).not.toThrow();
  });

  it('has the expected parts and none of them overlaps another', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    const count = (partId: string) => Object.values(a.instances).filter((i) => i.partId === partId).length;
    expect(count('mdf-side')).toBe(2);
    expect(count('mdf-cross')).toBe(2);
    expect(count('mdf-wheel')).toBe(1);
    expect(count('mdf-wheel-rear')).toBe(1);
    expect(count('axle-5')).toBe(2);
    expect(count('bushing')).toBe(4);
    for (const inst of Object.values(a.instances)) {
      expect(e.checkCollision({ moving: { instanceIds: [inst.id] }, pose: inst.pose }), inst.id).toBe(false);
    }
  });

  it('cross pieces collide like any body part; axles stay exempt (simulation-contract §8)', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    const wheel = Object.values(a.instances).find((i) => WHEELS.has(i.partId))!;
    const at = { position: wheel.pose.position, rotation: wheel.pose.rotation };
    // A new cross piece dragged from the tray onto a wheel overlaps the wheel.
    expect(e.checkCollision({ moving: { partId: 'mdf-cross' }, pose: at })).toBe(true);
    // A new axle passes through parts by design, wherever it is dragged.
    expect(e.checkCollision({ moving: { partId: 'axle-5' }, pose: at })).toBe(false);
  });

  it('puts both wheels 11 U apart, level, midway between the side plates', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    const wheels = Object.values(a.instances).filter((i) => WHEELS.has(i.partId)).map((i) => i.pose.position);
    const sides = Object.values(a.instances).filter((i) => i.partId === 'mdf-side').map((i) => i.pose.position[2]);
    expect(wheels).toHaveLength(2);
    const [rear, front] = [...wheels].sort((p, q) => p[0] - q[0]);
    expect(front![0] - rear![0]).toBeCloseTo(11, 6);
    expect(front![1]).toBeCloseTo(rear![1], 6);
    // Both side plates unrotated (same orientation), offset 3.5 U along Z.
    const sideB = a.instances['side-b']!.pose;
    sideB.position.forEach((v, i) => expect(v).toBeCloseTo([0, 2, -3.5][i]!, 6));
    expect(Math.abs(sideB.rotation[3])).toBeCloseTo(1, 6);
    // Cross pieces span the 3 U face gap (z −0.25 … −3.25) above the wheels.
    for (const c of Object.values(a.instances).filter((i) => i.partId === 'mdf-cross')) {
      expect(e.portWorldPose({ instance: c.id, port: 'tab-a' })!.position[2]).toBeCloseTo(-0.25, 6);
      expect(e.portWorldPose({ instance: c.id, port: 'tab-b' })!.position[2]).toBeCloseTo(-3.25, 6);
      expect(c.pose.position[1]).toBeGreaterThanOrEqual(3);
    }
    const mid = (sides[0]! + sides[1]!) / 2;
    expect(mid).toBeCloseTo(-1.75, 6);
    for (const w of [rear!, front!]) expect(w[2]).toBeCloseTo(mid, 6);
    // Hub port (wheel face) sits on the axle line at the same height.
    for (const id of Object.values(a.instances).filter((i) => WHEELS.has(i.partId)).map((i) => i.id)) {
      expect(e.portWorldPose({ instance: id, port: 'hub' })!.position[1]).toBeCloseTo(rear![1], 6);
    }
  });

  it('puts the ring wheel at the rear (lower x) and the plain wheel at the front', () => {
    const a = buildMotorcycle().store.getState().assembly;
    expect(a.instances['wheel-rear']!.partId).toBe('mdf-wheel-rear');
    expect(a.instances['wheel-front']!.partId).toBe('mdf-wheel');
    expect(a.instances['wheel-rear']!.pose.position[0]).toBeLessThan(a.instances['wheel-front']!.pose.position[0]);
  });

  it('wheel clears both plates by 0.5 U', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    const wheels = Object.values(a.instances).filter((i) => WHEELS.has(i.partId));
    expect(wheels).toHaveLength(2);
    for (const w of wheels) {
      const z = w.pose.position[2];
      expect(-0.25 - (z + 1)).toBeCloseTo(0.5, 6); // side A inner face (z −0.25) to the wheel's near face
      expect(z - 1 - (-3.5 + 0.25)).toBeCloseTo(0.5, 6); // wheel's far face to side B inner face (z −3.25)
    }
  });

  it('stands upright on the work plane (+Y up): plates vertical, axles horizontal, wheels on y = 0', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    // Rotate a local vector by the instance quaternion.
    const rot = (q: readonly number[], v: readonly number[]) => {
      const [x, y, z, w] = q as [number, number, number, number];
      const [vx, vy, vz] = v as [number, number, number];
      const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
      return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)];
    };
    for (const s of Object.values(a.instances).filter((i) => i.partId === 'mdf-side')) {
      const n = rot(s.pose.rotation, [0, 0, 1]); // plate normal
      expect(Math.abs(n[1]!), s.id).toBeLessThan(0.01); // horizontal → plate is vertical
      expect(rot(s.pose.rotation, [0, 1, 0])[1]).toBeCloseTo(1, 6); // plate's local up is world up
    }
    for (const id of ['axle-rear', 'axle-front']) {
      const dir = e.portWorldPose({ instance: id, port: 'shaft' })!;
      expect(Math.abs(rot(a.instances[id]!.pose.rotation, [0, 0, 1])[1]!), id).toBeLessThan(0.01);
      expect(dir).toBeDefined();
    }
    for (const w of Object.values(a.instances).filter((i) => WHEELS.has(i.partId))) {
      expect(Math.abs(rot(w.pose.rotation, [0, 0, 1])[1]!), w.id).toBeLessThan(0.01); // wheel axis horizontal
      expect(w.pose.position[1] - 2, w.id).toBeCloseTo(0, 2); // lowest point = centre − radius = work plane
    }
  });

  it('axles turn in the side plates (revolute) and carry their wheels rigidly', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    const part = (id: string) => a.instances[id]!.partId;
    const conns = Object.values(a.connections).filter((c) => part(c.male.instance) === 'axle-5');
    const toSide = conns.filter((c) => part(c.female.instance) === 'mdf-side');
    const toWheel = conns.filter((c) => WHEELS.has(part(c.female.instance)));
    expect(toSide).toHaveLength(4);
    expect(toWheel).toHaveLength(2);
    for (const c of toSide) expect(c.joint).toBe('revolute');
    for (const c of toWheel) expect(c.joint).toBe('rigid');
    // Cross pieces join both side plates rigidly.
    const tabs = Object.values(a.connections).filter((c) => part(c.male.instance) === 'mdf-cross');
    expect(tabs.length).toBeGreaterThanOrEqual(4);
    for (const c of tabs) expect(c.joint).toBe('rigid');
    // Each wheel spins with its axle, not with the frame.
    for (const w of Object.values(a.instances).filter((i) => WHEELS.has(i.partId))) {
      const g = e.derived().rotationGroups.find((r) => r.members.includes(w.id));
      expect(g?.members.some((m) => part(m) === 'axle-5')).toBe(true);
      expect(g?.members.some((m) => part(m) === 'mdf-side')).toBe(false);
    }
  });
});
