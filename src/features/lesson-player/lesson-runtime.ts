import type { GradeBand, Lesson, PartCatalog, SavedAssembly } from '@/contracts';
import { createAssemblyEngine, type AssemblyEngine, type CommandResult } from '@/engine';
import { buildLessonPlan, type LessonAssemblyPlan, type StepAssemblyPlan } from './assembly-plan';

/**
 * One engine per lesson session (Stage 2 brief). Entering a 3D step loads its start assembly, or
 * the snapshot left when the teacher last moved away from that step; reset always loads `start`.
 * Snapshots live in memory for the page session.
 */
export interface LessonRuntime {
  readonly engine: AssemblyEngine;
  readonly plan: LessonAssemblyPlan;
  readonly catalog: PartCatalog;
  /**
   * Load the step's assembly: the snapshot left on an assemble step, else its start. Experiment
   * steps load the setup of `trialId` (the step start when that trial has no entry).
   */
  enter(stepId: string, trialId?: string): CommandResult | null;
  /** Remember the current assembly for `stepId` (called when leaving the step). */
  leave(stepId: string): void;
  /** Load the step's start assembly and forget its snapshot. */
  reset(stepId: string): CommandResult | null;
  /** Load a trial's start assembly (experiment steps). */
  loadTrial(stepId: string, trialId: string): CommandResult | null;
  stepPlan(stepId: string): StepAssemblyPlan | undefined;
}

const runtimes = new Map<string, LessonRuntime>();

function load(engine: AssemblyEngine, assembly: SavedAssembly): CommandResult {
  return engine.dispatch({ type: 'loadAssembly', assembly }, { source: 'teacher' });
}

export function createLessonRuntime(lesson: Lesson, band: GradeBand, catalog: PartCatalog): LessonRuntime {
  const engine = createAssemblyEngine({ catalog });
  const plan = buildLessonPlan(lesson, band, catalog);
  const steps = plan.steps;
  const snapshots = new Map<string, SavedAssembly>();
  const activeTrial = new Map<string, string>();
  // A trial without its own entry runs on the step start (never another trial's setup).
  const trialStart = (p: StepAssemblyPlan, trialId: string | undefined) => p.trials.find((x) => x.trialId === trialId)?.start ?? p.start;
  return {
    engine,
    plan,
    catalog,
    stepPlan: (id) => steps.get(id),
    enter(stepId, trialId) {
      const p = steps.get(stepId);
      if (!p) return null;
      if (p.kind === 'experiment') return load(engine, trialStart(p, trialId ?? activeTrial.get(stepId)));
      return load(engine, snapshots.get(stepId) ?? p.start);
    },
    leave(stepId) {
      if (steps.get(stepId)?.kind === 'assemble') snapshots.set(stepId, engine.serialize());
    },
    reset(stepId) {
      const p = steps.get(stepId);
      if (!p) return null;
      snapshots.delete(stepId);
      if (p.kind === 'experiment') return load(engine, trialStart(p, activeTrial.get(stepId)));
      return load(engine, p.start);
    },
    loadTrial(stepId, trialId) {
      const p = steps.get(stepId);
      if (!p) return null;
      activeTrial.set(stepId, trialId);
      return load(engine, trialStart(p, trialId));
    },
  };
}

/** Cached runtime per lesson + band (+ catalog identity). */
export function getLessonRuntime(lesson: Lesson, band: GradeBand, catalog: PartCatalog): LessonRuntime {
  const key = `${lesson.id}|${band}`;
  const hit = runtimes.get(key);
  if (hit && hit.catalog === catalog) return hit;
  hit?.engine.dispose();
  const rt = createLessonRuntime(lesson, band, catalog);
  runtimes.set(key, rt);
  return rt;
}

/** Drop a lesson's runtimes (teacher "수업 다시 시작"). */
export function disposeLessonRuntimes(lessonId: string): void {
  for (const [key, rt] of runtimes) {
    if (key.startsWith(`${lessonId}|`)) {
      rt.engine.dispose();
      runtimes.delete(key);
    }
  }
}
