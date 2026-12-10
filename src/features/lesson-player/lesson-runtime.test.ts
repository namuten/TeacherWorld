import { afterEach, describe, expect, it } from 'vitest';
import { getCatalogForLab, getLesson, loadBundledContent } from '@/content-loader';
import { createLessonRuntime, disposeLessonRuntimes, getLessonRuntime } from './lesson-runtime';

const { index } = loadBundledContent();
const lesson = getLesson(index, 'making/gear-car-01')!;
const catalog = getCatalogForLab(index, 'making')!;
const count = (rt: ReturnType<typeof createLessonRuntime>) => Object.keys(rt.engine.store.getState().assembly.instances).length;

function play(rt: ReturnType<typeof createLessonRuntime>, stepId: string) {
  for (const cmd of rt.stepPlan(stepId)!.solution) expect(rt.engine.dispatch(cmd, { source: 'script' }).ok).toBe(true);
}

describe('lesson runtime', () => {
  afterEach(() => disposeLessonRuntimes(lesson.id));

  it('loads step starts, keeps snapshots on leave and drops them on reset', () => {
    const rt = createLessonRuntime(lesson, 'g5-6', catalog);
    expect(rt.plan.issues).toEqual([]);
    expect(rt.enter('build-01')?.ok).toBe(true);
    const start = count(rt);
    play(rt, 'build-01');
    const p1 = rt.stepPlan('build-01')!;
    expect(rt.engine.validate(p1.goals).satisfied).toBe(true);
    expect(p1.stepGoalCount).toBeGreaterThan(0);
    expect(p1.stepGoalCount).toBeLessThanOrEqual(p1.goals.length);
    const built = count(rt);
    expect(built).toBeGreaterThan(start);
    rt.leave('build-01');

    rt.enter('build-02');
    expect(count(rt)).toBe(Object.keys(rt.stepPlan('build-02')!.start.instances).length);

    rt.enter('build-01');
    expect(count(rt)).toBe(built);
    rt.reset('build-01');
    expect(count(rt)).toBe(start);
    rt.engine.dispose();
  });

  it('experiment steps load trial setups', () => {
    const rt = createLessonRuntime(lesson, 'g5-6', catalog);
    const plan = rt.stepPlan('exp-gear-pair')!;
    expect(plan.kind).toBe('experiment');
    // trial a has no setupGoal → the step start, never another trial's setup (QA Stage 2 #1)
    expect(rt.enter('exp-gear-pair', 'a')?.ok).toBe(true);
    expect(rt.engine.serialize().instances.map((i) => i.partId).sort()).toEqual([...plan.start.instances].map((i) => i.partId).sort());
    expect(rt.engine.serialize().instances.some((i) => i.partId === 'gear-40')).toBe(false);
    const b = plan.trials[1]!;
    expect(rt.loadTrial('exp-gear-pair', b.trialId)?.ok).toBe(true);
    expect(count(rt)).toBe(b.start.instances.length);
    // re-entering remembers the active trial
    rt.enter('build-07');
    rt.enter('exp-gear-pair');
    expect(count(rt)).toBe(b.start.instances.length);
    rt.engine.dispose();
  });

  it('caches per lesson + band and disposes on restart', () => {
    const a = getLessonRuntime(lesson, 'g5-6', catalog);
    expect(getLessonRuntime(lesson, 'g5-6', catalog)).toBe(a);
    expect(getLessonRuntime(lesson, 'g3-4', catalog)).not.toBe(a);
    disposeLessonRuntimes(lesson.id);
    expect(getLessonRuntime(lesson, 'g5-6', catalog)).not.toBe(a);
  });
});
