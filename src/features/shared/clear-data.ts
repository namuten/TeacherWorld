import { useSessionStore } from '../lesson-player/session-store';
import { usePrefsStore } from './prefs-store';

/** Settings → Data: preferences, saved positions and the in-class session (sessionStorage) all go. */
export function clearAllData(): void {
  usePrefsStore.getState().clearAll();
  useSessionStore.setState({ lessons: {}, locked: false, timer: { durationSec: 180, endsAt: null, remainingSec: 180 } });
}
