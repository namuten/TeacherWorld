// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { SESSION_STORAGE_KEY, timerRemaining, useSessionStore } from './session-store';

describe('lesson session store (sessionStorage)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    useSessionStore.setState({ lessons: {}, locked: false });
  });

  it('reveals hints progressively up to the available count and persists to sessionStorage', () => {
    const s = useSessionStore.getState();
    expect(s.revealHint('making/x-01', 'build-01', 2)).toBe(1);
    expect(s.revealHint('making/x-01', 'build-01', 2)).toBe(2);
    expect(s.revealHint('making/x-01', 'build-01', 2)).toBe(2);
    const stored = JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY) ?? '{}') as { state: { lessons: Record<string, { hints: Record<string, number> }> } };
    expect(stored.state.lessons['making/x-01']?.hints['build-01']).toBe(2);
    s.clearLesson('making/x-01');
    expect(useSessionStore.getState().lessons['making/x-01']).toBeUndefined();
  });

  it('computes timer remaining while running and paused', () => {
    expect(timerRemaining({ durationSec: 60, endsAt: 10_000, remainingSec: 60 }, 5_000)).toBe(5);
    expect(timerRemaining({ durationSec: 60, endsAt: null, remainingSec: 42 }, 0)).toBe(42);
    expect(timerRemaining({ durationSec: 60, endsAt: 1_000, remainingSec: 60 }, 9_000)).toBe(0);
  });
});

describe('session hydrate (ADR-11)', () => {
  it('drops corrupt lesson entries and falls back for a corrupt timer / lock', async () => {
    const { sanitizeSession } = await import('./session-store');
    const good = { hints: { a: 1 }, quizIndex: {}, revealed: {}, solution: {} };
    const out = sanitizeSession({ lessons: { 'making/a': good, 'making/b': { hints: 'x' } }, locked: 'yes', timer: { durationSec: -1 } });
    expect(Object.keys(out.lessons!)).toEqual(['making/a']);
    expect(out).not.toHaveProperty('locked');
    expect(out).not.toHaveProperty('timer');
    for (const g of [null, 1, 'x', { lessons: 3 }]) expect(() => sanitizeSession(g)).not.toThrow();
  });
});
