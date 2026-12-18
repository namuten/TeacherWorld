import { describe, expect, it } from 'vitest';
import { PartCatalog } from '@/contracts';
import { createAssemblyEngine, DEMO_ASSEMBLIES } from './index';
import { MAKING } from './test-fixtures';

const OLD_PARTS = [
  'beam-7', 'beam-9', 'beam-11', 'pin', 'pin-long', 'axle-8', 'axle-10', 'gear-8t', 'gear-24t', 'gear-40t', 'wheel-m',
  'crank', 'bushing', 'base-plate', 'weight-1', 'drum', 'crank-long', 'pulley-m', 'hook-pin', 'cam-disc', 'follower-guide',
];
const NEW_PARTS = ['mdf-side', 'mdf-cross', 'mdf-floor', 'mdf-wheel', 'mdf-wheel-rear', 'axle-4', 'axle-5', 'motor-m', 'switch-m', 'battery-holder'];
const WHEELS = new Set(['mdf-wheel', 'mdf-wheel-rear']);
/** The five body pieces (owner, 2026-12-18): instance → side-plate slot, plate-local slot centre (U) and lie. */
const PIECES = [
  { id: 'cross-rear', slot: 'slot-rear', at: [-2.5, 1.0], upright: true },
  { id: 'cross-front', slot: 'slot-front', at: [13.6, 0.15], upright: true },
  { id: 'cross-floor', slot: 'slot-floor', at: [5.5, 1.5], upright: false },
  { id: 'cross-seat', slot: 'slot-seat', at: [1.0, 3.6], upright: false },
  { id: 'cross-handle', slot: 'slot-handle', at: [12.4, 5.75], upright: false },
] as const;

/** Rotate a local vector by an [x, y, z, w] quaternion. */
function rot(q: readonly number[], v: readonly number[]): number[] {
  const [x, y, z, w] = q as [number, number, number, number];
  const [vx, vy, vz] = v as [number, number, number];
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)];
}

