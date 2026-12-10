import { createContext, useContext } from 'react';
import type { ExperimentStep } from '@/contracts';
import type { StepSimulationState } from './use-step-simulation';

export interface ExperimentValue {
  step: ExperimentStep;
  trialId: string | null;
  selectTrial: (id: string) => void;
  sim: StepSimulationState;
}

export const ExperimentContext = createContext<ExperimentValue | null>(null);

/** Active experiment step state (trial + simulation); null outside an experiment step. */
export function useExperiment(): ExperimentValue | null {
  return useContext(ExperimentContext);
}
