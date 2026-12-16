/**
 * Engine public surface (A01). Pure TypeScript: no React, DOM, three or WebGL.
 * docs/architecture.md §5, docs/simulation-contract.md §9–§11.
 */
export { createAssemblyEngine, emptySnapshot, EMPTY_ASSEMBLY } from './create-engine';
export { SCENARIO_IDS, isScenarioId, type ScenarioId } from './scenarios';
export { gearPitchRadius, gearMeshDistance, IDENTITY_QUAT } from './math';
export { createScenarioSimulation, type SimParams } from './sim/scenarios';
export { SNAP_RADIUS_MOUSE, SNAP_RADIUS_TOUCH } from './snap';
export { assemblyBounds, type Bounds } from './bounds';
export { DEMO_ASSEMBLIES } from './demo-assemblies';
export type {
  AssemblyEngine,
  AssemblyState,
  CommandResult,
  CommandSource,
  EngineEvent,
  EngineEventOf,
  EngineEventType,
  EngineOptions,
  EngineSnapshot,
  GearMesh,
  HistoryFlags,
  RotationGroup,
  SimBuildResult,
  SimDirection,
  SimFrame,
  SimVisual,
  SimInput,
  SimInputSpec,
  SimOutputs,
  SimStatus,
  SimWarning,
  Simulation,
  SnapQuery,
} from './types';
export type { CommandError } from '@/contracts';
