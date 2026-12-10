import { Pause, Play, RotateCcw, Wand2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { ExperimentContext, useExperiment } from './experiment-context';
import type { ExperimentStep } from '@/contracts';
import { Button, IconButton, SegmentedControl, cn, t } from '@/ui';
import { forBand, usePlayer, useText } from './player-context';
import { useSessionStore } from './session-store';
import { usePrefsStore } from '../shared/prefs-store';
import { EnergyBar } from './EnergyBar';
import { valueFromOutputs } from './sim-record';
import { trialSetup } from './trial-setup';
import { useStepSimulation } from './use-step-simulation';


/** Owns the active trial + simulation for an experiment step (shared by controls and record table). */
export function ExperimentProvider({ step, children }: { step: ExperimentStep; children: ReactNode }) {
  const { lesson, band, runtime } = usePlayer();
  const trials = forBand(step.trials, band);
  const stored = useSessionStore((s) => s.lessons[lesson.id]?.activeTrial?.[step.id]);
  const setActiveTrial = useSessionStore((s) => s.setActiveTrial);
  const setPositionTrial = usePrefsStore((s) => s.setPositionTrial);
  const trialId = trials.find((x) => x.id === stored)?.id ?? trials[0]?.id ?? null;
  const sim = useStepSimulation(step, trialId);
  const selectTrial = (id: string) => {
    if (id === trialId) return;
    sim.stop(); // releases the engine's simulation lock so the trial assembly can load
    setActiveTrial(lesson.id, step.id, id);
    setPositionTrial(lesson.id, id);
    runtime?.loadTrial(step.id, id);
  };
  return <ExperimentContext value={{ step, trialId, selectTrial, sim }}>{children}</ExperimentContext>;
}

const SPEEDS = [0.1, 0.25, 0.5, 1, 1.5, 2];
const RATING = [1, 2, 3, 4, 5];

/** Run / pause / reset, speed 0.1–2, inputs and trial picker — floats over the workspace. */
export function SimControls({ large }: { large?: boolean }) {
  const exp = useExperiment();
  const { band } = usePlayer();
  const tx = useText();
  const locked = useSessionStore((s) => s.locked);
  if (!exp) return null;
  const { step, trialId, selectTrial, sim } = exp;
  const trials = forBand(step.trials, band);
  const available = !!sim.sim && !locked;
  const running = sim.status === 'running';
  const size = large ? 'xl' : 'lg';
  const compact = large && trials.length > 2;
  // Presentation: tighter padding/row gap so the bar stays above the car on 1366×768 at 150% too,
  // where it wraps to two rows (Stage 6: Firefox fullscreen at 1366 ended at 368px, limit 360).
  return (
    <div role="group" aria-label={t('sim.label')} className="flex flex-wrap items-center gap-3 rounded-card border border-border-strong bg-surface/95 p-3 shadow-xl backdrop-blur present:gap-y-2 present:p-2" data-testid="sim-controls">
      {trials.length > 1 &&
        (compact ? (
          // Presentation with 3+ trials: letter buttons + the selected trial's name, so the bar stays one
          // short row and the 3D view stays visible at 150% (QA Stage 4 minor).
          <div className="flex items-center gap-3">
            <SegmentedControl
              label={t('sim.trial')}
              value={trialId ?? undefined}
              onChange={selectTrial}
              options={trials.map((tr, i) => ({ value: tr.id, label: String.fromCharCode(65 + i), ariaLabel: tx(tr.label), disabled: locked }))}
            />
            <span className="max-w-[16em] font-bold break-keep present:text-2xl" data-testid="trial-name">
              {tx(trials.find((tr) => tr.id === trialId)?.label ?? trials[0]!.label)}
            </span>
          </div>
        ) : (
          <SegmentedControl label={t('sim.trial')} value={trialId ?? undefined} onChange={selectTrial} options={trials.map((tr) => ({ value: tr.id, label: tx(tr.label), disabled: locked }))} />
        ))}
      <div className="flex items-center gap-2 present:gap-3">
        <Button size={size} variant="primary" disabled={!available} onClick={running ? sim.pause : sim.run} icon={running ? <Pause aria-hidden className="size-6" /> : <Play aria-hidden className="size-6" />}>
          {running ? t('sim.pause') : t('sim.run')}
        </Button>
        <IconButton size={size} label={t('sim.reset')} disabled={!available} icon={<RotateCcw aria-hidden className="size-6" />} onClick={sim.reset} />
      </div>
      <label className="flex items-center gap-2 text-lg font-semibold present:text-2xl">
        <span>{t('sim.speed')}</span>
        <select
          className="min-h-12 rounded-ui border-2 border-border-strong bg-surface px-3 text-lg present:min-h-14 present:text-2xl"
          value={sim.speed}
          disabled={!available}
          onChange={(e) => sim.setSpeed(Number(e.target.value))}
        >
          {SPEEDS.map((x) => (
            <option key={x} value={x}>
              {t('sim.speedValue', { x })}
            </option>
          ))}
        </select>
      </label>
      {sim.inputs.map((inp) => (
        <label key={inp.id} className="flex items-center gap-2 text-lg font-semibold present:text-2xl">
          <span>{t('sim.input')}</span>
          <input
            type="range"
            className="h-12 w-40 accent-(--color-accent)"
            min={inp.min}
            max={inp.max}
            step={inp.step}
            value={inp.value}
            disabled={!available}
            onChange={(e) => sim.setInput(inp.id, Number(e.target.value))}
          />
        </label>
      ))}
      <span role="status" className={cn('text-base font-semibold present:text-2xl', sim.status === 'jammed' ? 'text-danger' : 'text-ink-muted')}>
        {sim.sim ? t(`sim.status.${sim.status}`) : t('sim.unavailable')}
        {sim.warning && sim.status !== 'jammed' && <> · {t(`sim.warning.${sim.warning.kind}`)}</>}
      </span>
      <EnergyBar outputs={sim.outputs} />
    </div>
  );
}

/** Class record table: trials × dependent variables. Teacher enters values; sim can prefill. */
export function RecordTable() {
  const exp = useExperiment();
  const { lesson, band } = usePlayer();
  const tx = useText();
  const records = useSessionStore((s) => s.lessons[lesson.id]?.records);
  const setRecord = useSessionStore((s) => s.setRecord);
  const clearRow = useSessionStore((s) => s.clearRecordRow);
  const locked = useSessionStore((s) => s.locked);
  if (!exp || !exp.step.recordTable) return null;
  const { step, trialId, sim } = exp;
  const trials = forBand(step.trials, band);
  const vars = forBand(step.variables.dependent, band);
  const fill = (rowKey: string) => {
    for (const v of vars) {
      const value = valueFromOutputs(v, sim.outputs);
      if (value !== undefined) setRecord(lesson.id, rowKey, v.id, value);
    }
  };
  return (
    <section className="flex flex-col gap-2" aria-labelledby="record-h" data-testid="record-table">
      <h3 id="record-h" className="text-lg font-bold">{t('record.title')}</h3>
      {/* Stacked per-trial cards: the side panel is ~21rem, too narrow for a trials × variables grid. */}
      <ol className="flex flex-col gap-2">
        {trials.map((tr) => {
          const rowKey = `${step.id}:${tr.id}`;
          const row = records?.[rowKey] ?? {};
          const name = tx(tr.label);
          return (
            <li key={tr.id} className={cn('rounded-ui border border-border p-3', tr.id === trialId && 'border-accent bg-accent-soft')} data-testid="record-row">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 pt-2">
                  <p className="font-bold break-keep">{name}</p>
                  {trialSetup(step, tr.id, band).map((e) => (
                    <p key={e.variableId} className="text-sm text-ink-muted break-keep">
                      {e.label}: {e.value}
                    </p>
                  ))}
                </div>
                <IconButton label={`${name} · ${t('record.clear')}`} variant="ghost" disabled={locked} icon={<X aria-hidden className="size-5" />} onClick={() => clearRow(lesson.id, rowKey)} />
              </div>
              <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_minmax(7rem,9rem)] items-center gap-x-3 gap-y-2">
                {vars.map((v) => {
                  const label = `${name} · ${tx(v.label)}`;
                  return (
                    <div key={v.id} className="contents">
                      <dt className="text-base break-keep">
                        {tx(v.label)}
                        {v.unit && <span className="text-ink-muted"> ({v.unit})</span>}
                      </dt>
                      <dd>
                        {v.kind === 'rating' && !v.values?.length ? (
                          <select
                            aria-label={label}
                            disabled={locked}
                            className="min-h-11 w-full rounded-md border border-border-strong bg-surface px-2 disabled:opacity-60"
                            value={String(row[v.id] ?? '')}
                            onChange={(e) => setRecord(lesson.id, rowKey, v.id, e.target.value === '' ? null : Number(e.target.value))}
                          >
                            <option value="">{t('record.choose')}</option>
                            {RATING.map((n) => (
                              <option key={n} value={n}>
                                {t('record.rating', { n })}
                              </option>
                            ))}
                          </select>
                        ) : v.values && v.values.length > 0 ? (
                          <select
                            aria-label={label}
                            disabled={locked}
                            className="min-h-11 w-full rounded-md border border-border-strong bg-surface px-2 disabled:opacity-60"
                            value={String(row[v.id] ?? '')}
                            onChange={(e) => setRecord(lesson.id, rowKey, v.id, e.target.value || null)}
                          >
                            <option value="">{t('record.choose')}</option>
                            {v.values.map((o) => (
                              <option key={o.id} value={o.id}>
                                {tx(o.label)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="number"
                            inputMode={v.kind === 'count' ? 'numeric' : 'decimal'}
                            min={v.kind === 'count' ? 0 : undefined}
                            step={v.kind === 'count' ? 1 : 'any'}
                            aria-label={label}
                            disabled={locked}
                            className="tabular min-h-11 w-full rounded-md border border-border-strong bg-surface px-2 disabled:opacity-60"
                            value={row[v.id] ?? ''}
                            onChange={(e) => setRecord(lesson.id, rowKey, v.id, e.target.value === '' ? null : Number(e.target.value))}
                          />
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </li>
          );
        })}
      </ol>
      {trialId && (
        <Button variant="secondary" className="self-start" disabled={locked || !sim.outputs} onClick={() => fill(`${step.id}:${trialId}`)} icon={<Wand2 aria-hidden className="size-5" />}>
          {t('record.fromSim')}
        </Button>
      )}
    </section>
  );
}
