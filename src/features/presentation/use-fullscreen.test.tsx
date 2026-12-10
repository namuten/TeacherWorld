// @vitest-environment jsdom
/** Stage 6 recheck3 minor: an enter() still waiting out the re-entry gap must not fire once superseded. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REENTER_GAP_MS, useFullscreen } from './use-fullscreen';

let fsEl: Element | null = null;
const change = () => document.dispatchEvent(new Event('fullscreenchange'));
const request = vi.fn(() => {
  fsEl = document.documentElement;
  change();
  return Promise.resolve();
});
const exitFs = vi.fn(() => {
  fsEl = null;
  change();
  return Promise.resolve();
});
const past = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));

beforeEach(() => {
  fsEl = null;
  request.mockClear();
  exitFs.mockClear();
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fsEl });
  Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: request });
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFs });
});
afterEach(() => {
  Reflect.deleteProperty(document, 'fullscreenElement');
  Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
  Reflect.deleteProperty(document, 'exitFullscreen');
});

/** In fullscreen, then left it just now: the next enter() has to wait out the gap. */
async function justLeft() {
  const { result } = renderHook(() => useFullscreen());
  await act(() => result.current.enter());
  await past(REENTER_GAP_MS + 20);
  await act(() => result.current.exit());
  request.mockClear();
  return result;
}

describe('useFullscreen enter() during the re-entry gap', () => {
  it('an exit() while it waits cancels it: no fullscreen behind a closed presentation', async () => {
    const fs = await justLeft();
    let pending!: Promise<void>;
    act(() => {
      pending = fs.current.enter(); // F: back into presentation, waiting
    });
    await act(() => fs.current.exit()); // F again before the gap ends (not fullscreen: early return)
    await act(() => pending);
    await past(REENTER_GAP_MS + 20);
    expect(request).not.toHaveBeenCalled();
    expect(document.fullscreenElement).toBeNull();
  });

  it('a newer enter() while it waits: exactly one request', async () => {
    const fs = await justLeft();
    let first!: Promise<void>;
    let second!: Promise<void>;
    act(() => {
      first = fs.current.enter();
    });
    await past(50);
    act(() => {
      second = fs.current.enter();
    });
    // Both wake at the same deadline (the gap counts from the exit), so this outcome holds with or
    // without the token today; the token makes it independent of that coincidence.
    await act(() => Promise.all([first, second]));
    expect(request).toHaveBeenCalledTimes(1);
    expect(document.fullscreenElement).not.toBeNull();
  });

  it('with nothing newer it still enters after the gap', async () => {
    const fs = await justLeft();
    await act(() => fs.current.enter());
    expect(request).toHaveBeenCalledTimes(1);
    expect(document.fullscreenElement).not.toBeNull();
  });
});
