import type { RouteObject } from 'react-router';
import { LabPickerPage, LessonListPage, LessonOverviewPage, LessonPlayerPage, SettingsPage, WorkspaceDemoPage } from '@/features';
import { AppShell } from './AppShell';
import { NotFound, RouteError } from './RouteError';

/**
 * Hash routes (ADR-03, ui-design-guide §2). Lesson ids are "<lab>/<slug>", so the URL carries the slug.
 *   #/                                         home / lab picker
 *   #/labs/:labId?grade=1..5                   lesson list
 *   #/labs/:labId/lessons/:lessonSlug          lesson overview (teacher prep)
 *   #/labs/:labId/lessons/:lessonSlug/:stepId  player (?present=1, ?band=g3-4)
 *   #/settings
 *   #/dev/workspace?perf=60                    A01 workspace demo / perf scene (dev + dist-e2e builds only)
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <LabPickerPage /> },
      { path: 'labs/:labId', element: <LessonListPage /> },
      { path: 'labs/:labId/lessons/:lessonSlug', element: <LessonOverviewPage /> },
      { path: 'labs/:labId/lessons/:lessonSlug/:stepId', element: <LessonPlayerPage /> },
      { path: 'settings', element: <SettingsPage /> },
      ...(WorkspaceDemoPage ? [{ path: 'dev/workspace', element: <WorkspaceDemoPage /> }] : []),
      { path: '*', element: <NotFound /> },
    ],
  },
];
