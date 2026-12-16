import type { RouteObject } from 'react-router';
import { LabPickerPage, LessonListPage, LessonOverviewPage, LessonPlayerPage, SettingsPage, WebtoonPage, WorkspaceDemoPage } from '@/features';
import { AppShell, StudentShell } from './AppShell';
import { NotFound, RouteError } from './RouteError';

/**
 * Hash routes (ADR-03, ui-design-guide §2). Lesson ids are "<lab>/<slug>", so the URL carries the slug.
 *   #/                                         home / lab picker (below md: every AppShell path shows the phone review hub)
 *   #/labs/:labId?grade=1..5                   lesson list
 *   #/labs/:labId/lessons/:lessonSlug          lesson overview (teacher prep)
 *   #/labs/:labId/lessons/:lessonSlug/webtoon  student review webtoon (phone first, StudentShell; step id "webtoon" is reserved)
 *   #/labs/:labId/lessons/:lessonSlug/:stepId  player (?present=1, ?band=g3-4)
 *   #/settings
 *   #/dev/workspace?perf=60                    A01 workspace demo / perf scene (dev + dist-e2e builds only)
 */
export const routes: RouteObject[] = [
  {
    // Outside AppShell so phones see it (below md, AppShell shows the review hub, which links here).
    // The static "webtoon" segment outranks the player's :stepId.
    path: '/labs/:labId/lessons/:lessonSlug/webtoon',
    element: <StudentShell />,
    errorElement: <RouteError />,
    children: [{ index: true, element: <WebtoonPage /> }],
  },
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
