import { useMemo } from 'react';
import { useStore } from 'zustand';
import type { StepGoal } from '@/contracts';
import type { AssemblyEngine } from '@/engine';
import { emptySnapshot } from '@/engine';
import { createStore } from 'zustand/vanilla';

const IDLE_STORE = createStore(() => emptySnapshot());

/**
 * Step loads (`loadAssembly`) share the engine's undo stack, so undo must never step back across
 * one — that would restore the previous step's build. Guard until the engine clears history on load.
 */
const STEP_BOUNDARY = 'loadAssembly';

/** Undo/redo availability from the engine store (no per-frame data). */
export function useEngineHistory(engine: AssemblyEngine | null): { canUndo: boolean; canRedo: boolean } {
  const store = engine?.store ?? IDLE_STORE;
  const canUndo = useStore(store, (s) => s.history.canUndo && s.history.undoLabel !== STEP_BOUNDARY);
  const canRedo = useStore(store, (s) => s.history.canRedo && s.history.redoLabel !== STEP_BOUNDARY);
  return { canUndo, canRedo };
}

export interface GoalProgress {
  done: number;
  total: number;
  satisfied: boolean;
}

/**
 * Progress "n/m" counts only this step's own goals (the first `stepGoalCount` results); carried
 * goals of earlier steps still gate completion via `report.satisfied`.
 */
export function goalProgressFrom(report: { satisfied: boolean; results: readonly { satisfied: boolean }[] }, stepGoalCount: number): GoalProgress {
  const own = report.results.slice(0, stepGoalCount);
  return { done: own.filter((r) => r.satisfied).length, total: own.length, satisfied: report.satisfied };
}

/** Re-validates the step goals whenever the engine revision changes. */
export function useGoalProgress(engine: AssemblyEngine | null, goals: readonly StepGoal[] | undefined, stepGoalCount = goals?.length ?? 0): GoalProgress | null {
  const store = engine?.store ?? IDLE_STORE;
  const revision = useStore(store, (s) => s.revision);
  return useMemo(() => {
    if (!engine || !goals || goals.length === 0) return null;
    try {
      return goalProgressFrom(engine.validate(goals), stepGoalCount);
    } catch {
      return null;
    }
    // revision drives re-validation
  }, [engine, goals, stepGoalCount, revision]);
}
