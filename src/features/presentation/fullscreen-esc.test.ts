import { describe, expect, it } from 'vitest';
import { ESC_PAIR_MS, createFullscreenEscClassifier, type FullscreenChange } from './fullscreen-esc';

/**
 * Event-order table (Stage 6 recheck2). Steps:
 * - `exitReq` / `exitFail`: what exit() tells the classifier;
 * - `in` / `out`: a fullscreenchange with / without a fullscreen element (its classification is recorded);
 * - `esc` / `escOutside`: controls.escape() handled an Esc keydown in / outside fullscreen;
 * - `wait:<ms>`: time passes.
 * Dialog-cancel, locked, Shift+Esc and repeat keydowns never reach controls.escape() (the dispatcher
 * filters them), so they appear as *no* `esc` step.
 */
type Step = 'exitReq' | 'exitFail' | 'in' | 'out' | 'esc' | 'escOutside' | `wait:${number}`;

function run(steps: readonly Step[]): FullscreenChange[] {
  let t = 1000;
  const c = createFullscreenEscClassifier(() => t);
  const out: FullscreenChange[] = [];
  for (const s of steps) {
    if (s.startsWith('wait:')) t += Number(s.slice(5));
    else if (s === 'exitReq') c.exitRequested();
    else if (s === 'exitFail') c.exitFailed();
    else if (s === 'esc') c.escHandled(true);
    else if (s === 'escOutside') c.escHandled(false);
    else out.push(c.change(s === 'in'));
  }
  return out;
}

const cases: [string, Step[], FullscreenChange[]][] = [
  ['user Esc in WebKit/Firefox/real Chrome: native exit, no keydown', ['in', 'wait:5000', 'out'], ['entered', 'user']],
  ['our own exit (F) is ours', ['in', 'exitReq', 'out'], ['entered', 'own']],
  ['late Chromium exit: F re-enters before the exit lands (enter returns early, no request)', ['in', 'exitReq', 'wait:300', 'out'], ['entered', 'own']],
  [
    'WebKit recheck2 trace: exit → enter → change → change (both "in") → a real Esc minutes later is the user',
    ['in', 'exitReq', 'in', 'in', 'wait:120000', 'out'],
    ['entered', 'entered', 'entered', 'user'],
  ],
  [
    'WebKit recheck2 #2: exit → enter request → the exit change lands late (out) → the new one (in): still ours',
    ['in', 'exitReq', 'out', 'in', 'wait:5000', 'out'],
    ['entered', 'own', 'entered', 'user'],
  ],
  ['rejected exitFullscreen(): the next exit is the user', ['in', 'exitReq', 'exitFail', 'wait:2000', 'out'], ['entered', 'user']],
  ['handled Esc keydown, then the browser leaves too: one press', ['in', 'esc', 'wait:50', 'out'], ['entered', 'paired']],
  ['the pair mark is consumed: a second exit after re-entering is the user', ['in', 'esc', 'out', 'in', 'out'], ['entered', 'paired', 'entered', 'user']],
  ['a handled Esc long before the exit is not the same press', ['in', 'esc', `wait:${ESC_PAIR_MS + 1}`, 'out'], ['entered', 'user']],
  ['a mark from the previous session never pairs', ['in', 'esc', 'in', 'out'], ['entered', 'entered', 'user']],
  ['Esc handled outside fullscreen, then F and a fast native Esc: two presses', ['escOutside', 'in', 'wait:30', 'out'], ['entered', 'user']],
  ['dialog Esc (cancel, keydown not handled by controls) then a quick native Esc: the user', ['in', 'wait:100', 'out'], ['entered', 'user']],
  ['locked Esc (unbound, not handled) then a native exit: the user', ['in', 'wait:10', 'out'], ['entered', 'user']],
  ['Shift+Esc (no binding matches) then a native exit: the user', ['in', 'wait:10', 'out'], ['entered', 'user']],
  ['Esc handled in fullscreen, and an own exit in the same frame: ours wins', ['in', 'esc', 'exitReq', 'out'], ['entered', 'own']],
  ['an own-exit token survives no change: cleared after the first exit', ['in', 'exitReq', 'out', 'in', 'out'], ['entered', 'own', 'entered', 'user']],
];

describe('fullscreen Esc classifier (event-order table)', () => {
  it.each(cases)('%s', (_name, steps, expected) => {
    expect(run(steps)).toEqual(expected);
  });

  it('is independent per instance (no shared state)', () => {
    expect(run(['in', 'exitReq'])).toEqual(['entered']);
    expect(run(['in', 'out'])).toEqual(['entered', 'user']);
  });
});
