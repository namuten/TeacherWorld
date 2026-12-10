// @vitest-environment jsdom
/**
 * A02-7 (Stage 3): every step of every lesson on disk, in every band it supports, renders in the
 * player (normal + presentation) without a route error, an error boundary or a React error log.
 * New lessons are picked up automatically.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { listLessons, loadBundledContent, stepsForBand } from '@/content-loader';
import { t } from '@/ui';
import { routes } from './routes';

const index = loadBundledContent().index;
const lessons = [...index.labs.keys()].flatMap((labId) => listLessons(index, { labId, includeDrafts: true }));
const errorTitles = [t('error.title'), t('error.notFound'), t('workspace.loadError')];

let consoleError: MockInstance<typeof console.error>;
beforeAll(() => {
  consoleError = vi.spyOn(console, 'error');
});
afterAll(() => consoleError.mockRestore());
afterEach(cleanup);

describe('every lesson renders every step', () => {
  it('finds lessons on disk', () => expect(lessons.length).toBeGreaterThanOrEqual(2));

  for (const summary of lessons) {
    const lesson = index.lessons.get(summary.id)!;
    const [labId, slug] = summary.id.split('/') as [string, string];
    for (const band of summary.gradeBands) {
      it(`${summary.id} @ ${band}`, async () => {
        const steps = stepsForBand(lesson, band);
        const router = createMemoryRouter(routes, { initialEntries: [`/labs/${labId}/lessons/${slug}/${steps[0]!.id}?band=${band}`] });
        render(<RouterProvider router={router} />);
        await screen.findByTestId('player', undefined, { timeout: 15_000 });
        for (const present of [false, true]) {
          for (const step of steps) {
            await act(() => router.navigate(`/labs/${labId}/lessons/${slug}/${step.id}?band=${band}${present ? '&present=1' : ''}`));
            expect(screen.getByTestId('player'), `${step.id}${present ? ' (present)' : ''}`).toBeInTheDocument();
            for (const title of errorTitles) expect(screen.queryByText(title), `${step.id}: ${title}`).toBeNull();
          }
        }
        const reactErrors = consoleError.mock.calls.filter((c: unknown[]) => !String(c[0]).includes('Not implemented'));
        expect(reactErrors, JSON.stringify(reactErrors.slice(0, 2))).toEqual([]);
        consoleError.mockClear();
      }, 30_000);
    }
  }
});
