import type { EngineCommand, GradeBand, Lesson, PartCatalog, SavedAssembly, StepGoal } from '@/contracts';
import { compileLessonAssembly, type ReplayIssue } from '@/content-loader';

/**
 * Per-step assembly plan, from the Leader's `compileLessonAssembly(lesson, band, catalog)`.
 * `start` is derived by replaying earlier assemble steps; a trial's `start` is its setup assembly.
 */
export interface TrialAssemblyPlan {
  readonly trialId: string;
  readonly start: SavedAssembly;
  readonly solution: readonly EngineCommand[];
}
export interface StepAssemblyPlan {
  readonly stepId: string;
  /** `observe`: an observe step with an `assembly` subject (CR-12); start = end, no solution. */
  readonly kind: 'assemble' | 'experiment' | 'observe';
  readonly solution: readonly EngineCommand[];
  readonly goals: readonly StepGoal[];
  /** Leading entries of `goals` that belong to this step (the rest are carried from earlier steps). */
  readonly stepGoalCount: number;
  readonly start: SavedAssembly;
  /** Assembly after the solution (ghost); equals `start` for experiment steps. */
  readonly end: SavedAssembly;
  readonly trials: readonly TrialAssemblyPlan[];
}
export interface LessonAssemblyPlan {
  readonly steps: ReadonlyMap<string, StepAssemblyPlan>;
  readonly issues: readonly ReplayIssue[];
}

export function buildLessonPlan(lesson: Lesson, band: GradeBand, catalog: PartCatalog): LessonAssemblyPlan {
  const compiled = compileLessonAssembly(lesson, band, catalog);
  const steps = new Map<string, StepAssemblyPlan>();
  for (const s of compiled.steps) {
    steps.set(s.stepId, {
      stepId: s.stepId,
      kind: s.kind,
      solution: s.solution,
      goals: s.goals,
      stepGoalCount: s.stepGoalCount,
      start: s.start,
      end: s.end,
      trials: s.trials.map((t) => ({ trialId: t.trialId, start: t.setup, solution: t.solution })),
    });
  }
  return { steps, issues: compiled.issues };
}
