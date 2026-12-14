// @vitest-environment jsdom
/** The overview's design link follows lessonDesignUrl: shown with a URL, absent without one. Webtoon header button: CR-7. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import LessonOverviewPage from './LessonOverviewPage';
import type * as HelpLinks from '../shared/help-links';

const design = vi.hoisted(() => ({ url: undefined as string | undefined }));
// Every bundled lesson now has a design doc, so "no doc" is simulated here.
vi.mock('../shared/help-links', async (orig) => ({
  ...(await orig<typeof HelpLinks>()),
  lessonDesignUrl: () => design.url,
}));

function renderOverview(slug: string) {
  const router = createMemoryRouter([{ path: '/labs/:labId/lessons/:lessonSlug', element: <LessonOverviewPage /> }], {
    initialEntries: [`/labs/making/lessons/${slug}?band=g5-6`],
  });
  render(<RouterProvider router={router} />);
  return router;
}
afterEach(cleanup);

describe('LessonOverviewPage design link', { timeout: 20_000 }, () => {
  it('a lesson without a design doc shows no design link', async () => {
    design.url = undefined;
    renderOverview('seesaw-01');
    await screen.findByRole('link', { name: '수업 시작' }, { timeout: 10_000 });
    expect(screen.queryByTestId('lesson-design-link')).toBeNull();
    expect(screen.queryByRole('link', { name: /설계서/ })).toBeNull();
  });

  it('shows the link with whatever URL lessonDesignUrl returns', async () => {
    design.url = 'https://example.test/design.md';
    renderOverview('seesaw-01');
    const link = await screen.findByTestId('lesson-design-link', undefined, { timeout: 10_000 });
    expect(link).toHaveAttribute('href', 'https://example.test/design.md');
  });
});

describe('LessonOverviewPage webtoon button', { timeout: 20_000 }, () => {
  it.each([
    ['gear-spinner-01', '세 번째 톱니바퀴의 비밀'],
    ['seesaw-01', '무거운 쪽이 쿵! 시소 균형의 비밀'],
  ])('%s: "복습 웹툰 보기" in the header opens the webtoon popup over the overview', async (slug, title) => {
    const router = renderOverview(slug);
    const header = (await screen.findByRole('heading', { level: 1 }, { timeout: 10_000 })).closest('header')!;
    fireEvent.click(within(header).getByRole('button', { name: '복습 웹툰 보기' }));
    const dialog = screen.getByRole('dialog', { name: title });
    expect(router.state.location.pathname).toBe(`/labs/making/lessons/${slug}`);
    expect(within(dialog).getAllByRole('button', { name: /^\d+쪽$/ })).toHaveLength(5);
    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a lesson without a webtoon shows no webtoon button', async () => {
    renderOverview('gear-car-01');
    await screen.findByRole('link', { name: '수업 시작' }, { timeout: 10_000 });
    expect(screen.queryByRole('button', { name: '복습 웹툰 보기' })).toBeNull();
    expect(screen.queryByRole('link', { name: '복습 웹툰 보기' })).toBeNull();
  });
});
