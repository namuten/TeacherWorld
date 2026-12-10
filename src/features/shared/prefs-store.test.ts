// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, PREFS_STORAGE_KEY, latestPosition, sanitizePrefs, usePrefsStore } from './prefs-store';

const pos = (stepId: string, at: number, extra = {}) => ({ labId: 'making', lessonSlug: 'gear-car-01', stepId, stepNumber: 3, band: 'g5-6', at, ...extra });

describe('prefs hydrate (ADR-11)', () => {
  it('validates field by field: one corrupt value keeps the others', () => {
    const out = sanitizePrefs({ fontScale: 125, highContrast: 'yes', quality: 'ultra', sound: true, unlockMethod: 'pin', unlockPin: '12a4' });
    expect(out).toEqual({ fontScale: 125, sound: true, unlockMethod: 'pin' });
  });
  it('drops invalid position entries and the old single lastPosition', () => {
    const out = sanitizePrefs({ lastPosition: { stepId: 'x' }, positions: { 'making/a': pos('s1', 1), 'making/b': { stepId: 's2' }, 'making/c': pos('s3', 2, { band: 'g9' }) } });
    expect(Object.keys(out.positions!)).toEqual(['making/a']);
    expect(out).not.toHaveProperty('lastPosition');
  });
  it('never throws on garbage', () => {
    for (const g of [null, 42, 'x', [], { positions: 'nope' }]) expect(() => sanitizePrefs(g)).not.toThrow();
  });
  it('latestPosition picks the most recent lesson', () => {
    expect(latestPosition({ 'making/a': pos('s1', 5) as never, 'making/b': pos('s2', 9) as never })?.lessonId).toBe('making/b');
    expect(latestPosition({})).toBeNull();
  });
});

describe('prefs store', () => {
  beforeEach(() => {
    localStorage.clear();
    usePrefsStore.setState({ ...DEFAULT_PREFS });
  });

  it('keeps the trial while the step is unchanged and drops it on another step', () => {
    const s = usePrefsStore.getState();
    s.setPosition('making/gear-car-01', { labId: 'making', lessonSlug: 'gear-car-01', stepId: 'exp', stepNumber: 10, band: 'g5-6' });
    usePrefsStore.getState().setPositionTrial('making/gear-car-01', 'c');
    usePrefsStore.getState().setPosition('making/gear-car-01', { labId: 'making', lessonSlug: 'gear-car-01', stepId: 'exp', stepNumber: 10, band: 'g5-6' });
    expect(usePrefsStore.getState().positions['making/gear-car-01']?.trialId).toBe('c');
    usePrefsStore.getState().setPosition('making/gear-car-01', { labId: 'making', lessonSlug: 'gear-car-01', stepId: 'explain', stepNumber: 11, band: 'g5-6' });
    expect(usePrefsStore.getState().positions['making/gear-car-01']?.trialId).toBeUndefined();
  });

  it('survives a reload and recovers from corrupt storage', async () => {
    usePrefsStore.getState().setPref('fontScale', 150);
    usePrefsStore.getState().setPref('unlockPin', '1234');
    const saved = localStorage.getItem(PREFS_STORAGE_KEY)!;
    usePrefsStore.setState({ ...DEFAULT_PREFS });
    localStorage.setItem(PREFS_STORAGE_KEY, saved);
    await usePrefsStore.persist.rehydrate();
    expect(usePrefsStore.getState().fontScale).toBe(150);
    expect(usePrefsStore.getState().unlockPin).toBe('1234');

    localStorage.setItem(PREFS_STORAGE_KEY, '{not json');
    usePrefsStore.setState({ ...DEFAULT_PREFS });
    await usePrefsStore.persist.rehydrate();
    expect(usePrefsStore.getState().fontScale).toBe(100);

    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ state: { fontScale: 999, highContrast: true }, version: 1 }));
    await usePrefsStore.persist.rehydrate();
    expect(usePrefsStore.getState().fontScale).toBe(100);
    expect(usePrefsStore.getState().highContrast).toBe(true);
  });
});
