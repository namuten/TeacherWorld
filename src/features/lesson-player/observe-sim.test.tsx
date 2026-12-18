// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LessonStep, ObserveStep } from '@/contracts';
import { getCatalogForLab, getLesson, loadBundledContent } from '@/content-loader';
import type { SimStatus, Simulation } from '@/engine';
import { createLessonRuntime, type LessonRuntime } from './lesson-runtime';
import { ObserveSimProvider, RunControls } from './observe-sim';
import { ObserveSimContext, nextRunAction, useObserveSim, type ObserveSimValue } from './observe-sim-context';
import { PlayerContext, type PlayerContextValue } from './player-context';
import { useSessionStore } from './session-store';
import type { StepSimulationState } from './use-step-simulation';

afterEach(() => {
  cleanup();
  useSessionStore.setState({ locked: false });
});

describe('nextRunAction (CR-12 switch semantics)', () => {
  it.each([
    ['idle', false, 'run'],
    ['running', false, 'pause'],
    ['paused', true, 'run'],
    ['paused', false, 'restart'],
    ['jammed', false, 'none'],
  ] as const)('%s (stopped by user: %s) → %s', (status, byUser, action) => {
    expect(nextRunAction(status, byUser)).toBe(action);
  });
});

function renderControls(status: SimStatus) {
  const sim = { sim: {} as Simulation, status, inputs: [], outputs: null, warning: null, speed: 1 } as unknown as StepSimulationState;
  const value: ObserveSimValue = {
    sim,
    runLabel: { all: { ko: '스위치 켜기' } },
    stopLabel: { all: { ko: '스위치 끄기' } },
    toggle: () => {},
    backToStart: () => {},
  };
  const ctx = { band: 'g1-2' } as unknown as PlayerContextValue;
  const wrap = (children: ReactNode) => (
    <PlayerContext value={ctx}>
      <ObserveSimContext value={value}>{children}</ObserveSimContext>
    </PlayerContext>
  );
  return render(wrap(<RunControls />));
}

describe('RunControls', () => {
  it('shows the content run label while idle and the stop label while running', () => {
    renderControls('idle');
    expect(screen.getByRole('button', { name: '스위치 켜기' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '처음 자리로' })).toBeEnabled();
    cleanup();
    renderControls('running');
    expect(screen.getByRole('button', { name: '스위치 끄기' })).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent('움직이는 중');
  });

  it('is disabled in student mode', () => {
    useSessionStore.setState({ locked: true });
    renderControls('idle');
    expect(screen.getByRole('button', { name: '스위치 켜기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '처음 자리로' })).toBeDisabled();
  });
});

describe('ObserveSimProvider on the toy motorcycle (review focus #1, #2)', () => {
  const { index } = loadBundledContent();
  const lesson = getLesson(index, 'making/toy-motorcycle-01')!;
  const catalog = getCatalogForLab(index, 'making')!;
  const s14 = lesson.steps.find((s) => s.id === 'build-14-test-drive') as ObserveStep;
  const s13 = lesson.steps.find((s) => s.id === 'build-13-front-axle')!;

  let latest: ObserveSimValue | null = null;
  function Probe() {
    latest = useObserveSim();
    return null;
  }
  const enters: { id: string; ok: boolean; reason?: string }[] = [];
  /** Mirrors PlayerPage: useStepAssembly enters/leaves the step; the keyed provider wraps the body. */
  function Player({ step, runtime }: { step: LessonStep; runtime: LessonRuntime }) {
    useEffect(() => {
      const r = runtime.enter(step.id);
      enters.push({ id: step.id, ok: !!r?.ok, ...(r && !r.ok ? { reason: r.reason } : {}) });
      return () => runtime.leave(step.id);
    }, [runtime, step]);
    return step.kind === 'observe' ? (
      <ObserveSimProvider key={step.id} step={step}>
        <Probe />
      </ObserveSimProvider>
    ) : (
      <Probe />
    );
  }

  it('restarts after the auto-stop, continues after a manual stop, and frees the engine when leaving while driving', () => {
    const runtime = createLessonRuntime(lesson, 'g1-2', catalog);
    const wrap = (step: LessonStep) => (
      <PlayerContext value={{ index, lesson, band: 'g1-2', runtime, step } as unknown as PlayerContextValue}>
        <Player step={step} runtime={runtime} />
      </PlayerContext>
    );
    const { rerender } = render(wrap(s14));
    expect(enters.at(-1)).toEqual({ id: s14.id, ok: true });
    const sim = latest!.sim.sim!;
    expect(sim).not.toBeNull();
    const drive = (seconds: number) => act(() => { for (let t = 0; t < seconds; t += 1 / 50) sim.step(1 / 50); });

    act(() => latest!.toggle());
    expect(latest!.sim.status).toBe('running');
    drive(10);
    expect(latest!.sim.status).toBe('paused'); // auto-stop at crankTurns
    expect(sim.frame().rootOffset[0]).toBeGreaterThan(0);

    act(() => latest!.toggle()); // after the auto-stop: back to the start and drive again
    expect(sim.frame().rootOffset[0]).toBe(0);
    drive(0.5);
    expect(latest!.sim.status).toBe('running');

    act(() => latest!.toggle()); // 스위치 끄기
    expect(latest!.sim.status).toBe('paused');
    const x = sim.frame().rootOffset[0];
    act(() => latest!.toggle()); // 스위치 켜기 continues from there
    drive(0.2);
    expect(sim.frame().rootOffset[0]).toBeGreaterThan(x);

    act(() => latest!.backToStart());
    expect(latest!.sim.status).toBe('idle');
    expect(sim.frame().rootOffset[0]).toBe(0);
    expect(runtime.engine.store.getState().locked).toBe(false);

    act(() => latest!.toggle());
    expect(runtime.engine.store.getState().locked).toBe(true);
    rerender(wrap(s13)); // leave step 14 while it drives
    expect(enters.at(-1)).toEqual({ id: s13.id, ok: true });
    expect(runtime.engine.store.getState().locked).toBe(false);
    expect(Object.keys(runtime.engine.store.getState().assembly.instances).length).toBeLessThan(15); // step 13's start, not the full build
    runtime.engine.dispose();
  });
});
