// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { ExperimentStep } from '@/contracts';
import { getCatalogForLab, getLesson, loadBundledContent } from '@/content-loader';
import { createLessonRuntime } from './lesson-runtime';
import { PlayerContext, type PlayerContextValue } from './player-context';
import { useStepSimulation } from './use-step-simulation';

const { index } = loadBundledContent();
const lesson = getLesson(index, 'making/gear-car-01')!;
const catalog = getCatalogForLab(index, 'making')!;
const step = lesson.steps.find((s): s is ExperimentStep => s.id === 'exp-gear-pair')!;

describe('useStepSimulation', () => {
  it('builds the scenario on the trial assembly and runs within the 0.1–2 speed range', () => {
    const runtime = createLessonRuntime(lesson, 'g5-6', catalog);
    runtime.enter(step.id);
    const ctx = { index, lesson, band: 'g5-6', runtime } as unknown as PlayerContextValue;
    const wrapper = ({ children }: { children: ReactNode }) => <PlayerContext value={ctx}>{children}</PlayerContext>;
    const { result, unmount } = renderHook(() => useStepSimulation(step, 'a'), { wrapper });
    expect(result.current.sim).not.toBeNull();
    expect(result.current.inputs.length).toBeGreaterThan(0);
    act(() => result.current.setSpeed(5));
    expect(result.current.speed).toBe(2);
    act(() => result.current.setSpeed(0));
    expect(result.current.speed).toBe(0.1);
    act(() => result.current.run());
    expect(result.current.status).toBe('running');
    // the running simulation locks assembly edits
    expect(runtime.engine.store.getState().locked).toBe(true);
    act(() => result.current.pause());
    expect(result.current.status).toBe('paused');
    // "처음으로" returns to idle and unlocks the engine (QA Stage 2 #6)
    act(() => result.current.reset());
    expect(result.current.status).toBe('idle');
    expect(runtime.engine.store.getState().locked).toBe(false);
    unmount();
    runtime.engine.dispose();
  });
});
