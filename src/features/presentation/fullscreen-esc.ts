/**
 * Fullscreen exit classifier (pure, no React/DOM) — "one physical Esc, one layer" (Stage 6 recheck2).
 *
 * Browsers hand us an Esc in fullscreen in different ways:
 * - WebKit/Firefox/real Chrome: the browser leaves fullscreen and sends **no** keydown.
 * - Headless Chromium (and a keydown handled in fullscreen generally): a keydown, possibly followed
 *   by the browser leaving fullscreen as well — the same press twice.
 * - Our own `exit()` (F / toggle) also ends in a fullscreenchange, which can land late (Chromium
 *   ~300 ms), even after F re-entered presentation.
 *
 * State, all explicit:
 * - `session`: increments on every fullscreenchange *into* fullscreen.
 * - `ownExit`: the session in which `exit()` asked to leave; cleared by the next fullscreenchange of
 *   any kind and when `exitFullscreen()` rejects. *Not* by a new enter request: WebKit can deliver the
 *   exit's change after F5 already requested fullscreen again (exit → enter → change(out) →
 *   change(in)), and that late change is still ours.
 * - `escMark`: an Esc keydown that `controls.escape()` actually handled while in fullscreen (so not a
 *   dialog's cancel, not locked/modified/repeat — the dispatcher filters those); consumed when it
 *   pairs with an exit, cleared on entering fullscreen.
 *
 * A fullscreenchange to "not fullscreen" is then exactly one of:
 * - 'own': the exit we requested in this session;
 * - 'paired': the browser leaving after an Esc we already handled (within `ESC_PAIR_MS`, same session);
 * - 'user': a person pressed Esc / used the browser's exit UI — treat it as our Esc.
 */
export type FullscreenChange = 'entered' | 'own' | 'paired' | 'user';
export const ESC_PAIR_MS = 500;

export interface FullscreenEscClassifier {
  /** `exit()` is about to call `document.exitFullscreen()`. */
  exitRequested(): void;
  /** `document.exitFullscreen()` rejected: no exit is coming. */
  exitFailed(): void;
  /** `controls.escape()` handled an Esc keydown; `inFullscreen` = a fullscreen element exists now. */
  escHandled(inFullscreen: boolean): void;
  /** A `fullscreenchange` event; `inFullscreen` = `!!document.fullscreenElement` at that moment. */
  change(inFullscreen: boolean): FullscreenChange;
}

export function createFullscreenEscClassifier(now: () => number = () => performance.now()): FullscreenEscClassifier {
  let session = 0;
  let ownExit: number | null = null;
  let escMark: { session: number; at: number } | null = null;
  return {
    exitRequested: () => {
      ownExit = session;
    },
    exitFailed: () => {
      ownExit = null;
    },
    escHandled: (inFullscreen) => {
      escMark = inFullscreen ? { session, at: now() } : null;
    },
    change: (inFullscreen) => {
      if (inFullscreen) {
        session += 1;
        ownExit = null;
        escMark = null;
        return 'entered';
      }
      const own = ownExit === session;
      ownExit = null;
      if (own) return 'own';
      const mark = escMark;
      escMark = null;
      if (mark && mark.session === session && now() - mark.at < ESC_PAIR_MS) return 'paired';
      return 'user';
    },
  };
}
