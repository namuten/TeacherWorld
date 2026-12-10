import { describe, expect, it } from 'vitest';
import type { AssembleStep, ExperimentStep } from '@/contracts';
import { getCatalogForLab, getLesson, loadBundledContent } from '@/content-loader';
import { buildLessonPlan } from './assembly-plan';
import { toStepView } from './workspace-view';

const { index } = loadBundledContent();
const lesson = getLesson(index, 'making/gear-car-01')!;
const plan = buildLessonPlan(lesson, 'g5-6', getCatalogForLab(index, 'making')!);

describe('toStepView', () => {
  it('passes compiled start/end/solution for assemble steps', () => {
    const step = lesson.steps.find((s) => s.id === 'build-02') as AssembleStep;
    const p = plan.steps.get('build-02')!;
    const view = toStepView(step, p);
    expect(view.start).toBe(p.start);
    expect(view.end).toBe(p.end);
    expect(view.solution).toBe(p.solution);
    expect(view.tray?.length).toBeGreaterThan(0);
  });

  it('uses the active trial setup for experiment steps', () => {
    const step = lesson.steps.find((s) => s.id === 'exp-gear-pair') as ExperimentStep;
    const p = plan.steps.get('exp-gear-pair')!;
    const b = p.trials[1]!;
    const view = toStepView(step, p, b.trialId);
    expect(view.start).toBe(b.start);
    expect(view.end).toBe(b.start);
    expect(view.solution).toEqual([]);
  });

  it("uses the active trial's setupGoal camera on experiment steps (fallback overview)", () => {
    const step = lesson.steps.find((s) => s.id === 'exp-gear-pair') as ExperimentStep;
    const p = plan.steps.get('exp-gear-pair')!;
    for (const tr of step.trials) expect(toStepView(step, p, tr.id).cameraPreset).toBe(tr.setupGoal?.camera ?? 'overview');
    const tower = getLesson(index, 'making/stable-tower-01')!;
    const exp = tower.steps.find((s): s is ExperimentStep => s.kind === 'experiment')!;
    const withCam = exp.trials.find((t) => t.setupGoal?.camera);
    expect(withCam).toBeDefined();
    expect(toStepView(exp, undefined, withCam!.id).cameraPreset).toBe(withCam!.setupGoal!.camera);
    expect(toStepView(exp, undefined, 'missing').cameraPreset).toBe('overview');
  });

  it('omits assembly fields without a plan', () => {
    const step = lesson.steps.find((s) => s.id === 'build-02') as AssembleStep;
    expect(toStepView(step).start).toBeUndefined();
  });
});
