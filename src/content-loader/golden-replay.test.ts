/**
 * L5 golden test (docs/architecture.md §4): every bundled lesson, in every band it supports,
 * replays through the real engine and satisfies its compiled goals after each step.
 * Auto-skips while the engine is still the Stage 1 stub (A01-3 not landed).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ExperimentStep, Variable } from '@/contracts';
import { createAssemblyEngine, createScenarioSimulation, SCENARIO_IDS, type SimOutputs } from '@/engine';
import { buildContentIndex } from './load';
import { compileLessonAssembly } from './compile-lesson';
import { getCatalogForLab } from './queries';

const root = resolve('content');
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.json') ? [p] : [];
  });
const files = Object.fromEntries(walk(root).map((f) => [relative(resolve(root, '..'), f), JSON.parse(readFileSync(f, 'utf8')) as unknown]));
const { index } = buildContentIndex({ files }, { knownScenarioIds: SCENARIO_IDS });

function engineIsStub(): boolean {
  const catalog = [...index.catalogs.values()][0];
  const part = catalog?.parts[0];
  if (!catalog || !part) return true;
  const res = createAssemblyEngine({ catalog }).dispatch({
    type: 'addPart',
    partId: part.id,
    pose: { position: [0, 0, 0], rotation: [0, 0, 0, 1] },
  });
  return !res.ok && (res.detail ?? '').includes('stub');
}

// Only labs with the assembly capability are replayed; other labs (e.g. Insect, specimenObserve) have no catalog.
const hasAssembly = (labId: string) => index.labs.get(labId)?.capabilities.includes('assembly') ?? false;
const cases = [...index.lessons.values()]
  .filter((lesson) => hasAssembly(lesson.labId))
  .flatMap((lesson) => lesson.gradeBands.map((band) => ({ lesson, band })));

describe.skipIf(engineIsStub())('golden replay (content × engine)', () => {
  it.each(cases.map((c) => [`${c.lesson.id} @ ${c.band}`, c] as const))('%s replays with no issues', (_name, { lesson, band }) => {
    const catalog = getCatalogForLab(index, lesson.labId);
    expect(catalog, `catalog for ${lesson.labId}`).toBeDefined();
    if (!catalog) return;
    const compiled = compileLessonAssembly(lesson, band, catalog);
    expect(compiled.issues).toEqual([]);
    expect(compiled.steps.some((s) => s.kind === 'assemble')).toBe(true);
  });

  // QA stage2-recheck: a step that adds parts or connections must not be complete before the student builds anything.
  it.each(cases.map((c) => [`${c.lesson.id} @ ${c.band}`, c] as const))('%s: assemble steps start unsatisfied and end satisfied', (_name, { lesson, band }) => {
    const catalog = getCatalogForLab(index, lesson.labId)!;
    const compiled = compileLessonAssembly(lesson, band, catalog);
    for (const step of lesson.steps) {
      if (step.kind !== 'assemble' || (step.bands && !step.bands.includes(band))) continue;
      const entry = compiled.steps.find((s) => s.stepId === step.id)!;
      const goals = entry.goals.filter((g) => g.kind !== 'simOutput');
      const at = (a: typeof entry.start) => createAssemblyEngine({ catalog, initial: a, collision: 'off' }).validate(goals);
      expect(at(entry.end).satisfied, `${step.id} end`).toBe(true);
      if (step.goal.addParts.length || step.goal.connections.length) {
        const startReport = at(entry.start);
        expect(startReport.satisfied, `${step.id} start`).toBe(false);
        // The step's own goals must not all be met at the start either (progress shown to the class).
        expect(startReport.results.slice(0, entry.stepGoalCount).every((r) => r.satisfied), `${step.id} own goals at start`).toBe(false);
      }
    }
  });

  // QA stage2 blocker #1: every band-visible trial has an entry; one without a setupGoal starts at the step start.
  it.each(cases.map((c) => [`${c.lesson.id} @ ${c.band}`, c] as const))('%s: every visible trial has a setup', (_name, { lesson, band }) => {
    const catalog = getCatalogForLab(index, lesson.labId)!;
    const compiled = compileLessonAssembly(lesson, band, catalog);
    for (const step of lesson.steps) {
      if (step.kind !== 'experiment' || (step.bands && !step.bands.includes(band))) continue;
      const entry = compiled.steps.find((s) => s.stepId === step.id)!;
      const visible = step.trials.filter((t) => !t.bands || t.bands.includes(band));
      expect(entry.trials.map((t) => t.trialId)).toEqual(visible.map((t) => t.id));
      for (const t of visible) if (!t.setupGoal) expect(entry.trials.find((x) => x.trialId === t.id)!.setup).toEqual(entry.start);
    }
  });

  // Simulated experiments: each trial's simulation reproduces the authored expected value (CR-6 mapping).
  it.each(cases.map((c) => [`${c.lesson.id} @ ${c.band}`, c] as const))('%s: simulation matches expected observations', (_name, { lesson, band }) => {
    const catalog = getCatalogForLab(index, lesson.labId)!;
    const compiled = compileLessonAssembly(lesson, band, catalog);
    let checked = 0;
    for (const step of lesson.steps) {
      if (step.kind !== 'experiment' || !step.simulation || (step.bands && !step.bands.includes(band))) continue;
      const entry = compiled.steps.find((s) => s.stepId === step.id)!;
      const vars = new Map(step.variables.dependent.map((v) => [v.id, v]));
      for (const trial of entry.trials) {
        const content = step.trials.find((t) => t.id === trial.trialId)!;
        const outputs = simulate(step, trial.trialId, trial.setup, catalog);
        for (const exp of content.expected) {
          const v = vars.get(exp.variableId);
          if (!v?.simOutput || exp.value === undefined || (v.bands && !v.bands.includes(band))) continue;
          const got = mapOutput(v, outputs);
          if (typeof exp.value === 'number') {
            // Compare what the record table shows (3 decimals) against the authored value ± tolerance.
            const shown = Math.round(Number(got) * 1000) / 1000;
            const tol = (exp.tolerance ?? 0) + 1e-9;
            expect(Math.abs(shown - exp.value), `${step.id}/${trial.trialId}/${v.id}: shown ${shown}, expected ${exp.value} ±${exp.tolerance ?? 0}`).toBeLessThanOrEqual(tol);
          }
          else expect(got, `${step.id}/${trial.trialId}/${v.id}`).toBe(exp.value);
          checked++;
        }
      }
    }
    const simulated = lesson.steps.some(
      (s) => s.kind === 'experiment' && !!s.simulation && (!s.bands || s.bands.includes(band)) && s.variables.dependent.some((v) => v.simOutput),
    );
    if (simulated) expect(checked, 'simulated observations checked').toBeGreaterThan(0);
  });
});

function simulate(step: ExperimentStep, trialId: string, setup: Parameters<typeof createAssemblyEngine>[0]['initial'], catalog: Parameters<typeof createAssemblyEngine>[0]['catalog']): SimOutputs {
  const engine = createAssemblyEngine({ catalog, initial: setup, collision: 'off' });
  const cfg = step.simulation!;
  const sim = createScenarioSimulation(cfg.scenarioId, { engine, params: { ...cfg.params, ...cfg.trialParams?.[trialId] } });
  const built = sim.build(engine.store.getState().assembly, catalog, []);
  expect(built, `${step.id}/${trialId} sim build`).toEqual({ ok: true });
  sim.start();
  for (let i = 0; i < 10; i++) sim.step(1 / 20);
  return sim.outputs();
}

/** Mirrors the CR-6 semantics (features/lesson-player/sim-record.ts) for the keys exemplar content uses. */
function mapOutput(v: Variable, o: SimOutputs): number | string | undefined {
  const map = v.simOutput!;
  const raw = o.scalars?.[map.key] ?? (map.key === 'ratio' ? o.ratio : undefined);
  if (raw === undefined || typeof raw === 'string') return raw;
  if (map.transform === 'signToSameOpposite') return raw < 0 ? 'opposite' : 'same';
  if (map.transform === 'abs') return Math.abs(raw);
  return raw;
}

describe('golden replay setup', () => {
  it('finds bundled lessons to replay', () => {
    expect(cases.length).toBeGreaterThan(0);
  });
});
