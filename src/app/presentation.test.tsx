// @vitest-environment jsdom
/** Stage 4 (A02-9/10): presentation keys and overlays, student-mode unlock + guards, resume offer. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { DEFAULT_PREFS, SESSION_STORAGE_KEY, usePlayerUi, usePrefsStore, useSessionStore } from '@/features';
import { useToastStore } from '@/ui';
import { routes } from './routes';

const base = '/labs/making/lessons/gear-car-01';
const at = (step: string, q = 'band=g5-6') => `${base}/${step}?${q}`;
function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
const key = (code: string, init: KeyboardEventInit = {}) => act(() => void fireEvent.keyDown(window, { code, key: code, ...init }));
/** The player page is a lazy chunk: allow for a loaded CI machine. */
const LOAD = { timeout: 10_000 };
/** Vitest per-test timeout: above LOAD so v8 coverage instrumentation cannot trip the 5 s default. */
const SLOW = 20_000;
const lastToast = () => useToastStore.getState().items.at(-1)?.text;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  usePrefsStore.setState({ ...DEFAULT_PREFS });
  useSessionStore.setState({ lessons: {}, locked: false, timer: { durationSec: 180, endsAt: null, remainingSec: 180 } });
  vi.useRealTimers();
  usePlayerUi.setState({ blank: false, spotlight: false, help: false, timerOpen: false, confirmReset: false, timeUp: false, pinOpen: false, selected: null });
});
afterEach(cleanup);

describe('§4 keys', { timeout: SLOW }, () => {
  it('1…7 jump to the first step of a phase (debounced like next/prev)', async () => {
    const router = renderAt(at('intro'));
    await screen.findByTestId('player', undefined, LOAD);
    // Under load the bindings can attach after the player root renders: re-press at an interval
    // longer than the 250 ms nav debounce (a phase jump is idempotent).
    const jump = async (code: string, to: string) =>
      waitFor(
        () => {
          if (router.state.location.pathname !== to) key(code);
          expect(router.state.location.pathname).toBe(to);
        },
        { timeout: 10_000, interval: 350 },
      );
    await jump('Digit4', `${base}/exp-gear-pair`);
    await new Promise((r) => setTimeout(r, 300)); // past the 250 ms nav debounce
    await jump('Digit3', `${base}/build-01`);
  });

  it('Shift+T starts and pauses the timer without opening the panel', async () => {
    renderAt(at('intro'));
    await screen.findByTestId('player', undefined, LOAD);
    key('KeyT', { shiftKey: true });
    expect(useSessionStore.getState().timer.endsAt).not.toBeNull();
    expect(screen.queryByTestId('timer-panel')).toBeNull();
    key('KeyT', { shiftKey: true });
    expect(useSessionStore.getState().timer.endsAt).toBeNull();
  });

  it('Enter reveals the quiz answer, but not when a button has focus; repeats are ignored', async () => {
    renderAt(at('quiz'));
    await screen.findByTestId('quiz-question', undefined, LOAD);
    key('Enter', { repeat: true });
    expect(screen.queryByRole('button', { name: /정답 숨기기/ })).toBeNull();
    key('Enter');
    expect(await screen.findByRole('button', { name: /정답 숨기기/ })).toBeInTheDocument();
    // R14: state is never colour alone — correct gets ✓ 정답, every wrong choice ✕ 오답.
    const tiles = screen.getAllByTestId('quiz-tile');
    expect(tiles.filter((x) => x.dataset.state === 'correct').every((x) => x.textContent?.includes('정답'))).toBe(true);
    const wrong = tiles.filter((x) => x.dataset.state === 'wrong');
    expect(wrong.length).toBeGreaterThan(0);
    expect(wrong.every((x) => x.textContent?.includes('오답'))).toBe(true);
    const btn = screen.getByRole('button', { name: /정답 숨기기/ });
    btn.focus();
    act(() => void fireEvent.keyDown(btn, { code: 'Enter', key: 'Enter' }));
    expect(screen.getByRole('button', { name: /정답 숨기기/ })).toBeInTheDocument();
  });

  it('camera / scene keys stay off while locked (dispatcher disables scene keys)', async () => {
    renderAt(at('build-01'));
    await screen.findByTestId('player', undefined, LOAD);
    key('KeyL');
    await screen.findByTestId('lock-badge');
    // next is not bound in student mode
    key('PageDown');
    expect(screen.getByTestId('lock-badge')).toBeInTheDocument();
  });
});

