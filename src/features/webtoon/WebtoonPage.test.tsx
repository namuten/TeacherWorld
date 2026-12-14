// @vitest-environment jsdom
/** Student webtoon page: pages + alt, credit, zoom dialog, empty state, no way into the player. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { getLesson, loadBundledContent } from '@/content-loader';
import WebtoonPage from './WebtoonPage';

const lesson = getLesson(loadBundledContent().index, 'making/gear-spinner-01');

function renderWebtoon(slug: string) {
  const router = createMemoryRouter([{ path: '/labs/:labId/lessons/:lessonSlug/webtoon', element: <WebtoonPage /> }], {
    initialEntries: [`/labs/making/lessons/${slug}/webtoon`],
  });
  render(<RouterProvider router={router} />);
}
afterEach(cleanup);

describe('WebtoonPage', () => {
  it('shows the webtoon title and all 5 pages with their alt text', async () => {
    renderWebtoon('gear-spinner-01');
    expect(await screen.findByRole('heading', { level: 1, name: '세 번째 톱니바퀴의 비밀' })).toBeInTheDocument();
    const imgs = screen.getAllByRole('img');
    expect(imgs).toHaveLength(5);
    imgs.forEach((img) => expect(img.getAttribute('alt')).toBeTruthy());
    expect(imgs[0]).not.toHaveAttribute('loading', 'lazy');
    imgs.slice(1).forEach((img) => expect(img).toHaveAttribute('loading', 'lazy'));
  });

  it('shows the credit line', async () => {
    renderWebtoon('gear-spinner-01');
    expect(await screen.findByText('그림: AI 도구로 제작')).toBeInTheDocument();
  });

  it('opens a page in a dialog and closes it', async () => {
    renderWebtoon('gear-spinner-01');
    fireEvent.click(await screen.findByRole('button', { name: '2쪽' }));
    const dialog = screen.getByRole('dialog');
    const alt = lesson?.webtoon?.pages[1]?.alt?.ko ?? '';
    expect(alt).not.toBe('');
    expect(within(dialog).getByRole('img')).toHaveAttribute('alt', alt);
    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the empty state for a lesson without a webtoon', async () => {
    renderWebtoon('gear-car-01'); // no webtoon
    expect(await screen.findByText('이 수업에는 웹툰이 없어요')).toBeInTheDocument();
    expect(screen.queryAllByRole('img')).toHaveLength(0);
  });

  it('has no link into the player', async () => {
    renderWebtoon('gear-spinner-01');
    await screen.findByRole('heading', { level: 1 });
    const hrefs = screen.queryAllByRole('link').map((a) => a.getAttribute('href') ?? '');
    for (const step of lesson?.steps ?? []) {
      expect(hrefs.some((h) => h.includes(`/${step.id}`))).toBe(false);
    }
  });
});
