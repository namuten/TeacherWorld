import type { ExperimentStep } from '@/contracts';
import { createScenarioSimulation, type AssemblyEngine, type Simulation } from '@/engine';

/**
 * Creates the kinematic simulation for an experiment step + trial (A01 `createScenarioSimulation`).
 * Not built yet: `useStepSimulation` builds it once the trial assembly is loaded.
 */
export function createStepSimulation(step: ExperimentStep, trialId: string | null, engine: AssemblyEngine): Simulation | null {
  const cfg = step.simulation;
  if (!cfg) return null;
  return createScenarioSimulation(cfg.scenarioId, { engine, params: trialParams(step, trialId) });
}

/** Merge base params with a trial's overrides. */
export function trialParams(step: ExperimentStep, trialId: string | null): Record<string, number | string | boolean> {
  const sim = step.simulation;
  if (!sim) return {};
  return { ...sim.params, ...(trialId ? sim.trialParams?.[trialId] : undefined) };
}
