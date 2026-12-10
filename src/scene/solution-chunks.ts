import type { EngineCommand } from '@/contracts';

/**
 * Groups a compiled solution (removes, all addParts, then connects) into visual chunks: each
 * connect carries the not-yet-placed parts it touches, so a part appears already in place and
 * flies in from above. Parts with no connection are placed one by one at the end.
 */
export function chunkSolution(solution: readonly EngineCommand[]): EngineCommand[][] {
  const flat = solution.flatMap((c) => (c.type === 'transaction' ? c.commands : [c]));
  const pending = new Map<string, EngineCommand>();
  const chunks: EngineCommand[][] = [];
  for (const c of flat) {
    if (c.type === 'addPart' && c.instanceId) {
      pending.set(c.instanceId, c);
      continue;
    }
    if (c.type === 'connect') {
      const chunk: EngineCommand[] = [];
      for (const id of [c.male.instance, c.female.instance]) {
        const add = pending.get(id);
        if (add) {
          chunk.push(add);
          pending.delete(id);
        }
      }
      chunks.push([...chunk, c]);
      continue;
    }
    chunks.push([c]);
  }
  for (const add of pending.values()) chunks.push([add]);
  return chunks;
}
