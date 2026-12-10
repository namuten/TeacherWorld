import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const Band = z.enum(['g1-2', 'g3-4', 'g5-6']);

/** Where a lesson was left (ui-design-guide §4.2, Stage 4): offered back as "이어서 하기", never auto-jumped. */
export const LessonPositionSchema = z.object({
  labId: z.string().min(1),
  lessonSlug: z.string().min(1),
  stepId: z.string().min(1),
  stepNumber: z.number().int().positive(),
  band: Band,
  trialId: z.string().min(1).optional(),
  at: z.number(),
});
export type LessonPosition = z.infer<typeof LessonPositionSchema>;

/** Teacher preferences + last positions (localStorage `tw:prefs:v1`). Validated field by field on hydrate (ADR-11). */
export const PrefsSchema = z.object({
  fontScale: z.union([z.literal(100), z.literal(125), z.literal(150)]),
  highContrast: z.boolean(),
  motion: z.enum(['system', 'reduced', 'full']),
  quality: z.enum(['auto', 'low', 'high']),
  /** 효과음 (default off). Stored only: the MVP ships no sounds yet. */
  sound: z.boolean(),
  /** Student-mode unlock (§4.1): 2 s long-press, or a 4-digit PIN. A deterrent, not security. */
  unlockMethod: z.enum(['longPress', 'pin']),
  unlockPin: z.string().regex(/^\d{4}$/).nullable(),
  lastGrade: z.number().int().min(1).max(5).nullable(),
  panelCollapsed: z.boolean(),
  /** Last position per lesson id ("<lab>/<slug>"). */
  positions: z.record(z.string(), LessonPositionSchema),
  taught: z.array(z.string()),
});
export type Prefs = z.infer<typeof PrefsSchema>;

export const DEFAULT_PREFS: Prefs = {
  fontScale: 100,
  highContrast: false,
  motion: 'system',
  quality: 'auto',
  sound: false,
  unlockMethod: 'longPress',
  unlockPin: null,
  lastGrade: null,
  panelCollapsed: false,
  positions: {},
  taught: [],
};

/** Keep the most recent positions only. */
const MAX_POSITIONS = 30;

interface PrefsActions {
  setPref: <K extends keyof Prefs>(key: K, value: Prefs[K]) => void;
  /** Record where a lesson is; `trialId: undefined` keeps the stored trial. */
  setPosition: (lessonId: string, pos: Omit<LessonPosition, 'at'>) => void;
  setPositionTrial: (lessonId: string, trialId: string) => void;
  clearPosition: (lessonId: string) => void;
  markTaught: (lessonId: string) => void;
  clearAll: () => void;
}
export type PrefsState = Prefs & PrefsActions;

export const PREFS_STORAGE_KEY = 'tw:prefs:v1';

const KEYS = Object.keys(PrefsSchema.shape) as (keyof Prefs)[];

/**
 * Hydrate: each field is validated on its own, so one corrupt value never resets the others.
 * Positions are validated per entry; invalid entries are dropped silently.
 */
export function sanitizePrefs(persisted: unknown): Partial<Prefs> {
  if (!persisted || typeof persisted !== 'object') return {};
  const raw = persisted as Record<string, unknown>;
  const out: Partial<Record<keyof Prefs, unknown>> = {};
  for (const key of KEYS) {
    if (key === 'positions') {
      const src = raw.positions;
      if (!src || typeof src !== 'object') continue;
      const entries = Object.entries(src as Record<string, unknown>).flatMap(([id, v]) => {
        const p = LessonPositionSchema.safeParse(v);
        return p.success ? [[id, p.data] as const] : [];
      });
      out.positions = Object.fromEntries(entries);
      continue;
    }
    const parsed = PrefsSchema.shape[key].safeParse(raw[key]);
    if (parsed.success) out[key] = parsed.data;
  }
  return out as Partial<Prefs>;
}

/** Most recent lesson position (home "이어서 하기" card). */
export function latestPosition(positions: Prefs['positions']): (LessonPosition & { lessonId: string }) | null {
  let best: (LessonPosition & { lessonId: string }) | null = null;
  for (const [lessonId, p] of Object.entries(positions)) if (!best || p.at > best.at) best = { ...p, lessonId };
  return best;
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFS,
      setPref: (key, value) => set({ [key]: value } as Partial<Prefs>),
      setPosition: (lessonId, pos) =>
        set((s) => {
          const prev = s.positions[lessonId];
          const trialId = pos.trialId ?? (prev?.stepId === pos.stepId ? prev.trialId : undefined);
          const next = { ...s.positions, [lessonId]: { ...pos, ...(trialId ? { trialId } : {}), at: Date.now() } };
          const ids = Object.keys(next);
          if (ids.length > MAX_POSITIONS) {
            ids.sort((a, b) => next[a]!.at - next[b]!.at);
            for (const id of ids.slice(0, ids.length - MAX_POSITIONS)) delete next[id];
          }
          return { positions: next };
        }),
      setPositionTrial: (lessonId, trialId) =>
        set((s) => {
          const prev = s.positions[lessonId];
          return prev ? { positions: { ...s.positions, [lessonId]: { ...prev, trialId, at: Date.now() } } } : s;
        }),
      clearPosition: (lessonId) =>
        set((s) => {
          if (!s.positions[lessonId]) return s;
          const { [lessonId]: _drop, ...rest } = s.positions;
          return { positions: rest };
        }),
      markTaught: (lessonId) => set((s) => (s.taught.includes(lessonId) ? s : { taught: [...s.taught, lessonId] })),
      clearAll: () => set({ ...DEFAULT_PREFS }),
    }),
    {
      name: PREFS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s): Prefs => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as Prefs,
      merge: (persisted, current) => ({ ...current, ...sanitizePrefs(persisted) }),
    },
  ),
);
