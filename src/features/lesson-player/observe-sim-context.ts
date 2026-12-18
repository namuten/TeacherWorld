import { createContext, useContext } from 'react';
import type { GText } from '@/contracts';
import type { SimStatus } from '@/engine';
import type { StepSimulationState } from './use-step-simulation';

/**
 * CR-12: an observe step's `assembly` subject driven by a simulation (toy motorcycle test drive).
 * The toggle acts like a switch: off stops where it is and on continues; after the scenario's own
 * stop limit (e.g. `crankTurns`) on starts again from the start, so the model never drives away.
 */
export type RunAction = 'run' | 'pause' | 'restart' | 'none';

/** What the run/stop toggle does next. A scenario that auto-stopped leaves `paused` without the user. */
export function nextRunAction(status: SimStatus, stoppedByUser: boolean): RunAction {
  switch (status) {
    case 'idle':
      return 'run';
    case 'running':
      return 'pause';
    case 'paused':
      return stoppedByUser ? 'run' : 'restart';
    case 'jammed':
      return 'none';
  }
}

export interface ObserveSimValue {
  sim: StepSimulationState;
  runLabel: GText | undefined;
  stopLabel: GText | undefined;
  toggle: () => void;
  backToStart: () => void;
}

export const ObserveSimContext = createContext<ObserveSimValue | null>(null);

/** Active observe-step simulation; null outside an observe `assembly` step with a simulation. */
export function useObserveSim(): ObserveSimValue | null {
  return useContext(ObserveSimContext);
}
