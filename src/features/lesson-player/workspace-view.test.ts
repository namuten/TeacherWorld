import { describe, expect, it } from 'vitest';
import type { AssembleStep, ExperimentStep, ObserveStep } from '@/contracts';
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

  it('shows the build so far for an observe assembly step (CR-12)', () => {
    const p = plan.steps.get('build-02')!;
    const observePlan = { ...p, kind: 'observe' as const, solution: [], goals: [], stepGoalCount: 0, end: p.start, trials: [] };
    const step = { id: 'look', kind: 'observe', title: { all: { ko: '봐요' } }, durationMin: 2, prompts: [], subject: { type: 'assembly', camera: 'side-left' } } as ObserveStep;
    expect(toStepView(step, observePlan)).toEqual({ stepId: 'look', cameraPreset: 'side-left', tray: [], highlights: [], start: p.start, end: p.start, solution: [] });
    const plain = { ...step, subject: { type: 'assembly' } } as ObserveStep;
    expect(toStepView(plain, observePlan).cameraPreset).toBe('overview');
  });
});
