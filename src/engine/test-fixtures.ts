import type { EngineCommand, PartCatalog, Pose } from '@/contracts';
import catalogJson from '@content/catalogs/making-parts.json';

/** The real Making catalog, for engine tests (data only; engine code never imports content). */
export const MAKING = catalogJson as unknown as PartCatalog;
export const ORIGIN: Pose = { position: [0, 0, 0], rotation: [0, 0, 0, 1] };

export const add = (instanceId: string, partId: string, pose: Pose = ORIGIN): EngineCommand => ({ type: 'addPart', instanceId, partId, pose });
export const link = (m: string, mp: string, f: string, fp: string, orient?: 0 | 1 | 2 | 3): EngineCommand => ({
  type: 'connect',
  male: { instance: m, port: mp },
  female: { instance: f, port: fp },
  ...(orient !== undefined ? { orient } : {}),
});

/** stable-tower-01 reference build (rectangle) + optional brace, as compiled from content. */
export function towerCommands(orient: boolean, brace: boolean): EngineCommand[] {
  const o = orient ? 1 : undefined;
  return [
    add('bottom', 'beam-9'),
    add('left', 'beam-7'),
    add('pin-bl', 'pin-long'),
    link('pin-bl', 'shaft', 'bottom', 'hole-1'),
    link('pin-bl', 'shaft', 'left', 'hole-1', o),
    add('right', 'beam-7'),
    add('pin-br', 'pin'),
    link('pin-br', 'shaft', 'bottom', 'hole-9'),
    link('pin-br', 'shaft', 'right', 'hole-1', o),
    add('top', 'beam-9'),
    add('pin-tl', 'pin'),
    add('pin-tr', 'pin-long'),
    link('pin-tl', 'shaft', 'top', 'hole-1'),
    link('pin-tl', 'shaft', 'left', 'hole-7'),
    link('pin-tr', 'shaft', 'top', 'hole-9'),
    link('pin-tr', 'shaft', 'right', 'hole-7'),
    ...(brace ? [add('brace', 'beam-11'), link('pin-bl', 'shaft', 'brace', 'hole-1'), link('pin-tr', 'shaft', 'brace', 'hole-11')] : []),
  ];
}

/** gear-car-01 reference build with a 24T/24T pair (or 40T crank / 8T wheel). */
export function carCommands(crankTeeth = 24, wheelTeeth = 24): EngineCommand[] {
  return [
    add('side-left', 'beam-11'),
    add('side-right', 'beam-11'),
    add('rear-axle', 'axle-8'),
    add('wheel-gear', `gear-${wheelTeeth}t`),
    link('rear-axle', 'shaft', 'side-left', 'hole-1'),
    link('rear-axle', 'shaft', 'wheel-gear', 'hub'),
    link('rear-axle', 'shaft', 'side-right', 'hole-1'),
    add('front-axle', 'axle-8'),
    link('front-axle', 'shaft', 'side-left', 'hole-11'),
    link('front-axle', 'shaft', 'side-right', 'hole-11'),
    ...['wheel-rl', 'wheel-rr'].flatMap((w) => [add(w, 'wheel-m'), link('rear-axle', 'shaft', w, 'hub')]),
    ...['wheel-fl', 'wheel-fr'].flatMap((w) => [add(w, 'wheel-m'), link('front-axle', 'shaft', w, 'hub')]),
    add('crank-axle', 'axle-10'),
    add('crank-gear', `gear-${crankTeeth}t`),
    link('crank-axle', 'shaft', 'side-left', 'hole-4'),
    link('crank-axle', 'shaft', 'crank-gear', 'hub'),
    link('crank-axle', 'shaft', 'side-right', 'hole-4'),
    add('crank-handle', 'crank'),
    add('stop-1', 'bushing'),
    link('crank-axle', 'shaft', 'crank-handle', 'hub'),
    link('crank-axle', 'shaft', 'stop-1', 'hub'),
  ];
}
