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
 * Realism pass: docs/superpowers/specs/2026-12-17-toy-motorcycle-3d-realism-design.md (drum wheels, box body).
 * Side A at x = 0, z = 0 (axle height y = wheel radius), side B at z = −3.5. Along each `axle-5` (0 = its outer end):
 * stopper 0–0.5 · side A 0.5–1 · clearance · wheel 1.5–3.5 · clearance · side B 4–4.5 · stopper 4.5–5.
 * Side B and the cross pieces' second tabs close loops on ports that are already aligned.
 */
function toyMotorcycle(): EngineCommand[] {
  const axle = (end: 'rear' | 'front'): EngineCommand[] => [
    add(`axle-${end}`, 'axle-5'),
    link(`axle-${end}`, 'shaft', 'side-a', `axle-${end}`, 0.5),
    add(`wheel-${end}`, end === 'rear' ? 'mdf-wheel-rear' : 'mdf-wheel'), // the rear wheel joins the motor (ring face)
    link(`axle-${end}`, 'shaft', `wheel-${end}`, 'hub', 1.5),
  ];
  const stoppers = (end: 'rear' | 'front'): EngineCommand[] => [
    add(`stop-${end}-a`, 'bushing'),
    link(`axle-${end}`, 'shaft', `stop-${end}-a`, 'hub', 0),
    add(`stop-${end}-b`, 'bushing'),
    link(`axle-${end}`, 'shaft', `stop-${end}-b`, 'hub', 4.5),
  ];
  const cross = (id: string, slot: string): EngineCommand[] => [
    add(id, 'mdf-cross'),
    link(id, 'tab-a', 'side-a', slot),
    link(id, 'tab-b', 'side-b', slot),
  ];
  return [
    // Upright (+Y up, plates in the XY plane, axles along Z), raised so the wheels' lowest point is y = 0.
    add('side-a', 'mdf-side', { position: [0, WHEEL_RADIUS, 0], rotation: [0, 0, 0, 1] }),
    ...axle('rear'),
    ...axle('front'),
    add('side-b', 'mdf-side'),
    link('axle-rear', 'shaft', 'side-b', 'axle-rear', 4),
    link('axle-front', 'shaft', 'side-b', 'axle-front', 4),
    ...cross('cross-rear', 'slot-1'),
    ...cross('cross-front', 'slot-2'),
    ...stoppers('rear'),
    ...stoppers('front'),
  ];
}

export const DEMO_ASSEMBLIES: Readonly<Record<'toy-motorcycle', () => EngineCommand[]>> = {
  'toy-motorcycle': toyMotorcycle,
};
