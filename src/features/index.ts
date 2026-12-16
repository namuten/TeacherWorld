/**
 * Features layer (A02). Route pages are lazy so each feature is its own chunk — except the two
 * pages a class opens cold from a link or bookmark (home and the player): those ship in the entry
 * graph so Vite modulepreloads them alongside it. On a school-grade network (Slow 4G, 4× CPU) the
 * lazy player cost an extra round trip after the entry ran (LCP 2.8 s → 2.1 s; home +0.15 s).
 */
import { lazy } from 'react';

export { default as LabPickerPage } from './lab-picker/LabPickerPage';
export const LessonListPage = lazy(() => import('./lesson-list/LessonListPage'));
export const LessonOverviewPage = lazy(() => import('./lesson-overview/LessonOverviewPage'));
export { default as LessonPlayerPage } from './lesson-player/PlayerPage';
export const SettingsPage = lazy(() => import('./settings/SettingsPage'));
export const WebtoonPage = lazy(() => import('./webtoon/WebtoonPage'));
export { WebtoonDialog, type WebtoonDialogProps } from './webtoon/WebtoonDialog';
export { WebtoonStrip } from './webtoon/WebtoonStrip';
export { PhoneReviewHub } from './webtoon/PhoneReviewHub';
/**
 * Dev/QA only (dev server or a VITE_INCLUDE_DRAFTS=true build such as dist-e2e). The condition is
 * inlined so Vite folds it at build time and the chunk is dropped from production builds.
 */
export const WorkspaceDemoPage =
  import.meta.env.DEV || import.meta.env.VITE_INCLUDE_DRAFTS === 'true' ? lazy(() => import('./dev/WorkspaceDemoPage')) : null;

// App-wide state used by the shell (src/app) — features never import @/app.
export { usePrefsStore, DEFAULT_PREFS, PREFS_STORAGE_KEY, PrefsSchema, sanitizePrefs, latestPosition, type Prefs, type PrefsState, type LessonPosition } from './shared/prefs-store';
export { useContent, INCLUDE_DRAFTS } from './shared/content';
export { useSessionStore, SESSION_STORAGE_KEY } from './lesson-player/session-store';
export { usePlayerUi } from './lesson-player/ui-store';
export { useDocumentPrefs, useReducedMotion } from './shared/use-document-prefs';
export { useIsPhone, PHONE_QUERY } from './shared/use-is-phone';
export { HELP_LINKS, lessonDesignUrl } from './shared/help-links';