describe('§3.7 presentation', { timeout: SLOW }, () => {
  it('phase chip, caption bar and quiz question use the presentation sizes', async () => {
    renderAt(at('build-01', 'band=g5-6&present=1'));
    const chip = await screen.findByTestId('phase-chip', undefined, LOAD);
    expect(chip.className).toContain('text-[2rem]');
    const caption = screen.getByTestId('caption');
    expect(caption.querySelector('p')!.className).toMatch(/max-w-\[22em\].*text-\[length:var\(--text-caption-present\)\]|text-\[length:var\(--text-caption-present\)\].*max-w-\[23em\]/);
    expect(caption.querySelector('p')!.className).toContain('break-keep');
  });

  it('the ? overlay opens at the top: fixed title and footer, body scrolled to 0, two columns', async () => {
    renderAt(at('build-01', 'band=g5-6&present=1'));
    await screen.findByTestId('player', undefined, LOAD);
    key('Slash', { shiftKey: true, key: '?' });
    const table = await screen.findByTestId('shortcut-table');
    const body = screen.getByTestId('dialog-body');
    expect(body.contains(table)).toBe(true);
    expect(body.scrollTop).toBe(0);
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('단축키');
    // The focused close button lives outside the scrolling body, so focusing it cannot scroll the rows away.
    expect(body.contains(screen.getByRole('button', { name: '닫기' }))).toBe(false);
    expect(table.querySelectorAll('table')).toHaveLength(2);
    expect(table.className).toContain('present:grid-cols-2');
  });

  it('the control dock hides after 3 s idle and comes back on a key', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderAt(at('build-01', 'band=g5-6&present=1'));
    const dock = await screen.findByTestId('control-dock', undefined, LOAD);
    expect(dock).toHaveAttribute('data-visible', 'true');
    act(() => void vi.advanceTimersByTime(3100));
    expect(dock).toHaveAttribute('data-visible', 'false');
    key('KeyX');
    expect(dock).toHaveAttribute('data-visible', 'true');
  });

  it('Esc closes the visually topmost overlay first (blank above spotlight above timer)', async () => {
    renderAt(at('intro'));
    await screen.findByTestId('player', undefined, LOAD);
    key('KeyT');
    key('KeyZ');
    key('KeyB');
    expect(screen.getByTestId('blank-screen')).toBeInTheDocument();
    key('Escape');
    expect(screen.queryByTestId('blank-screen')).toBeNull();
    expect(usePlayerUi.getState()).toMatchObject({ spotlight: true, timerOpen: true });
    key('Escape');
    expect(usePlayerUi.getState()).toMatchObject({ spotlight: false, timerOpen: true });
    key('Escape');
    expect(usePlayerUi.getState().timerOpen).toBe(false);
  });

  describe('fullscreen (the browser takes Esc there)', () => {
    let fsEl: Element | null = null;
    const request = vi.fn(() => {
      fsEl = document.documentElement;
      document.dispatchEvent(new Event('fullscreenchange'));
      return Promise.resolve();
    });
    /** What Firefox/Safari do on Esc in fullscreen: leave it, with no keydown for the page. */
    const browserEsc = () =>
      act(() => {
        fsEl = null;
        document.dispatchEvent(new Event('fullscreenchange'));
      });
    const activate = (isActive: boolean) => Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { isActive, hasBeenActive: isActive } });
    beforeEach(() => {
      fsEl = null;
      request.mockClear();
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fsEl });
      Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: request });
      Object.defineProperty(document, 'exitFullscreen', {
        configurable: true,
        value: () => {
          fsEl = null;
          document.dispatchEvent(new Event('fullscreenchange'));
          return Promise.resolve();
        },
      });
    });
    afterEach(() => {
      Reflect.deleteProperty(document, 'fullscreenElement');
      Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
      Reflect.deleteProperty(document, 'exitFullscreen');
      Reflect.deleteProperty(navigator, 'userActivation');
    });

    /** Opens the step, then clicks into presentation in-app (a fresh load never requests fullscreen). */
    const presentInApp = async () => {
      const router = renderAt(at('intro'));
      await screen.findByTestId('player', undefined, LOAD);
      await act(() => router.navigate(at('intro', 'band=g5-6&present=1')));
      await new Promise((r) => setTimeout(r, 600)); // past any earlier Esc pairing window (fullscreen-esc)
      return router;
    };

    it('leaving fullscreen closes the top overlay first and stays in presentation', async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      key('KeyB');
      expect(screen.getByTestId('blank-screen')).toBeInTheDocument();
      browserEsc();
      expect(screen.queryByTestId('blank-screen')).toBeNull();
      expect(router.state.location.search).toContain('present=1');
    });

    // One physical Esc that arrives both as a keydown and as the fullscreen exit (headless Chromium,
    // either order under load) takes exactly one layer (Stage 6 QA :530).
    const twoLayers = async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      key('KeyZ');
      key('KeyB');
      expect(usePlayerUi.getState()).toMatchObject({ blank: true, spotlight: true });
      return router;
    };
    it('one Esc delivered as a keydown and then a fullscreen exit closes one layer only', async () => {
      const router = await twoLayers();
      key('Escape');
      browserEsc();
      expect(usePlayerUi.getState()).toMatchObject({ blank: false, spotlight: true });
      expect(router.state.location.search).toContain('present=1');
    });

    it('a fullscreen exit then a keydown are two presses (WebKit/Firefox never send the exiting keydown): two layers', async () => {
      const router = await twoLayers();
      browserEsc();
      key('Escape');
      expect(usePlayerUi.getState()).toMatchObject({ blank: false, spotlight: false });
      expect(router.state.location.search).toContain('present=1');
    });

    it('an Esc keydown outside fullscreen, then F and a fast Esc out of fullscreen: two layers', async () => {
      const router = await twoLayers();
      browserEsc(); // left fullscreen: closes blank
      key('Escape'); // delivered outside fullscreen: closes spotlight
      key('KeyT'); // timer panel
      act(() => void request()); // F-like re-entry
      browserEsc(); // a separate, fast Esc: closes the timer panel
      expect(usePlayerUi.getState()).toMatchObject({ blank: false, spotlight: false, timerOpen: false });
      expect(router.state.location.search).toContain('present=1');
    });

    it('two separate Escs (keydown, then a later fullscreen exit) still take two layers', async () => {
      await twoLayers();
      key('Escape');
      await new Promise((r) => setTimeout(r, 600));
      browserEsc();
      expect(usePlayerUi.getState()).toMatchObject({ blank: false, spotlight: false });
    });

    it('F leaving fullscreen is not an Esc: an Esc right after re-entering still leaves presentation', async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      key('KeyF'); // our own exit()
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
      await new Promise((r) => setTimeout(r, 300)); // nav debounce
      key('KeyF');
      await waitFor(() => expect(router.state.location.search).toContain('present=1'));
      key('Escape');
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
    });

    it('WebKit recheck2: F exits, F5 re-enters before the exit event lands; a later real Esc still counts', async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      // exitFullscreen resolves now, but its fullscreenchange is queued for the next frame.
      let flush = () => undefined as void;
      Object.defineProperty(document, 'exitFullscreen', {
        configurable: true,
        value: () => {
          fsEl = null;
          flush = () => void document.dispatchEvent(new Event('fullscreenchange'));
          return Promise.resolve();
        },
      });
      key('KeyF'); // exit()
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
      await new Promise((r) => setTimeout(r, 300));
      key('F5'); // enter(): requestFullscreen fires its own change ("in")
      await waitFor(() => expect(router.state.location.search).toContain('present=1'));
      act(() => flush()); // the queued exit change, now also seeing a fullscreen element
      key('KeyB');
      browserEsc(); // a real Esc, long after
      expect(screen.queryByTestId('blank-screen')).toBeNull();
      expect(router.state.location.search).toContain('present=1');
    });

    it('re-entering right after leaving waits out the exit transition (WebKit dropped it otherwise)', async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      key('KeyF'); // exit()
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
      key('KeyF'); // straight back in
      await waitFor(() => expect(router.state.location.search).toContain('present=1'));
      expect(request).toHaveBeenCalledTimes(1); // not yet: inside REENTER_GAP_MS
      await waitFor(() => expect(request).toHaveBeenCalledTimes(2), { timeout: 1000 });
    });

    it('rapid F, F, F: presentation ends off and not in fullscreen (stale re-entry cancelled)', async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      key('KeyF'); // leave (exit)
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
      key('KeyF'); // in again: the request waits out the gap
      await waitFor(() => expect(router.state.location.search).toContain('present=1'));
      key('KeyF'); // out again before the gap ends
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
      await new Promise((r) => setTimeout(r, 400));
      expect(request).toHaveBeenCalledTimes(1);
      expect(document.fullscreenElement).toBeNull();
    });

    it('WebKit recheck2 #2: the exit change lands after F5 re-requested; it is ours, presentation stays', async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      let flush = () => undefined as void;
      Object.defineProperty(document, 'exitFullscreen', {
        configurable: true,
        value: () => {
          fsEl = null;
          flush = () => void document.dispatchEvent(new Event('fullscreenchange'));
          return Promise.resolve();
        },
      });
      key('KeyF'); // exit(): resolves, change still queued
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
      key('F5'); // back into presentation; the request waits out the exit transition
      await waitFor(() => expect(router.state.location.search).toContain('present=1'));
      act(() => flush()); // the late exit change (no fullscreen element), while presenting
      expect(router.state.location.search).toContain('present=1');
      await waitFor(() => expect(request).toHaveBeenCalledTimes(2), { timeout: 1000 });
      key('KeyB');
      browserEsc(); // and a real Esc afterwards still counts
      expect(screen.queryByTestId('blank-screen')).toBeNull();
      expect(router.state.location.search).toContain('present=1');
    });

    it('a rejected exitFullscreen() does not swallow the next real Esc', async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: () => Promise.reject(new TypeError('not allowed')) });
      key('KeyF'); // exit() rejects; presentation left by navigation, fullscreen stays
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
      await new Promise((r) => setTimeout(r, 300));
      key('KeyF'); // back into presentation (still fullscreen: no new request)
      await waitFor(() => expect(router.state.location.search).toContain('present=1'));
      key('KeyB');
      browserEsc();
      expect(screen.queryByTestId('blank-screen')).toBeNull();
      expect(router.state.location.search).toContain('present=1');
    });

    it('leaving fullscreen with nothing open leaves presentation', async () => {
      activate(true);
      const router = await presentInApp();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      browserEsc();
      await waitFor(() => expect(router.state.location.search).not.toContain('present=1'));
    });

    it('does not request fullscreen on entry without a user gesture, nor on a fresh load', async () => {
      activate(false);
      await presentInApp();
      await new Promise((r) => setTimeout(r, 50));
      expect(request).not.toHaveBeenCalled();
      cleanup();
      activate(true);
      renderAt(at('intro', 'band=g5-6&present=1'));
      await screen.findByTestId('player', undefined, LOAD);
      await new Promise((r) => setTimeout(r, 50));
      expect(request).not.toHaveBeenCalled();
    });
  });

  it('the timer at 0 shows the large centre overlay, also in student mode', async () => {
    renderAt(at('intro'));
    await screen.findByTestId('player', undefined, LOAD);
    act(() => {
      useSessionStore.setState({ locked: true, timer: { durationSec: 60, endsAt: Date.now() - 10, remainingSec: 0 } });
    });
    const overlay = await screen.findByTestId('time-up');
    expect(within(overlay).getByRole('alert')).toHaveTextContent('시간이 다 됐어요!');
    fireEvent.click(overlay);
    expect(screen.queryByTestId('time-up')).toBeNull();
  });
});

