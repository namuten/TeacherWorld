// @vitest-environment jsdom
/** The overview's design link follows lessonDesignUrl: shown with a URL, absent without one. Webtoon header button: CR-7. */
import { cleanup, render, screen, within } from '@testing-library/react';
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
  it('a lesson with a webtoon shows "복습 웹툰 보기" in the header, linking to the webtoon', async () => {
    renderOverview('gear-spinner-01');
    const header = (await screen.findByRole('heading', { level: 1 }, { timeout: 10_000 })).closest('header')!;
    const link = within(header).getByRole('link', { name: '복습 웹툰 보기' });
    expect(link.getAttribute('href')).toMatch(/\/labs\/making\/lessons\/gear-spinner-01\/webtoon$/);
  });

  it('a lesson without a webtoon shows no webtoon button', async () => {
    renderOverview('seesaw-01');
    await screen.findByRole('link', { name: '수업 시작' }, { timeout: 10_000 });
    expect(screen.queryByRole('link', { name: '복습 웹툰 보기' })).toBeNull();
  });
});
