/**
 * A02-8 (Stage 3): for every assemble step of every lesson on disk (every band), the scene gets what
 * it needs and the data path works:
 *   - resetToStepStart: the step view carries the compiled start, and reset after student edits
 *     restores exactly that start (also while the student lock is on);
 *   - playSolution: from the start, the scene's own chunking (`chunkSolution`, as playScript uses it)
 *     applies chunk by chunk as script transactions and satisfies the step goals (also under the
 *     student lock).
 */
import { describe, expect, it } from 'vitest';
import type { AssembleStep, SavedAssembly } from '@/contracts';
import { getCatalogForLab, listLessons, loadBundledContent, stepsForBand } from '@/content-loader';
import { chunkSolution } from '@/scene';
import { createLessonRuntime } from './lesson-runtime';
import { toStepView } from './workspace-view';

const { index } = loadBundledContent();
const lessons = [...index.labs.keys()].flatMap((labId) => listLessons(index, { labId, includeDrafts: true }));

/** Order-insensitive comparison of two saved assemblies. */
const norm = (a: SavedAssembly) => ({
  instances: [...a.instances].sort((x, y) => x.id.localeCompare(y.id)),
  connections: [...a.connections].sort((x, y) => x.id.localeCompare(y.id)),
});

describe('solution playback + reset across all assemble steps', () => {
  // Only labs with the `assembly` capability have a part catalog and assemble steps (Stage 5 adds
  // Insect, specimenObserve). Same scoping as content-loader golden-replay.test.
  for (const summary of lessons.filter((l) => index.labs.get(l.labId)?.capabilities.includes('assembly'))) {
    const lesson = index.lessons.get(summary.id)!;
    const catalog = getCatalogForLab(index, summary.labId)!;
    for (const band of summary.gradeBands) {
      it(`${summary.id} @ ${band}`, () => {
        const rt = createLessonRuntime(lesson, band, catalog);
        const assemble = stepsForBand(lesson, band).filter((s): s is AssembleStep => s.kind === 'assemble');
        expect(assemble.length).toBeGreaterThan(0);
        for (const step of assemble) {
          const plan = rt.stepPlan(step.id)!;
          const view = toStepView(step, plan);
          expect(view.start, step.id).toBe(plan.start);
          expect(view.solution, step.id).toBe(plan.solution);
          // A step with no build commands (e.g. "put stickers on") has nothing to animate: the
          // player hides 조립 시연 and the scene's playSolution resolves immediately.

          for (const locked of [false, true]) {
            rt.engine.setInteractionLock(locked);
            // playSolution: load start, then each scene chunk as one script transaction, goals satisfied
            rt.enter(step.id);
            chunkSolution(plan.solution).forEach((commands, i) => {
              const r = rt.engine.dispatch({ type: 'transaction', label: 'solution', commands }, { source: 'script' });
              expect(r.ok, `${step.id} chunk ${i}: ${r.ok ? '' : r.reason}`).toBe(true);
            });
            expect(rt.engine.validate(plan.goals).satisfied, `${step.id} solved`).toBe(true);
            rt.leave(step.id);
            // resetToStepStart: back to exactly the compiled start; no undo across the load
            expect(rt.reset(step.id)?.ok, `${step.id} reset`).toBe(true);
            expect(norm(rt.engine.serialize()), `${step.id} restored`).toEqual(norm(plan.start));
            expect(rt.engine.store.getState().history.canUndo).toBe(false);
            if (plan.stepGoalCount > 0) expect(rt.engine.validate(plan.goals).satisfied, `${step.id} starts unsatisfied`).toBe(false);
          }
          rt.engine.setInteractionLock(false);
        }
        rt.engine.dispose();
      });
    }
  }
});