describe('§4.1 student mode', { timeout: SLOW }, () => {
  it('with a PIN configured, L opens the PIN dialog; a wrong PIN keeps the lock, the right one unlocks', async () => {
    usePrefsStore.setState({ unlockMethod: 'pin', unlockPin: '2468' });
    renderAt(at('intro'));
    await screen.findByTestId('player', undefined, LOAD);
    key('KeyL');
    await screen.findByTestId('lock-badge');
    key('KeyL');
    const input = await screen.findByTestId('pin-input');
    fireEvent.change(input, { target: { value: '1111' } });
    fireEvent.submit(input.closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent('PIN이 맞지 않아요');
    expect(useSessionStore.getState().locked).toBe(true);
    fireEvent.change(input, { target: { value: '2468' } });
    fireEvent.submit(input.closest('form')!);
    await waitFor(() => expect(useSessionStore.getState().locked).toBe(false));
  });

  it('blocks in-app navigation with "선생님께 말씀하세요" and arms beforeunload', async () => {
    const router = renderAt(at('intro'));
    await screen.findByTestId('player', undefined, LOAD);
    key('KeyL');
    await screen.findByTestId('lock-badge');
    await act(() => router.navigate('/'));
    expect(router.state.location.pathname).toBe(`${base}/intro`);
    expect(lastToast()).toBe('선생님께 말씀하세요');
    const ev = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });

  it('session state survives a reload (sessionStorage) and corrupt data is ignored', async () => {
    useSessionStore.getState().setLocked(true);
    const saved = sessionStorage.getItem(SESSION_STORAGE_KEY)!;
    useSessionStore.setState({ locked: false });
    sessionStorage.setItem(SESSION_STORAGE_KEY, saved);
    await useSessionStore.persist.rehydrate();
    expect(useSessionStore.getState().locked).toBe(true);
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ state: { locked: 'x', lessons: { a: 1 } }, version: 1 }));
    useSessionStore.setState({ locked: false, lessons: {} });
    await useSessionStore.persist.rehydrate();
    expect(useSessionStore.getState().locked).toBe(false);
    expect(useSessionStore.getState().lessons).toEqual({});
  });
});

