import { usePrefsStore } from '../shared/prefs-store';

/** Unlock needs the PIN when one is configured (§3.8 / §4.1); otherwise a 2 s long-press. */
export function usePinRequired(): boolean {
  return usePrefsStore((s) => s.unlockMethod === 'pin' && s.unlockPin !== null);
}
