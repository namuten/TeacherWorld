import { describe, expect, it, vi } from 'vitest';
import type { AssemblyEngine } from '@/engine';
import { sceneKeyBindings } from './scene-keys';
import type { WorkspaceApi } from './types';

const undo = vi.fn(() => true);
const redo = vi.fn(() => true);
const engine = { undo, redo } as unknown as AssemblyEngine;
const rotateBy = vi.fn();
const zoomBy = vi.fn();
const reset = vi.fn();
const api = { camera: { rotateBy, zoomBy, reset } } as unknown as WorkspaceApi;
const ev = {} as KeyboardEvent;

describe('sceneKeyBindings', () => {
  it('maps q/e to camera orbit and mod+z / mod+shift+z to undo/redo in full mode', () => {
    const b = sceneKeyBindings(engine, api, 'full');
    const find = (key: string, shift = false) => b.find((x) => x.key === key && !!x.shift === shift);
    find('q')?.run(ev);
    find('e')?.run(ev);
    expect(rotateBy.mock.calls.map((c) => c[0] as number)).toEqual([-Math.PI / 4, Math.PI / 4]); // 45° steps
    expect(find('q')?.repeat).toBeFalsy(); // no auto-repeat on orbit
    find('z')?.run(ev);
    find('z', true)?.run(ev);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(redo).toHaveBeenCalledTimes(1);
  });

  it('view-only exposes camera keys only', () => {
    expect(sceneKeyBindings(engine, api, 'view-only').map((x) => x.key)).toEqual(['q', 'e', '+', '+', '=', '=', '-', '-', '0', 'c']);
  });

  it('+ / = / numpad + zoom in and - zooms out (repeat allowed); 0 and C reset', () => {
    const b = sceneKeyBindings(engine, api, 'view-only');
    for (const x of b.filter((k) => k.key === '+' || k.key === '=' || k.key === '-')) {
      expect(x.repeat).toBe(true);
      x.run(ev);
    }
    expect(zoomBy.mock.calls.map((c) => (c[0] as number) > 1)).toEqual([true, true, true, true, false, false]);
    b.filter((k) => k.key === '0' || k.key === 'c').forEach((k) => k.run(ev));
    expect(reset).toHaveBeenCalledTimes(2);
  });
});

describe('zoom keys as the player dispatcher delivers them (normalised by code, shift kept)', () => {
  // keyboard.ts: Equal / NumpadAdd → '=', Minus / NumpadSubtract → '-'; shift must match exactly.
  const match = (b: ReturnType<typeof sceneKeyBindings>, key: string, shift: boolean) => b.find((x) => x.key === key && !!x.shift === shift && !x.mod);
  it.each([
    ['Shift+= (+)', '=', true, 'in'],
    ['=', '=', false, 'in'],
    ['NumpadAdd', '=', false, 'in'],
    ['-', '-', false, 'out'],
    ['Shift+- (_)', '-', true, 'out'],
    ['NumpadSubtract', '-', false, 'out'],
  ] as const)('%s zooms %s', (_label, key, shift, dir) => {
    zoomBy.mockClear();
    const b = sceneKeyBindings(engine, api, 'view-only');
    match(b, key, shift)!.run(ev);
    expect((zoomBy.mock.calls[0]![0] as number) > 1).toBe(dir === 'in');
  });
});
