import { Pause, Play, RotateCcw } from 'lucide-react';
import { useMemo, useRef, type ReactNode } from 'react';
import type { ObserveStep } from '@/contracts';
import { Button, IconButton, cn, t } from '@/ui';
import { observeAssembly } from '../shared/kind';
import { ObserveSimContext, nextRunAction, useObserveSim } from './observe-sim-context';
import { usePlayer, useText } from './player-context';
import { useSessionStore } from './session-store';
import { createConfiguredSimulation } from './sim-factory';
import { useSimulationState } from './use-step-simulation';

/** Owns the simulation of an observe step's `assembly` subject (shared by the workspace and RunControls). */
export function ObserveSimProvider({ step, children }: { step: ObserveStep; children: ReactNode }) {
  const { runtime } = usePlayer();
  const engine = runtime?.engine ?? null;
  const cfg = observeAssembly(step)?.simulation;
  const created = useMemo(() => (cfg && engine ? createConfiguredSimulation(cfg, engine) : null), [cfg, engine]);
  const sim = useSimulationState(created);
  const stoppedByUser = useRef(false);
  const toggle = () => {
    switch (nextRunAction(sim.status, stoppedByUser.current)) {
      case 'run':
        stoppedByUser.current = false;
        sim.run();
        break;
      case 'pause':
        stoppedByUser.current = true;
        sim.pause();
        break;
      case 'restart':
        stoppedByUser.current = false;
        sim.reset();
        sim.run();
        break;
      case 'none':
        break;
    }
  };
  const backToStart = () => {
    stoppedByUser.current = false;
    sim.reset();
  };
  return (
    <ObserveSimContext value={{ sim, runLabel: cfg?.runLabel, stopLabel: cfg?.stopLabel, toggle, backToStart }}>{children}</ObserveSimContext>
  );
}

/** Switch on/off toggle + 「처음 자리로」 — floats over the workspace where SimControls does. */
export function RunControls({ large }: { large?: boolean }) {
  const obs = useObserveSim();
  const tx = useText();
  const locked = useSessionStore((s) => s.locked);
  if (!obs) return null;
  const { sim, runLabel, stopLabel, toggle, backToStart } = obs;
  const available = !!sim.sim && !locked;
  const running = sim.status === 'running';
  const size = large ? 'xl' : 'lg';
  const label = running ? (stopLabel ? tx(stopLabel) : t('sim.pause')) : runLabel ? tx(runLabel) : t('sim.run');
  return (
    <div role="group" aria-label={t('sim.label')} className="flex flex-wrap items-center gap-3 rounded-card border border-border-strong bg-surface/95 p-3 shadow-xl backdrop-blur present:gap-y-2 present:p-2" data-testid="run-controls">
      <div className="flex items-center gap-2 present:gap-3">
        <Button size={size} variant="primary" disabled={!available || sim.status === 'jammed'} onClick={toggle} icon={running ? <Pause aria-hidden className="size-6" /> : <Play aria-hidden className="size-6" />}>
          {label}
        </Button>
        <IconButton size={size} label={t('sim.backToStart')} disabled={!available} icon={<RotateCcw aria-hidden className="size-6" />} onClick={backToStart} />
      </div>
      <span role="status" className={cn('text-base font-semibold present:text-2xl', sim.status === 'jammed' ? 'text-danger' : 'text-ink-muted')}>
        {sim.sim ? t(`sim.status.${sim.status}`) : t('sim.unavailable')}
        {sim.warning && sim.status !== 'jammed' && <> · {t(`sim.warning.${sim.warning.kind}`)}</>}
      </span>
    </div>
  );
}
