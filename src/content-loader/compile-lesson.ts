import type {
  AssemblyStepGoal,
  CommandError,
  EngineCommand,
  GradeBand,
  Lesson,
  PartCatalog,
  SavedAssembly,
  StepGoal,
} from '@/contracts';
import { createAssemblyEngine, type AssemblyEngine } from '@/engine';
import { compileAssembly } from './compile-assembly';
import { stepsForBand } from './queries';

/**
 * Stage 2 (L5): per-step assembly data for a lesson in one band (docs/architecture.md §4, §5 Stage 2 amendment).
 * `start` is never authored: it is derived by replaying earlier assemble steps through a real engine.
 */
export interface CompiledTrialAssembly {
  readonly trialId: string;
  readonly solution: readonly EngineCommand[];
  readonly goals: readonly StepGoal[];
  readonly stepGoalCount: number;
  /** Assembly after the trial's setupGoal is applied on top of the step start (= step start when it has none). */
  readonly setup: SavedAssembly;
}

export interface CompiledStepAssembly {
  readonly stepId: string;
  /** `observe`: an observe step with an `assembly` subject (CR-12) — start = end = the build so far. */
  readonly kind: 'assemble' | 'experiment' | 'observe';
  /** Empty for experiment and observe steps (they do not change the build lineage). */
  readonly solution: readonly EngineCommand[];
  /**
   * Goals to validate: this step's own goals first, then the carried structural goals of earlier steps
   * (QA stage2-recheck: delta-only goals could be satisfied at step start by symmetric re-binding of
   * existing parts). Completion = `validate(goals).satisfied`.
   */
  readonly goals: readonly StepGoal[];
  /** How many leading entries of `goals` belong to this step; show progress over `results.slice(0, stepGoalCount)`. */
  readonly stepGoalCount: number;
  readonly start: SavedAssembly;
  /** Assembly after the solution; equals `start` for experiment steps. */
  readonly end: SavedAssembly;
  /** One entry per trial visible in this band, in content order. */
  readonly trials: readonly CompiledTrialAssembly[];
}

export interface ReplayIssue {
  readonly stepId: string;
  readonly trialId?: string;
  readonly kind: 'command-rejected' | 'goals-unsatisfied';
  readonly reason?: CommandError;
  readonly detail?: string;
  readonly failedGoals?: readonly number[];
}

export interface CompiledLessonAssembly {
  readonly band: GradeBand;
  readonly steps: readonly CompiledStepAssembly[];
  /** Replay problems; a valid lesson has none (enforced by the golden test). */
  readonly issues: readonly ReplayIssue[];
}

export type EngineFactory = (catalog: PartCatalog) => AssemblyEngine;

const defaultFactory: EngineFactory = (catalog) => {
  let n = 0;
  // Deterministic ids so compiled output is stable across runs.
  return createAssemblyEngine({ catalog, idFactory: (prefix) => `${prefix}${++n}`, historyLimit: 1, collision: 'off' });
};

/** Bind names a structural goal refers to. */
function bindsOf(goal: StepGoal): string[] {
  switch (goal.kind) {
    case 'hasPart':
      return goal.bind ? [goal.bind] : [];
    case 'connected':
    case 'meshes':
    case 'coaxial':
      return [goal.a.bind, goal.b.bind].filter((b): b is string => !!b);
    case 'all':
    case 'any':
      return goal.goals.flatMap(bindsOf);
    default:
      return [];
  }
}

/** Goals that need a running simulation cannot be checked by a static replay. */
function isStatic(goal: StepGoal): boolean {
  if (goal.kind === 'simOutput') return false;
  if (goal.kind === 'all' || goal.kind === 'any') return goal.goals.every(isStatic);
  return true;
}

export function compileLessonAssembly(
  lesson: Lesson,
  band: GradeBand,
  catalog: PartCatalog,
  factory: EngineFactory = defaultFactory,
): CompiledLessonAssembly {
  const engine = factory(catalog);
  const issues: ReplayIssue[] = [];
  const steps: CompiledStepAssembly[] = [];
  const partOf = (id: string) => engine.store.getState().assembly.instances[id]?.partId;
  /** Structural (compiled hasPart/connected) goals of the build so far; overrides are not carried. */
  let carried: StepGoal[] = [];

  const apply = (
    goal: AssemblyStepGoal,
    override: readonly StepGoal[],
    label: string,
    where: { stepId: string; trialId?: string },
  ) => {
    const compiled = compileAssembly(goal, catalog, partOf, override);
    const own = compiled.goals;
    const structural = own.slice(0, own.length - override.length);
    const removed = new Set(goal.removeParts ?? []);
    const prior = carried.filter((g) => !bindsOf(g).some((b) => removed.has(b)));
    const goals = [...own, ...prior];
    if (compiled.solution.length > 0) {
      const res = engine.dispatch({ type: 'transaction', label, commands: compiled.solution }, { source: 'script' });
      if (!res.ok) issues.push({ ...where, kind: 'command-rejected', reason: res.reason, ...(res.detail ? { detail: res.detail } : {}) });
    }
    const report = engine.validate(goals.filter(isStatic));
    if (!report.satisfied) {
      const failedGoals = report.results.filter((r) => !r.satisfied).map((r) => r.goalIndex);
      issues.push({ ...where, kind: 'goals-unsatisfied', failedGoals });
    }
    return { solution: compiled.solution, goals, stepGoalCount: own.length, nextCarried: [...prior, ...structural] };
  };

  for (const step of stepsForBand(lesson, band)) {
    if (step.kind === 'assemble') {
      const start = engine.serialize();
      const compiled = apply(step.goal, step.goalOverride ?? [], step.id, { stepId: step.id });
      carried = compiled.nextCarried;
      steps.push({ stepId: step.id, kind: 'assemble', solution: compiled.solution, goals: compiled.goals, stepGoalCount: compiled.stepGoalCount, start, end: engine.serialize(), trials: [] });
    } else if (step.kind === 'experiment') {
      const start = engine.serialize();
      const trials: CompiledTrialAssembly[] = [];
      for (const trial of step.trials) {
        if (trial.bands && !trial.bands.includes(band)) continue;
        if (!trial.setupGoal) {
          // Every visible trial gets an entry; no setupGoal = the step start (QA stage2 blocker #1).
          trials.push({ trialId: trial.id, solution: [], goals: [], stepGoalCount: 0, setup: start });
          continue;
        }
        const compiled = apply(trial.setupGoal, [], `${step.id}/${trial.id}`, { stepId: step.id, trialId: trial.id });
        // Trial goals are not carried: trials branch and never change the lesson's build lineage.
        trials.push({ trialId: trial.id, solution: compiled.solution, goals: compiled.goals, stepGoalCount: compiled.stepGoalCount, setup: engine.serialize() });
        // Trials branch from the step start; they never change the lesson's build lineage.
        engine.dispatch({ type: 'loadAssembly', assembly: start }, { source: 'script' });
      }
      steps.push({ stepId: step.id, kind: 'experiment', solution: [], goals: [], stepGoalCount: 0, start, end: start, trials });
    } else if (step.kind === 'observe' && step.subject.type === 'assembly') {
      const start = engine.serialize();
      steps.push({ stepId: step.id, kind: 'observe', solution: [], goals: [], stepGoalCount: 0, start, end: start, trials: [] });
    }
  }
  engine.dispose();
  return { band, steps, issues };
}
