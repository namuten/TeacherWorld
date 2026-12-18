import type { AssembleStep, ExperimentStep, ObserveStep } from '@/contracts';
import type { WorkspaceStepView } from '@/scene';
import type { StepAssemblyPlan } from './assembly-plan';

/**
 * Map a content step onto the scene-owned view (architecture §5 Stage 1 amendment). Camera ids are a
 * contract enum (CR-4): the assemble goal's camera, or the active trial's `setupGoal.camera` on
 * experiment steps (fallback overview). `start`/`end`/`solution` come from the compiled plan: the scene
 * uses them for resetToStepStart, showGhost and playSolution. Experiment steps use the active trial's
 * setup for both ends. Observe `assembly` steps (CR-12) show the plan start, view-only.
 */
export function toStepView(step: AssembleStep | ExperimentStep | ObserveStep, plan?: StepAssemblyPlan, trialId?: string | null): WorkspaceStepView {
  if (step.kind === 'observe') {
    // CR-12: the build so far, view-only — no tray, highlights or solution.
    const camera = step.subject.type === 'assembly' ? step.subject.camera : undefined;
    return { stepId: step.id, cameraPreset: camera ?? 'overview', tray: [], highlights: [], ...(plan ? { start: plan.start, end: plan.start, solution: [] } : {}) };
  }
  const goal = step.kind === 'assemble' ? step.goal : step.trials.find((t) => t.id === trialId)?.setupGoal;
  const counts = new Map<string, number>();
  if (step.kind === 'assemble') step.goal.addParts.forEach((p) => counts.set(p.partId, (counts.get(p.partId) ?? 0) + 1));
  return {
    stepId: step.id,
    cameraPreset: goal?.camera ?? 'overview',
    tray: [...counts].map(([partId, qty]) => ({ partId, qty })),
    highlights: goal?.highlight ?? [],
    ...(plan ? assemblyFields(plan, trialId ?? null) : {}),
  };
}

function assemblyFields(plan: StepAssemblyPlan, trialId: string | null): Pick<WorkspaceStepView, 'start' | 'end' | 'solution'> {
  if (plan.kind === 'experiment') {
    const start = plan.trials.find((t) => t.trialId === trialId)?.start ?? plan.start;
    return { start, end: start, solution: [] };
  }
  return { start: plan.start, end: plan.end, solution: plan.solution };
}
