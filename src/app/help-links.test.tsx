// @vitest-environment jsdom
/** Teacher guides reachable from the site: home header, settings "도움말", and the `?` overlay. */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { DEFAULT_PREFS, usePlayerUi, usePrefsStore, useSessionStore } from '@/features';
import { routes } from './routes';
import { lessonDesignUrl } from '@/features';

const GUIDE = 'https://github.com/namuten/TeacherWorld/blob/main/docs/teacher-guide.ko.md';
const AUTHORING = 'https://github.com/namuten/TeacherWorld/blob/main/docs/content-authoring-guide.ko.md';
const PROPOSE = 'https://github.com/namuten/TeacherWorld/issues/new/choose';
const DESIGNS = 'https://github.com/namuten/TeacherWorld/blob/main/docs/lesson-designs/README.md';
const SEESAW_DESIGN = 'https://github.com/namuten/TeacherWorld/blob/main/docs/lesson-designs/seesaw-01.md';
const LOAD = { timeout: 10_000 };

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}
const expectNewTab = (a: HTMLElement, href: string) => {
  expect(a).toHaveAttribute('href', href);
  expect(a).toHaveAttribute('target', '_blank');
  expect(a).toHaveAttribute('rel', 'noopener noreferrer');
  expect(a).toHaveAccessibleName(/새 창에서 열림/);
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  usePrefsStore.setState({ ...DEFAULT_PREFS });
  useSessionStore.setState({ lessons: {}, locked: false, timer: { durationSec: 180, endsAt: null, remainingSec: 180 } });
  usePlayerUi.setState({ help: false, blank: false, spotlight: false, timerOpen: false, confirmReset: false, timeUp: false, pinOpen: false });
});
afterEach(cleanup);

describe('teacher guide links', { timeout: 20_000 }, () => {
  it('home header has 사용 설명서 next to 설정, opening the manual in a new tab', async () => {
    renderAt('/');
    const link = await screen.findByRole('link', { name: /사용 설명서/ }, LOAD);
    expectNewTab(link, GUIDE);
    // Same header, same button styling as 설정.
    const settings = screen.getByRole('link', { name: '설정' });
    expect(link.closest('header')).toBe(settings.closest('header'));
    expect(link.className).toBe(settings.className);
  });

  it('settings lists all four help links, each with a description', async () => {
    renderAt('/settings');
    const section = await screen.findByTestId('settings-help', undefined, LOAD);
    expect(within(section).getByRole('heading', { name: '도움말' })).toBeInTheDocument();
    const links = within(section).getAllByRole('link');
    expect(links).toHaveLength(4);
    expectNewTab(within(section).getByRole('link', { name: /사용 설명서/ }), GUIDE);
    expectNewTab(within(section).getByRole('link', { name: /수업 만들기 가이드/ }), AUTHORING);
    expectNewTab(within(section).getByRole('link', { name: /수업 제안하기/ }), PROPOSE);
    expectNewTab(within(section).getByRole('link', { name: /수업 설계 예시/ }), DESIGNS);
    expect(section).toHaveTextContent('공개된 수업을 템플릿으로 채운 예시');
    expect(within(section).getAllByRole('listitem').every((li) => li.querySelector('span.text-ink-muted')?.textContent)).toBe(true);
  });

  it('the ? overlay ends with the manual link when unlocked, and hides it in student mode', async () => {
    renderAt('/labs/making/lessons/gear-car-01/intro?band=g5-6');
    await screen.findByTestId('player', undefined, LOAD);
    act(() => {
      usePlayerUi.setState({ help: true });
    });
    const line = await screen.findByTestId('help-guide');
    expect(line).toHaveTextContent('자세한 사용법:');
    expectNewTab(within(line).getByRole('link', { name: /사용 설명서/ }), GUIDE);
    expect(screen.getByRole('button', { name: '닫기' })).toHaveFocus(); // not the link: Enter must not leave
    act(() => {
      useSessionStore.setState({ locked: true });
    });
    expect(screen.queryByTestId('help-guide')).toBeNull();
    expect(screen.queryByRole('link', { name: /사용 설명서/ })).toBeNull();
  });

  it('the seesaw-01 overview links its design example in a new tab, below the start buttons', async () => {
    renderAt('/labs/making/lessons/seesaw-01?band=g5-6');
    const link = await screen.findByTestId('lesson-design-link', undefined, LOAD);
    expect(link).toHaveTextContent('이 수업의 설계서 보기');
    expectNewTab(link, SEESAW_DESIGN);
    const start = screen.getByRole('link', { name: '수업 시작' });
    expect(start.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.className).not.toContain('bg-accent'); // a text link, not a second primary button
  });

  it('a lesson without a design file has no design link', async () => {
    renderAt('/labs/making/lessons/gear-car-01?band=g5-6');
    await screen.findByRole('link', { name: '수업 시작' }, LOAD);
    expect(screen.queryByTestId('lesson-design-link')).toBeNull();
    expect(screen.queryByRole('link', { name: /설계서/ })).toBeNull();
  });

  it('the player never shows the design link, even for a lesson that has one', async () => {
    renderAt('/labs/making/lessons/seesaw-01/intro?band=g5-6');
    await screen.findByTestId('player', undefined, LOAD);
    act(() => {
      usePlayerUi.setState({ help: true });
    });
    await screen.findByTestId('help-guide');
    expect(screen.queryByTestId('lesson-design-link')).toBeNull();
    expect(screen.queryByRole('link', { name: /설계서/ })).toBeNull();
  });
});

describe('lessonDesignUrl', () => {
  it('returns the design file only for the four designed lessons', () => {
    expect(lessonDesignUrl('making/seesaw-01')).toBe(SEESAW_DESIGN);
    for (const id of ['making/stable-tower-01', 'making/gear-spinner-01', 'insect/insect-body-01']) {
      expect(lessonDesignUrl(id)).toMatch(/\/docs\/lesson-designs\/[a-z0-9-]+\.md$/);
    }
    expect(lessonDesignUrl('making/gear-car-01')).toBeUndefined();
    expect(lessonDesignUrl('making/seesaw-02')).toBeUndefined();
  });
});
