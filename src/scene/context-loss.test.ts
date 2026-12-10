// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTEXT_RESTORE_TIMEOUT_MS, watchContextLoss } from './context-loss';
import { hasWebGL } from './webgl';

function setup() {
  const canvas = document.createElement('canvas');
  const h = { onLost: vi.fn(), onRestored: vi.fn(), onGiveUp: vi.fn(), invalidate: vi.fn() };
  const off = watchContextLoss(canvas, h);
  const fire = (type: string) => {
    const e = new Event(type, { cancelable: true });
    canvas.dispatchEvent(e);
    return e;
  };
  return { h, off, fire };
}

describe('watchContextLoss (A01-12)', () => {
  afterEach(() => vi.useRealTimers());

  it('prevents default on loss (allows restore), then redraws and reports on restore', () => {
    vi.useFakeTimers();
    const { h, fire } = setup();
    const e = fire('webglcontextlost');
    expect(e.defaultPrevented).toBe(true);
    expect(h.onLost).toHaveBeenCalledOnce();
    fire('webglcontextrestored');
    expect(h.invalidate).toHaveBeenCalledOnce(); // demand frameloop: no blank canvas after restore
    expect(h.onRestored).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(CONTEXT_RESTORE_TIMEOUT_MS * 2);
    expect(h.onGiveUp).not.toHaveBeenCalled();
  });

  it('gives up (fallback) when the context is not restored in time', () => {
    vi.useFakeTimers();
    const { h, fire } = setup();
    fire('webglcontextlost');
    vi.advanceTimersByTime(CONTEXT_RESTORE_TIMEOUT_MS - 1);
    expect(h.onGiveUp).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(h.onGiveUp).toHaveBeenCalledOnce();
  });

  it('unsubscribes and cancels a pending give-up', () => {
    vi.useFakeTimers();
    const { h, off, fire } = setup();
    fire('webglcontextlost');
    off();
    vi.advanceTimersByTime(CONTEXT_RESTORE_TIMEOUT_MS);
    fire('webglcontextlost');
    expect(h.onGiveUp).not.toHaveBeenCalled();
    expect(h.onLost).toHaveBeenCalledOnce();
  });
});

describe('hasWebGL requires WebGL2 (three ≥ r163)', () => {
  afterEach(() => vi.restoreAllMocks());
  const ctx = (kinds: string[]) =>
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((k: string) => (kinds.includes(k) ? ({} as RenderingContext) : null)) as never);

  it('true with WebGL2', () => {
    ctx(['webgl2', 'webgl']);
    expect(hasWebGL()).toBe(true);
  });
  it('false on a WebGL1-only browser (renderer would throw) — fallback instead', () => {
    ctx(['webgl']);
    expect(hasWebGL()).toBe(false);
  });
  it('false when getContext throws', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(hasWebGL()).toBe(false);
  });
});
