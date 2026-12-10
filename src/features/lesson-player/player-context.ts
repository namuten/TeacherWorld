import { createContext, useContext } from 'react';
import { resolveText, type GText, type GradeBand, type Lesson, type LessonStep } from '@/contracts';
import type { ContentIndex } from '@/content-loader';
import type { LessonRuntime } from './lesson-runtime';

export interface PlayerContextValue {
  index: ContentIndex;
  lesson: Lesson;
  labId: string;
  slug: string;
  band: GradeBand;
  steps: Lesson['steps'];
  stepIndex: number;
  step: LessonStep;
  presenting: boolean;
  /** Engine + assembly plan for this lesson session; null when the lab has no part catalog. */
  runtime: LessonRuntime | null;
}

export const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer(): PlayerContextValue {
  const v = useContext(PlayerContext);
  if (!v) throw new Error('usePlayer outside PlayerContext');
  return v;
}

/** Band-resolved text helper for the active band. */
export function useText(): (g: GText | undefined) => string {
  const { band } = usePlayer();
  return (g) => resolveText(g, band);
}

/** Filter band-scoped items for the active band. */
export function forBand<T extends { bands?: GradeBand[] | undefined }>(xs: readonly T[] | undefined, band: GradeBand): T[] {
  return (xs ?? []).filter((x) => !x.bands || x.bands.includes(band));
}
