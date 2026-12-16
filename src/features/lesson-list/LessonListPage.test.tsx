// @vitest-environment jsdom
/** Lesson cards with a webtoon get a "웹툰" button that opens the popup without following the card link. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { DEFAULT_PREFS, usePrefsStore } from '../shared/prefs-store';
import LessonListPage from './LessonListPage';

function renderList() {
  const router = createMemoryRouter(
    [
      { path: '/labs/:labId', element: <LessonListPage /> },
      { path: '/labs/:labId/lessons/:lessonSlug', element: <p>overview</p> },
    ],
    { initialEntries: ['/labs/making'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
/** The <li> of a lesson card, found by its card title. */
async function card(title: string) {
  return (await screen.findByRole('heading', { level: 2, name: title }, { timeout: 10_000 })).closest('li')!;
}
const titleOf = (slug: string) => ({ 'gear-spinner-01': '빙글빙글 톱니바퀴', 'seesaw-01': '균형 잡는 시소', 'gear-car-01': '톱니바퀴 자동차', 'stable-tower-01': '흔들흔들 네모, 튼튼한 세모', 'lever-lift-01': '영차! 지레로 무거운 돌 들기', 'toy-motorcycle-01': '전동 장난감 오토바이 만들기' })[slug];

beforeEach(() => usePrefsStore.setState({ ...DEFAULT_PREFS }));
afterEach(cleanup);

describe('LessonListPage webtoon button', { timeout: 20_000 }, () => {
  it.each([
    ['gear-spinner-01', '세 번째 톱니바퀴의 비밀'],
    ['seesaw-01', '무거운 쪽이 쿵! 시소 균형의 비밀'],
  ])('%s: the card button opens the webtoon popup and stays on the list', async (slug, webtoonTitle) => {
    const router = renderList();
    const li = await card(titleOf(slug)!);
    fireEvent.click(within(li).getByRole('button', { name: /웹툰/ }));
    const dialog = screen.getByRole('dialog', { name: webtoonTitle });
    expect(router.state.location.pathname).toBe('/labs/making');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe('/labs/making');
  });

  it('a lesson without a webtoon has no webtoon button', async () => {
    renderList();
    expect(within(await card(titleOf('gear-car-01')!)).queryByRole('button', { name: /웹툰/ })).toBeNull();
    const buttons = screen.getAllByRole('button', { name: /웹툰/ });
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    const cards = screen.getAllByRole('heading', { level: 2 }).map((h) => h.closest('li')!);
    const withButton = cards.filter((li) => within(li).queryByRole('button', { name: /웹툰/ }));
    expect(withButton.map((li) => within(li).getByRole('heading', { level: 2 }).textContent).sort()).toEqual(
      [titleOf('gear-spinner-01'), titleOf('seesaw-01'), titleOf('stable-tower-01'), titleOf('lever-lift-01'), titleOf('toy-motorcycle-01')].sort(),
    );
  });

  it('clicking the card itself still opens the overview', async () => {
    const router = renderList();
    const li = await card(titleOf('gear-spinner-01')!);
    fireEvent.click(within(li).getByRole('link'));
    expect(router.state.location.pathname).toBe('/labs/making/lessons/gear-spinner-01');
  });
});
