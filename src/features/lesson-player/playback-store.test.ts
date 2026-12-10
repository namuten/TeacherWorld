import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScriptPlayback } from '@/scene';
import { usePlayback } from './playback-store';

function fake() {
  let resolve!: () => void;
  const done = new Promise<void>((r) => (resolve = r));
  const h = { done, pause: vi.fn(), resume: vi.fn(), skipToEnd: vi.fn(), cancel: vi.fn() } satisfies ScriptPlayback;
  return { h, finish: resolve };
}

describe('playback store', () => {
  beforeEach(() => usePlayback.setState({ handle: null }));

  it('keeps one playback: a new one cancels the previous', () => {
    const a = fake();
    const b = fake();
    usePlayback.getState().start(a.h);
    usePlayback.getState().start(b.h);
    expect(a.h.cancel).toHaveBeenCalled();
    expect(usePlayback.getState().handle).toBe(b.h);
  });

  it('clears when it finishes, but a stale finish does not clear a newer playback', async () => {
    const a = fake();
    const b = fake();
    usePlayback.getState().start(a.h);
    usePlayback.getState().start(b.h);
    a.finish();
    await a.h.done;
    expect(usePlayback.getState().handle).toBe(b.h);
    b.finish();
    await b.h.done;
    expect(usePlayback.getState().handle).toBeNull();
  });

  it('cancel and skip reach the scene playback', () => {
    const a = fake();
    usePlayback.getState().start(a.h);
    usePlayback.getState().skip();
    expect(a.h.skipToEnd).toHaveBeenCalled();
    usePlayback.getState().cancel();
    expect(a.h.cancel).toHaveBeenCalled();
    expect(usePlayback.getState().handle).toBeNull();
  });
});
