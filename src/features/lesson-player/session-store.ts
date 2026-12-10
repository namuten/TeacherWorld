import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * In-class lesson session (sessionStorage `tw:session:v1`, ADR-11): survives an accidental F5,
 * cleared when the tab closes or the teacher restarts the lesson. No per-student data.
 */
export interface LessonSession {
  /** Revealed hint count per step id. */
  hints: Record<string, number>;
  /** Current quiz item index per quiz step id. */
  quizIndex: Record<string, number>;
  /** Revealed flags: `<stepId>:<itemId>` for quiz items, `<stepId>:expected` for experiments. */
  revealed: Record<string, boolean>;
  /** Solution ghost shown per step id. */
  solution: Record<string, boolean>;
  /** Experiment record table: `<stepId>:<trialId>` → variableId → value. */
  records?: Record<string, Record<string, string | number>>;
  /** Selected trial per experiment step id. */
  activeTrial?: Record<string, string>;
}

export interface TimerState {
  durationSec: number;
  /** Epoch ms when the countdown ends; null when paused/idle. */
  endsAt: number | null;
  /** Remaining seconds while paused. */
  remainingSec: number;
}

const LessonSessionSchema = z.object({
  hints: z.record(z.string(), z.number().int().nonnegative()),
  quizIndex: z.record(z.string(), z.number().int().nonnegative()),
  revealed: z.record(z.string(), z.boolean()),
  solution: z.record(z.string(), z.boolean()),
  records: z.record(z.string(), z.record(z.string(), z.union([z.string(), z.number()]))).optional(),
  activeTrial: z.record(z.string(), z.string()).optional(),
});
const TimerSchema = z.object({ durationSec: z.number().int().positive(), endsAt: z.number().nullable(), remainingSec: z.number().int().nonnegative() });

/**
 * Hydrate (ADR-11): validate each part on its own; a corrupt lesson entry is dropped, a corrupt
 * timer/lock falls back to its default. Never throws.
 */
export function sanitizeSession(persisted: unknown): Partial<Pick<SessionState, 'lessons' | 'locked' | 'timer'>> {
  if (!persisted || typeof persisted !== 'object') return {};
  const raw = persisted as Record<string, unknown>;
  const out: Partial<Pick<SessionState, 'lessons' | 'locked' | 'timer'>> = {};
  if (raw.lessons && typeof raw.lessons === 'object') {
    out.lessons = Object.fromEntries(
      Object.entries(raw.lessons as Record<string, unknown>).flatMap(([id, v]) => {
        const p = LessonSessionSchema.safeParse(v);
        return p.success ? [[id, p.data]] : [];
      }),
    );
  }
  if (typeof raw.locked === 'boolean') out.locked = raw.locked;
  const timer = TimerSchema.safeParse(raw.timer);
  if (timer.success) out.timer = timer.data;
  return out;
}

const EMPTY: LessonSession = { hints: {}, quizIndex: {}, revealed: {}, solution: {}, records: {}, activeTrial: {} };

interface SessionState {
  lessons: Record<string, LessonSession>;
  locked: boolean;
  timer: TimerState;
  revealHint: (lessonId: string, stepId: string, max: number) => number;
  setQuizIndex: (lessonId: string, stepId: string, i: number) => void;
  toggleReveal: (lessonId: string, key: string) => void;
  /** Set several revealed flags at once (hotspots: reveal all / hide all). */
  setReveals: (lessonId: string, keys: readonly string[], on: boolean) => void;
  setSolution: (lessonId: string, stepId: string, on: boolean) => void;
  clearLesson: (lessonId: string) => void;
  setRecord: (lessonId: string, rowKey: string, variableId: string, value: string | number | null) => void;
  clearRecordRow: (lessonId: string, rowKey: string) => void;
  setActiveTrial: (lessonId: string, stepId: string, trialId: string) => void;
  setLocked: (locked: boolean) => void;
  startTimer: (durationSec: number) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: () => void;
}

const patch = (s: SessionState, lessonId: string, fn: (l: LessonSession) => Partial<LessonSession>) => {
  const cur = s.lessons[lessonId] ?? EMPTY;
  return { lessons: { ...s.lessons, [lessonId]: { ...cur, ...fn(cur) } } };
};

export const SESSION_STORAGE_KEY = 'tw:session:v1';
const IDLE_TIMER: TimerState = { durationSec: 180, endsAt: null, remainingSec: 180 };

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      lessons: {},
      locked: false,
      timer: IDLE_TIMER,
      revealHint: (lessonId, stepId, max) => {
        const cur = get().lessons[lessonId]?.hints[stepId] ?? 0;
        const next = Math.min(cur + 1, max);
        if (next !== cur) set((s) => patch(s, lessonId, (l) => ({ hints: { ...l.hints, [stepId]: next } })));
        return next;
      },
      setQuizIndex: (lessonId, stepId, i) => set((s) => patch(s, lessonId, (l) => ({ quizIndex: { ...l.quizIndex, [stepId]: i } }))),
      toggleReveal: (lessonId, key) => set((s) => patch(s, lessonId, (l) => ({ revealed: { ...l.revealed, [key]: !l.revealed[key] } }))),
      setReveals: (lessonId, keys, on) =>
        set((s) => patch(s, lessonId, (l) => ({ revealed: { ...l.revealed, ...Object.fromEntries(keys.map((k) => [k, on])) } }))),
      setSolution: (lessonId, stepId, on) => set((s) => patch(s, lessonId, (l) => ({ solution: { ...l.solution, [stepId]: on } }))),
      setRecord: (lessonId, rowKey, variableId, value) =>
        set((s) =>
          patch(s, lessonId, (l) => {
            const row = { ...(l.records?.[rowKey] ?? {}) };
            if (value === null || value === '') delete row[variableId];
            else row[variableId] = value;
            return { records: { ...(l.records ?? {}), [rowKey]: row } };
          }),
        ),
      clearRecordRow: (lessonId, rowKey) =>
        set((s) =>
          patch(s, lessonId, (l) => {
            const { [rowKey]: _row, ...rest } = l.records ?? {};
            return { records: rest };
          }),
        ),
      setActiveTrial: (lessonId, stepId, trialId) => set((s) => patch(s, lessonId, (l) => ({ activeTrial: { ...(l.activeTrial ?? {}), [stepId]: trialId } }))),
      clearLesson: (lessonId) =>
        set((s) => {
          const { [lessonId]: _removed, ...rest } = s.lessons;
          return { lessons: rest };
        }),
      setLocked: (locked) => set({ locked }),
      startTimer: (durationSec) => set({ timer: { durationSec, endsAt: Date.now() + durationSec * 1000, remainingSec: durationSec } }),
      pauseTimer: () =>
        set(({ timer }) =>
          timer.endsAt === null ? {} : { timer: { ...timer, endsAt: null, remainingSec: Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)) } },
        ),
      resumeTimer: () =>
        set(({ timer }) => (timer.endsAt !== null || timer.remainingSec <= 0 ? {} : { timer: { ...timer, endsAt: Date.now() + timer.remainingSec * 1000 } })),
      resetTimer: () => set(({ timer }) => ({ timer: { durationSec: timer.durationSec, endsAt: null, remainingSec: timer.durationSec } })),
    }),
    {
      name: SESSION_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ lessons: s.lessons, locked: s.locked, timer: s.timer }),
      merge: (persisted, current) => ({ ...current, ...sanitizeSession(persisted) }),
    },
  ),
);

/** Remaining seconds of a timer at `now`. */
export function timerRemaining(timer: TimerState, now: number): number {
  return timer.endsAt === null ? timer.remainingSec : Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
}
