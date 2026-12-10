import { useSessionStore } from '../lesson-player/session-store';
import type { LessonPosition } from './prefs-store';
import { stepPath } from './lesson-urls';

/** URL of a saved lesson position (band included). */
export function resumePath(pos: LessonPosition): string {
  return stepPath(pos.labId, pos.lessonSlug, pos.stepId, { band: pos.band });
}

/** Restore what the URL cannot carry (the experiment trial) right before resuming. */
export function prepareResume(lessonId: string, pos: LessonPosition): void {
  if (pos.trialId) useSessionStore.getState().setActiveTrial(lessonId, pos.stepId, pos.trialId);
}