/** Ray-cast point-in-polygon. */
function inside(pt: readonly [number, number], poly: readonly (readonly number[])[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i] as [number, number];
    const [xj, yj] = poly[j] as [number, number];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function buildMotorcycle() {
  const e = createAssemblyEngine({ catalog: MAKING });
  const r = e.dispatch({ type: 'transaction', label: 'toy-motorcycle', commands: DEMO_ASSEMBLIES['toy-motorcycle']() });
  if (!r.ok) throw new Error(`${r.reason} ${r.detail ?? ''}`);
  return e;
}

describe('catalog 0.9.1 (toy motorcycle MDF parts)', () => {
  it('validates, keeps all 21 earlier parts and adds the MDF parts', () => {
    expect(PartCatalog.safeParse(MAKING).success).toBe(true);
    expect(MAKING.catalogVersion).toBe('0.9.1');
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

  it('adds a display-only motor that mounts in the side plate and carries the rear wheel (source video 3:47–4:02)', () => {
    const motor = MAKING.parts.find((p) => p.id === 'motor-m')!;
    expect(motor.geometry.kind === 'procedural' && motor.geometry.primitive).toBe('motor');
    expect(motor.defaultColor).toBe('white'); // colours come from the geometry (grey can, orange wheel)
    const port = (id: string) => motor.ports.find((q) => q.id === id)!;
    expect(port('mount')).toMatchObject({ type: 'motor-mount', gender: 'male' });
    expect(port('shaft')).toMatchObject({ type: 'motor-shaft', gender: 'male' });
    expect(MAKING.compatibility).toContainEqual({ male: 'motor-mount', female: 'motor-hole', joint: 'rigid' });
    expect(MAKING.compatibility).toContainEqual({ male: 'motor-shaft', female: 'axle-hole', joint: 'revolute', axialSteps: 0.5 });
    const side = MAKING.parts.find((p) => p.id === 'mdf-side')!;
    expect(side.ports.map((q) => q.id)).toContain('motor-hole');
    expect(side.ports.map((q) => q.id)).not.toContain('axle-rear');
  });

  it('adds a display-only switch for the side plate and a battery holder that hangs under the bottom piece', () => {
    const sw = MAKING.parts.find((p) => p.id === 'switch-m')!;
    expect(sw.geometry.kind === 'procedural' && sw.geometry.primitive).toBe('switch');
    expect(sw.defaultColor).toBe('white');
    expect(sw.ports.find((q) => q.id === 'mount')).toMatchObject({ type: 'switch-mount', gender: 'male' });
    expect(MAKING.compatibility).toContainEqual({ male: 'switch-mount', female: 'switch-hole', joint: 'rigid' });
    const holder = MAKING.parts.find((p) => p.id === 'battery-holder')!;
    expect(holder.geometry.kind === 'procedural' && holder.geometry.primitive).toBe('holder');
    expect(holder.ports.map((q) => [q.id, q.type])).toEqual([['mount', 'holder-mount']]);
    expect(MAKING.compatibility).toContainEqual({ male: 'holder-mount', female: 'holder-seat', joint: 'rigid' });
    const floor = MAKING.parts.find((p) => p.id === 'mdf-floor')!;
    expect(floor.ports.map((q) => [q.id, q.type, q.gender])).toEqual([
      ['tab-a', 'tab-wide', 'male'], ['tab-b', 'tab-wide', 'male'], ['holder-seat', 'holder-seat', 'female'],
    ]);
    const side = MAKING.parts.find((p) => p.id === 'mdf-side')!;
    const ids = side.ports.map((q) => q.id);
    expect(ids).toEqual(expect.arrayContaining(['switch-hole', ...PIECES.map((p) => p.slot)]));
    for (const old of ['slot-1', 'slot-2', 'slot-holder']) expect(ids).not.toContain(old);
  });

  it('keeps every slot footprint inside the side plate outline', () => {
    const side = MAKING.parts.find((p) => p.id === 'mdf-side')!;
    const outline = side.geometry.kind === 'procedural' ? side.geometry.outline ?? [] : [];
    expect(outline.length).toBeGreaterThan(3);
    for (const piece of PIECES) {
      const port = side.ports.find((q) => q.id === piece.slot)!;
      const [px, py] = port.position;
      expect([px, py], piece.slot).toEqual(piece.at);
      const [ux, uy] = port.up!;
      const [nx, ny] = [-uy, ux]; // perpendicular in the plate plane
      const half = piece.slot === 'slot-floor' ? 1.5 : 0.5;
      for (const a of [-half, half]) for (const b of [-0.25, 0.25]) {
        const corner: [number, number] = [px + ux * a + nx * b, py + uy * a + ny * b];
        expect(inside(corner, outline), `${piece.slot} ${corner.join(',')}`).toBe(true);
      }
    }
  });
});

describe('bottom piece slot (owner, 2026-12-18)', () => {
  it('the bottom piece fits only the bottom slot, and the small pieces never fit it', () => {
    expect(MAKING.compatibility).toContainEqual({ male: 'tab-wide', female: 'slot-wide', joint: 'rigid' });
    const e = createAssemblyEngine({ catalog: MAKING });
    const at = { position: [0, 0, 0], rotation: [0, 0, 0, 1] } as const;
    for (const [id, partId] of [['side', 'mdf-side'], ['floor', 'mdf-floor'], ['cross', 'mdf-cross']] as const) {
      expect(e.dispatch({ type: 'addPart', instanceId: id, partId, pose: at }).ok).toBe(true);
    }
    const connect = (m: string, f: string) => e.dispatch({ type: 'connect', male: { instance: m, port: 'tab-a' }, female: { instance: 'side', port: f } });
    for (const slot of PIECES.map((p) => p.slot).filter((s) => s !== 'slot-floor')) {
      expect(connect('floor', slot), slot).toMatchObject({ ok: false, reason: 'incompatible-ports' });
    }
    expect(connect('cross', 'slot-floor')).toMatchObject({ ok: false, reason: 'incompatible-ports' });
    expect(connect('floor', 'slot-floor').ok).toBe(true);
    expect(connect('cross', 'slot-seat').ok).toBe(true);
    e.dispose();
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
    expect(count('mdf-cross')).toBe(4);
    expect(count('mdf-floor')).toBe(1);
    expect(Object.keys(a.instances)).toHaveLength(15);
    expect(count('mdf-wheel')).toBe(1);
    expect(count('mdf-wheel-rear')).toBe(1);
    expect(count('axle-5')).toBe(1); // the kit has one axle, for the front wheel
    expect(count('bushing')).toBe(2);
    expect(count('motor-m')).toBe(1);
    expect(count('switch-m')).toBe(1);
    expect(count('battery-holder')).toBe(1);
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
    // The five pieces span the 3 U face gap (z −0.25 … −3.25) at their slots (plate y + 2 = world y).
    for (const piece of PIECES) {
      const tabA = e.portWorldPose({ instance: piece.id, port: 'tab-a' })!.position;
      [piece.at[0], piece.at[1] + 2, -0.25].forEach((v, i) => expect(tabA[i], piece.id).toBeCloseTo(v, 6));
      expect(e.portWorldPose({ instance: piece.id, port: 'tab-b' })!.position[2]).toBeCloseTo(-3.25, 6);
    }
    const mid = (sides[0]! + sides[1]!) / 2;
    expect(mid).toBeCloseTo(-1.75, 6);
    for (const w of [rear!, front!]) expect(w[2]).toBeCloseTo(mid, 6);
    // Hub port (wheel face) sits on the axle line at the same height.
    for (const id of Object.values(a.instances).filter((i) => WHEELS.has(i.partId)).map((i) => i.id)) {
      expect(e.portWorldPose({ instance: id, port: 'hub' })!.position[1]).toBeCloseTo(rear![1], 6);
    }
  });

  it('joins the plates with five pieces: rear and front upright outside the wheels; floor, seat and handlebar flat', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    for (const piece of PIECES) {
      const width = rot(a.instances[piece.id]!.pose.rotation, [1, 0, 0]); // a piece's width runs along its local x
      expect(Math.abs(width[piece.upright ? 1 : 0]!), piece.id).toBeCloseTo(1, 6);
    }
    const x = (id: string, port: string) => e.portWorldPose({ instance: id, port })!.position[0];
    expect(x('cross-rear', 'tab-a') + 0.25).toBeLessThan(a.instances['wheel-rear']!.pose.position[0] - 2);
    expect(x('cross-front', 'tab-a') - 0.25).toBeGreaterThan(a.instances['wheel-front']!.pose.position[0] + 2);
  });

  it('puts the ring wheel at the rear (lower x) and the plain wheel at the front', () => {
    const a = buildMotorcycle().store.getState().assembly;
    expect(a.instances['wheel-rear']!.partId).toBe('mdf-wheel-rear');
    expect(a.instances['wheel-front']!.partId).toBe('mdf-wheel');
    expect(a.instances['wheel-rear']!.pose.position[0]).toBeLessThan(a.instances['wheel-front']!.pose.position[0]);
  });

  it('mounts the motor outside side A and hangs the rear wheel on its shaft, no rear axle', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    const part = (id: string) => a.instances[id]!.partId;
    expect(e.portWorldPose({ instance: 'motor', port: 'mount' })!.position[2]).toBeCloseTo(0.25, 6);
    expect(a.instances['motor']!.pose.position[2]).toBeGreaterThanOrEqual(0.25);
    const rear = a.instances['wheel-rear']!.pose.position;
    [0, 2, -1.75].forEach((v, i) => expect(rear[i]).toBeCloseTo(v, 6));
    const conns = Object.values(a.connections);
    const mount = conns.find((c) => c.male.instance === 'motor' && c.male.port === 'mount')!;
    expect(part(mount.female.instance)).toBe('mdf-side');
    expect(mount.joint).toBe('rigid');
    const shaft = conns.find((c) => c.male.instance === 'motor' && c.male.port === 'shaft')!;
    expect(shaft.female.instance).toBe('wheel-rear');
    expect(shaft.joint).toBe('revolute');
    expect(conns.filter((c) => c.female.instance === 'wheel-rear' && part(c.male.instance).startsWith('axle'))).toHaveLength(0);
    // The rear wheel turns about the motor shaft, apart from the frame and the motor can.
    const g = e.derived().rotationGroups.find((r) => r.members.includes('wheel-rear'));
    expect(g?.members.some((m) => part(m) === 'mdf-side' || part(m) === 'motor-m')).toBe(false);
  });

  it('puts the switch in side A (rocker outside) and hangs the holder under the bottom piece, low between the wheels', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    const part = (id: string) => a.instances[id]!.partId;
    [7.2, 4.8, 0.25].forEach((v, i) => expect(e.portWorldPose({ instance: 'switch', port: 'mount' })!.position[i]).toBeCloseTo(v, 6));
    const h = a.instances['holder']!.pose.position;
    [5.5, 2.55, -1.75].forEach((v, i) => expect(h[i]).toBeCloseTo(v, 6));
    const conns = Object.values(a.connections);
    const sw = conns.find((c) => c.male.instance === 'switch')!;
    expect([part(sw.female.instance), sw.female.port, sw.joint]).toEqual(['mdf-side', 'switch-hole', 'rigid']);
    const held = conns.filter((c) => c.male.instance === 'holder' || c.female.instance === 'holder');
    expect(held.map((c) => [c.male.port, c.female.instance, c.female.port, c.joint])).toEqual([
      ['mount', 'cross-floor', 'holder-seat', 'rigid'],
    ]);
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
    for (const s of Object.values(a.instances).filter((i) => i.partId === 'mdf-side')) {
      const n = rot(s.pose.rotation, [0, 0, 1]); // plate normal
      expect(Math.abs(n[1]!), s.id).toBeLessThan(0.01); // horizontal → plate is vertical
      expect(rot(s.pose.rotation, [0, 1, 0])[1]).toBeCloseTo(1, 6); // plate's local up is world up
    }
    for (const id of ['axle-front', 'motor']) {
      const dir = e.portWorldPose({ instance: id, port: 'shaft' })!;
      expect(Math.abs(rot(a.instances[id]!.pose.rotation, [0, 0, 1])[1]!), id).toBeLessThan(0.01); // shaft horizontal
      expect(dir).toBeDefined();
    }
    for (const w of Object.values(a.instances).filter((i) => WHEELS.has(i.partId))) {
      expect(Math.abs(rot(w.pose.rotation, [0, 0, 1])[1]!), w.id).toBeLessThan(0.01); // wheel axis horizontal
      expect(w.pose.position[1] - 2, w.id).toBeCloseTo(0, 2); // lowest point = centre − radius = work plane
    }
  });

  it('the front axle turns in the side plates (revolute) and carries the front wheel rigidly', () => {
    const e = buildMotorcycle();
    const a = e.store.getState().assembly;
    const part = (id: string) => a.instances[id]!.partId;
    const conns = Object.values(a.connections).filter((c) => part(c.male.instance) === 'axle-5');
    const toSide = conns.filter((c) => part(c.female.instance) === 'mdf-side');
    const toWheel = conns.filter((c) => WHEELS.has(part(c.female.instance)));
    expect(toSide).toHaveLength(2);
    expect(toWheel).toHaveLength(1);
    expect(toWheel[0]!.female.instance).toBe('wheel-front');
    for (const c of toSide) expect(c.joint).toBe('revolute');
    for (const c of toWheel) expect(c.joint).toBe('rigid');
    // Cross pieces join both side plates rigidly.
    const tabs = Object.values(a.connections).filter((c) => part(c.male.instance) === 'mdf-cross');
    expect(tabs.length).toBeGreaterThanOrEqual(8);
    for (const c of tabs) expect(c.joint).toBe('rigid');
    // The front wheel spins with its axle, not with the frame.
    const g = e.derived().rotationGroups.find((r) => r.members.includes('wheel-front'));
    expect(g?.members.some((m) => part(m) === 'axle-5')).toBe(true);
    expect(g?.members.some((m) => part(m) === 'mdf-side')).toBe(false);
  });
});
