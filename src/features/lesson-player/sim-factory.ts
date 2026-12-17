import type { ExperimentStep, SimConfig } from '@/contracts';
import { createScenarioSimulation, type AssemblyEngine, type Simulation } from '@/engine';

/**
 * Creates the kinematic simulation for a scenario config (A01 `createScenarioSimulation`): an experiment
 * step's merged trial params, or an observe `assembly` subject's `simulation` (CR-12).
 * Not built yet: the simulation hook builds it once the assembly is loaded.
 */
export function createConfiguredSimulation(cfg: Pick<SimConfig, 'scenarioId' | 'params'> | undefined, engine: AssemblyEngine): Simulation | null {
  if (!cfg) return null;
  return createScenarioSimulation(cfg.scenarioId, { engine, params: cfg.params });
}

/** Creates the simulation for an experiment step + trial. */
export function createStepSimulation(step: ExperimentStep, trialId: string | null, engine: AssemblyEngine): Simulation | null {
  const cfg = step.simulation;
  if (!cfg) return null;
  return createConfiguredSimulation({ scenarioId: cfg.scenarioId, params: trialParams(step, trialId) }, engine);
}

/** Merge base params with a trial's overrides. */
export function trialParams(step: ExperimentStep, trialId: string | null): Record<string, number | string | boolean> {
  const sim = step.simulation;
  if (!sim) return {};
  return { ...sim.params, ...(trialId ? sim.trialParams?.[trialId] : undefined) };
}
