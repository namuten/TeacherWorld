import type { AssemblyStepGoal, EngineCommand, PartCatalog, StepGoal } from '@/contracts';

/**
 * Compiles a content reference build into engine commands (solution) and tolerant goals
 * (docs/architecture.md §4). Poses are not authored: parts are added at the origin and the
 * `connect` command aligns ports. Start states (replay) come in Stage 2 with the real engine.
 */
export interface CompiledAssembly {
  readonly solution: readonly EngineCommand[];
  readonly goals: readonly StepGoal[];
}

export type PartLookup = (instanceId: string) => string | undefined;

const ORIGIN = { position: [0, 0, 0] as const, rotation: [0, 0, 0, 1] as const };

export function compileAssembly(
  goal: AssemblyStepGoal,
  catalog: PartCatalog,
  partOf: PartLookup,
  goalOverride: readonly StepGoal[] = [],
): CompiledAssembly {
  const solution: EngineCommand[] = [];
  const goals: StepGoal[] = [];
  const added = new Map(goal.addParts.map((p) => [p.instanceId, p.partId]));
  const partIdOf = (id: string) => added.get(id) ?? partOf(id);

  for (const id of goal.removeParts ?? []) solution.push({ type: 'removePart', instanceId: id });
  for (const p of goal.addParts) {
    solution.push({ type: 'addPart', instanceId: p.instanceId, partId: p.partId, pose: ORIGIN, ...(p.color ? { color: p.color } : {}) });
    goals.push({ kind: 'hasPart', bind: p.instanceId, part: { partId: p.partId } });
  }
  for (const c of goal.connections) {
    const aPart = catalog.parts.find((p) => p.id === partIdOf(c.a.instanceId));
    const aPort = aPart?.ports.find((p) => p.id === c.a.portId);
    const aIsMale = aPort?.gender === 'male';
    const male = aIsMale ? c.a : c.b;
    const female = aIsMale ? c.b : c.a;
    solution.push({
      type: 'connect',
      male: { instance: male.instanceId, port: male.portId },
      female: { instance: female.instanceId, port: female.portId },
      // CR-5: depth along the shaft and quarter-turn spin reach the engine unchanged.
      ...(c.axialOffset !== undefined ? { axialOffset: c.axialOffset } : {}),
      ...(c.orient !== undefined ? { orient: c.orient } : {}),
    });
    const end = (r: { instanceId: string; portId: string }) => ({
      bind: r.instanceId,
      part: { partId: partIdOf(r.instanceId) ?? '' },
      port: { ports: [r.portId], useSymmetry: true },
    });
    goals.push({ kind: 'connected', a: end(c.a), b: end(c.b) });
  }
  // CR-3: override goals are appended, never replace the compiled ones.
  goals.push(...goalOverride);
  return { solution, goals };
}
