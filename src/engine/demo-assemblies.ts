import type { EngineCommand } from '@/contracts';

/**
 * Reference builds replayed through engine commands (poses derived by the engine, never hand-set).
 * Data only for the Making catalog ≥ 0.5.0; the engine does not import content.
 */

const WHEEL_RADIUS = 2; // mdf-wheel radius; axles sit at the wheel centre height
type Pose = { readonly position: readonly [number, number, number]; readonly rotation: readonly [number, number, number, number] };
const ORIGIN = { position: [0, 0, 0], rotation: [0, 0, 0, 1] } as const;

const add = (instanceId: string, partId: string, pose: Pose = ORIGIN): EngineCommand => ({ type: 'addPart', instanceId, partId, pose });
const link = (m: string, mp: string, f: string, fp: string, axialOffset?: number): EngineCommand => ({
  type: 'connect',
  male: { instance: m, port: mp },
  female: { instance: f, port: fp },
  ...(axialOffset !== undefined ? { axialOffset } : {}),
});

/**
 * Toy motorcycle (docs/superpowers/specs/2026-12-16-toy-motorcycle-3d-parts-design.md).
 * Realism pass: docs/superpowers/specs/2026-12-17-toy-motorcycle-3d-realism-design.md (drum wheels, box body, motor).
 * Side A at x = 0, z = 0 (axle height y = wheel radius), side B at z = −3.5.
 * Front: along `axle-5` (0 = its outer end) stopper 0–0.5 · side A 0.5–1 · wheel 1.5–3.5 · side B 4–4.5 · stopper 4.5–5.
 * Rear (source video 3:47–4:02, no axle): the motor mounts in side A's motor hole from outside and its shaft carries
 * the ring rear wheel 1 U in, i.e. at the same place the front wheel sits on its axle.
 * Side B, the cross pieces' and the battery holder's second tabs close loops on ports that are already aligned.
 */
function toyMotorcycle(): EngineCommand[] {
  const cross = (id: string, slot: string): EngineCommand[] => [
    add(id, 'mdf-cross'),
    link(id, 'tab-a', 'side-a', slot),
    link(id, 'tab-b', 'side-b', slot),
  ];
  return [
    // Upright (+Y up, plates in the XY plane, axles along Z), raised so the wheels' lowest point is y = 0.
    add('side-a', 'mdf-side', { position: [0, WHEEL_RADIUS, 0], rotation: [0, 0, 0, 1] }),
    add('axle-front', 'axle-5'),
    link('axle-front', 'shaft', 'side-a', 'axle-front', 0.5),
    add('wheel-front', 'mdf-wheel'),
    link('axle-front', 'shaft', 'wheel-front', 'hub', 1.5),
    add('side-b', 'mdf-side'),
    link('axle-front', 'shaft', 'side-b', 'axle-front', 4),
    ...cross('cross-rear', 'slot-1'),
    ...cross('cross-front', 'slot-2'),
    add('stop-front-a', 'bushing'),
    link('axle-front', 'shaft', 'stop-front-a', 'hub', 0),
    add('stop-front-b', 'bushing'),
    link('axle-front', 'shaft', 'stop-front-b', 'hub', 4.5),
    // Switch in side A's switch hole (rocker outside); battery holder tabbed into both plates, low between the wheels.
    add('switch', 'switch-m'),
    link('switch', 'mount', 'side-a', 'switch-hole', 0),
    add('holder', 'battery-holder'),
    link('holder', 'tab-a', 'side-a', 'slot-holder'),
    link('holder', 'tab-b', 'side-b', 'slot-holder'),
    add('motor', 'motor-m'),
    link('motor', 'mount', 'side-a', 'motor-hole', 0),
    add('wheel-rear', 'mdf-wheel-rear'), // the rear wheel joins the motor (ring face)
    link('motor', 'shaft', 'wheel-rear', 'hub', 1),
  ];
}

export const DEMO_ASSEMBLIES: Readonly<Record<'toy-motorcycle', () => EngineCommand[]>> = {
  'toy-motorcycle': toyMotorcycle,
};
