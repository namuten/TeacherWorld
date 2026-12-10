import { useCallback, useEffect, useState } from 'react';
import { createFullscreenEscClassifier, type FullscreenChange } from './fullscreen-esc';

/** One classifier for the page (several hooks use fullscreen); see fullscreen-esc.ts. */
const classifier = createFullscreenEscClassifier();
let lastChange: FullscreenChange = 'entered';
/** When fullscreen last ended. */
let lastOutAt = -Infinity;
/**
 * A request right after fullscreen ended overlaps WebKit's exit transition: the new fullscreen is
 * dropped at once (two fullscreenchange events, both without an element) and WebKit then swallows the
 * next Esc with no keydown and no event at all (Stage 6 recheck2, F → F5 in 8 ms). Wait out the
 * transition; the click/key activation is still valid this soon.
 */
export const REENTER_GAP_MS = 200;
/**
 * Bumped by every enter() and exit() call (before any early return): an enter() still waiting out the
 * gap gives up if anything newer happened meanwhile — rapid F, or F → F5 → Esc, left the page in
 * fullscreen with presentation off (Stage 6 recheck3 minor).
 */
let enterToken = 0;
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) lastOutAt = performance.now();
    lastChange = classifier.change(!!document.fullscreenElement);
  });
}

/** How the latest fullscreenchange was classified; only 'user' leaving counts as an Esc. */
export function lastFullscreenChange(): FullscreenChange {
  return lastChange;
}
/** `controls.escape()` handled an Esc keydown (it may be followed by the browser leaving fullscreen). */
export function noteEscHandled(): void {
  classifier.escHandled(typeof document !== 'undefined' && !!document.fullscreenElement);
}

/** Fullscreen API wrapper. Requests can fail (no user gesture, iPadOS limits) — failures are swallowed. */
export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => typeof document !== 'undefined' && !!document.fullscreenElement);
  useEffect(() => {
    listen();
    const on = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const enter = useCallback(async () => {
    const token = ++enterToken;
    const el = document.documentElement;
    if (document.fullscreenElement || typeof el.requestFullscreen !== 'function') return;
    listen();
    const wait = lastOutAt + REENTER_GAP_MS - performance.now();
    if (wait > 0) {
      await new Promise((r) => setTimeout(r, wait));
      if (token !== enterToken || document.fullscreenElement) return;
    }
    try {
      await el.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      /* not allowed here; presentation layout still applies */
    }
  }, []);
  const exit = useCallback(async () => {
    enterToken += 1;
    if (!document.fullscreenElement || typeof document.exitFullscreen !== 'function') return;
    listen();
    classifier.exitRequested();
    try {
      await document.exitFullscreen();
      // The exit transition starts now, even though its fullscreenchange may only come after a quick
      // re-entry request (WebKit): time the re-entry gap from here too.
      lastOutAt = performance.now();
    } catch {
      classifier.exitFailed();
    }
  }, []);
  return { isFullscreen, enter, exit };
}
