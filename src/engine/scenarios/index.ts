/**
 * Simulation scenario registry (docs/architecture.md §4). Content references these ids via
 * `experiment.simulation.scenarioId`; the content-loader validates against SCENARIO_IDS.
 * Stage 3 adds `winch` and `cam-follower` (Leader decision: free-form KebabIds, no CR).
 */
export const SCENARIO_IDS = ['gear-train', 'vehicle', 'lever-balance', 'pulley-lift', 'frame-rigidity', 'winch', 'cam-follower'] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export function isScenarioId(id: string): id is ScenarioId {
  return (SCENARIO_IDS as readonly string[]).includes(id);
}
