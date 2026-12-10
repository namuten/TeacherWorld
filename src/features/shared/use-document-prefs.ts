import { useEffect } from 'react';
import { usePrefsStore } from './prefs-store';

/** Mirrors prefs onto <html> data attributes consumed by the CSS tokens. */
export function useDocumentPrefs(): void {
  const fontScale = usePrefsStore((s) => s.fontScale);
  const highContrast = usePrefsStore((s) => s.highContrast);
  const motion = usePrefsStore((s) => s.motion);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scale = String(fontScale);
    if (highContrast) root.dataset.contrast = 'high';
    else delete root.dataset.contrast;
    if (motion === 'system') delete root.dataset.motion;
    else root.dataset.motion = motion;
  }, [fontScale, highContrast, motion]);
}

/** Effective reduced-motion flag (prefs override, else OS setting). */
export function useReducedMotion(): boolean {
  const motion = usePrefsStore((s) => s.motion);
  if (motion !== 'system') return motion === 'reduced';
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}
