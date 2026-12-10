// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createKeyboardDispatcher, normalizeKey } from './keyboard';

const key = (init: KeyboardEventInit, target: EventTarget = document.body) => {
  const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(e, 'target', { value: target });
  return e;
};

describe('normalizeKey', () => {
  it('derives keys from code so the Korean IME and layouts do not matter', () => {
    expect(normalizeKey({ code: 'KeyH', key: 'ㅗ' })).toBe('h');
    expect(normalizeKey({ code: 'KeyH', key: 'Process' })).toBe('h');
    expect(normalizeKey({ code: 'BracketLeft', key: '{' })).toBe('[');
    expect(normalizeKey({ code: 'Space', key: ' ' })).toBe('space');
    expect(normalizeKey({ code: 'PageDown', key: 'PageDown' })).toBe('pagedown');
    expect(normalizeKey({ code: 'Period', key: '.' })).toBe('.');
    expect(normalizeKey({ code: 'F5', key: 'F5' })).toBe('f5');
    expect(normalizeKey({ code: '', key: 'ArrowRight' })).toBe('arrowright');
  });
});

describe('keyboard dispatcher', () => {
  it('routes presenter-remote keys (PageDown / arrows / Space) to teacher bindings', () => {
    const d = createKeyboardDispatcher();
    const next = vi.fn();
    const prev = vi.fn();
    d.setTeacherBindings([
      { key: 'pagedown', run: next },
      { key: 'arrowright', run: next },
      { key: 'space', run: next },
      { key: 'pageup', run: prev },
    ]);
    expect(d.handle(key({ code: 'PageDown', key: 'PageDown' }))).toBe(true);
    expect(d.handle(key({ code: 'ArrowRight', key: 'ArrowRight' }))).toBe(true);
    expect(d.handle(key({ code: 'Space', key: ' ' }))).toBe(true);
    expect(d.handle(key({ code: 'PageUp', key: 'PageUp' }))).toBe(true);
    expect(next).toHaveBeenCalledTimes(3);
    expect(prev).toHaveBeenCalledTimes(1);
  });

  it('gives teacher keys priority over scene keys and matches modifiers exactly', () => {
    const d = createKeyboardDispatcher();
    const spotlight = vi.fn();
    const undo = vi.fn();
    const orbit = vi.fn();
    d.setTeacherBindings([{ key: 'z', run: spotlight }]);
    const off = d.registerSceneKeys([
      { key: 'z', mod: true, run: undo },
      { key: 'z', run: orbit },
      { key: 'q', run: orbit },
    ]);
    d.handle(key({ code: 'KeyZ', key: 'z' }));
    expect(spotlight).toHaveBeenCalledTimes(1);
    expect(orbit).not.toHaveBeenCalled();
    d.handle(key({ code: 'KeyZ', key: 'z', ctrlKey: true }));
    expect(undo).toHaveBeenCalledTimes(1);
    d.handle(key({ code: 'KeyQ', key: 'q' }));
    expect(orbit).toHaveBeenCalledTimes(1);
    off();
    expect(d.handle(key({ code: 'KeyQ', key: 'q' }))).toBe(false);
  });

  it('drops scene keys while disabled, ignores auto-repeat unless allowed, and ignores text fields', () => {
    const d = createKeyboardDispatcher();
    const orbit = vi.fn();
    const next = vi.fn();
    d.setTeacherBindings([{ key: 'arrowright', run: next }]);
    d.registerSceneKeys([{ key: 'e', repeat: true, run: orbit }]);
    d.setSceneEnabled(false);
    expect(d.handle(key({ code: 'KeyE', key: 'e' }))).toBe(false);
    d.setSceneEnabled(true);
    expect(d.handle(key({ code: 'KeyE', key: 'e', repeat: true }))).toBe(true);
    expect(d.handle(key({ code: 'ArrowRight', key: 'ArrowRight', repeat: true }))).toBe(false);
    const input = document.createElement('input');
    expect(d.handle(key({ code: 'ArrowRight', key: 'ArrowRight' }, input))).toBe(false);
    expect(next).not.toHaveBeenCalled();
  });

  it('matches "?" as shift + slash', () => {
    const d = createKeyboardDispatcher();
    const help = vi.fn();
    d.setTeacherBindings([{ key: '/', shift: true, run: help }]);
    expect(d.handle(key({ code: 'Slash', key: '/' }))).toBe(false);
    expect(d.handle(key({ code: 'Slash', key: '?', shiftKey: true }))).toBe(true);
    expect(help).toHaveBeenCalledTimes(1);
  });
});
