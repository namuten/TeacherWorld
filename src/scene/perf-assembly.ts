import type { EngineCommand, PartCatalog } from '@/contracts';

const ORIGIN = { position: [0, 0, 0] as const, rotation: [0, 0, 0, 1] as const };

/**
 * Perf harness build: `modules` copies of the gear-car chassis (13 parts each), laid out in a compact grid (16 U along X, 14 U along Z).
 * Each module has a crank driver, so the gear-train scenario animates every module at once.
 */
export function perfCommands(catalog: PartCatalog, targetParts = 60): EngineCommand[] {
  const has = (id: string) => catalog.parts.some((p) => p.id === id);
  if (!['beam-11', 'axle-8', 'axle-10', 'gear-24t', 'wheel-m', 'crank'].every(has)) return [];
  const out: EngineCommand[] = [];
  const modules = Math.max(1, Math.ceil(targetParts / 13));
  // Compact grid (QA S2: a single row pushed far cars into the fog).
  const cols = Math.ceil(Math.sqrt(modules));
  for (let m = 0; m < modules; m++) {
    const id = (s: string) => `m${m}-${s}`;
    const add = (s: string, partId: string): EngineCommand => ({ type: 'addPart', instanceId: id(s), partId, pose: ORIGIN });
    const link = (a: string, ap: string, b: string, bp: string): EngineCommand => ({ type: 'connect', male: { instance: id(a), port: ap }, female: { instance: id(b), port: bp } });
    out.push(
      add('l', 'beam-11'), add('r', 'beam-11'), add('ra', 'axle-8'), add('wg', 'gear-24t'),
      link('ra', 'shaft', 'l', 'hole-1'), link('ra', 'shaft', 'wg', 'hub'), link('ra', 'shaft', 'r', 'hole-1'),
      add('fa', 'axle-8'), link('fa', 'shaft', 'l', 'hole-11'), link('fa', 'shaft', 'r', 'hole-11'),
      add('w1', 'wheel-m'), link('ra', 'shaft', 'w1', 'hub'), add('w2', 'wheel-m'), link('ra', 'shaft', 'w2', 'hub'),
      add('w3', 'wheel-m'), link('fa', 'shaft', 'w3', 'hub'), add('w4', 'wheel-m'), link('fa', 'shaft', 'w4', 'hub'),
      add('ca', 'axle-10'), add('cg', 'gear-24t'),
      link('ca', 'shaft', 'l', 'hole-4'), link('ca', 'shaft', 'cg', 'hub'), link('ca', 'shaft', 'r', 'hole-4'),
      add('h', 'crank'), link('ca', 'shaft', 'h', 'hub'),
      { type: 'movePart', instanceId: id('l'), pose: { position: [(m % cols) * 16, 0, Math.floor(m / cols) * 14], rotation: [0, 0, 0, 1] } },
    );
  }
  return out;
}
