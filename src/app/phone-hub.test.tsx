// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from './routes';
import { DEFAULT_PREFS, usePrefsStore } from '@/features';

type Listener = (e: { matches: boolean }) => void;

/** Fake `window.matchMedia` whose phone query can be flipped with `set`. */
function stubMatchMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<Listener>();
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes('max-width') ? matches : false;
    },
    media: query,
    onchange: null,
    addEventListener: (_: string, l: Listener) => listeners.add(l),
    removeEventListener: (_: string, l: Listener) => listeners.delete(l),
    addListener: (l: Listener) => listeners.add(l),
    removeListener: (l: Listener) => listeners.delete(l),
    dispatchEvent: () => true,
  })) as unknown as typeof window.matchMedia;
  return {
    set(next: boolean) {
      matches = next;
      for (const l of [...listeners]) l({ matches: next });
    },
  };
}

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  usePrefsStore.setState({ ...DEFAULT_PREFS });
});
afterEach(() => {
  cleanup();
  if (original) Object.defineProperty(window, 'matchMedia', original);
  else delete (window as { matchMedia?: unknown }).matchMedia;
});

describe('phone review hub', () => {
  it('on a phone, home shows the review hub with webtoon links and no teacher screens', async () => {
    stubMatchMedia(true);
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1, name: '복습하기' })).toBeInTheDocument();
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/labs/making/lessons/gear-spinner-01/webtoon');
    expect(hrefs.every((h) => h?.endsWith('/webtoon'))).toBe(true);
    expect(screen.queryByRole('heading', { name: 'SciencePlay Lab' })).toBeNull();
  });

  it('on a phone, a player link focuses that lesson and never mounts the player', async () => {
    stubMatchMedia(true);
    renderAt('/labs/making/lessons/seesaw-01/3');
    const focus = await screen.findByRole('region', { name: '오늘 배운 수업' });
    expect(within(focus).getByRole('link')).toHaveAttribute('href', '/labs/making/lessons/seesaw-01/webtoon');
    expect(screen.queryByTestId('player')).toBeNull();
  });

  it('on a larger screen, home is the teacher home', async () => {
    stubMatchMedia(false);
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'SciencePlay Lab' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '복습하기' })).toBeNull();
  });

  it('without matchMedia, the teacher home renders', async () => {
    // @ts-expect-error — simulate a browser without matchMedia
    delete window.matchMedia;
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'SciencePlay Lab' })).toBeInTheDocument();
  });

  it('switches to the hub when the window narrows', async () => {
    const mq = stubMatchMedia(false);
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'SciencePlay Lab' });
    act(() => mq.set(true));
    expect(await screen.findByRole('heading', { level: 1, name: '복습하기' })).toBeInTheDocument();
  });

  it('keeps teacher screens mounted (hidden) when an open window narrows, and restores them as they were', async () => {
    const mq = stubMatchMedia(false);
    renderAt('/');
    const home = await screen.findByRole('heading', { level: 1, name: 'SciencePlay Lab' });
    act(() => mq.set(true));
    expect(await screen.findByRole('heading', { level: 1, name: '복습하기' })).toBeInTheDocument();
    expect(home.isConnected).toBe(true);
    act(() => mq.set(false));
    expect(screen.queryByRole('heading', { name: '복습하기' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'SciencePlay Lab' })).toBe(home);
  });

  it('the webtoon page links back to the hub', async () => {
    stubMatchMedia(true);
    renderAt('/labs/plant/lessons/bean-life-01/webtoon');
    expect(await screen.findByRole('link', { name: '다른 수업 복습하기' })).toHaveAttribute('href', '/');
  });
});