describe('resume offer (never a silent jump)', { timeout: SLOW }, () => {
  const saved = { labId: 'making', lessonSlug: 'gear-car-01', stepId: 'exp-gear-pair', stepNumber: 10, band: 'g5-6' as const, trialId: 'c', at: 1 };

  it('the overview offers 이어서 하기 and restores step, band and trial', async () => {
    usePrefsStore.setState({ positions: { 'making/gear-car-01': saved } });
    const router = renderAt(base);
    const offer = await screen.findByTestId('resume-offer', undefined, LOAD);
    expect(offer).toHaveTextContent('10단계');
    fireEvent.click(offer);
    await waitFor(() => expect(router.state.location.pathname).toBe(`${base}/exp-gear-pair`));
    expect(router.state.location.search).toContain('band=g5-6');
    expect(useSessionStore.getState().lessons['making/gear-car-01']?.activeTrial?.['exp-gear-pair']).toBe('c');
  });

  it('opening the first step shows a banner instead of jumping', async () => {
    usePrefsStore.setState({ positions: { 'making/gear-car-01': saved } });
    const router = renderAt(at('intro'));
    const banner = await screen.findByTestId('resume-banner', undefined, LOAD);
    expect(router.state.location.pathname).toBe(`${base}/intro`);
    fireEvent.click(within(banner).getByRole('button', { name: '이어서 하기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`${base}/exp-gear-pair`));
  });
});
