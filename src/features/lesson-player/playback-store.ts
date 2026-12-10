import { create } from 'zustand';
import type { ScriptPlayback } from '@/scene';

/**
 * The running "조립 시연" (scene ScriptPlayback). Only one at a time; cancelled on step change,
 * reset, student lock and unmount so scripted commands never land on another step's assembly.
 */
interface PlaybackState {
  handle: ScriptPlayback | null;
  start: (h: ScriptPlayback) => void;
  cancel: () => void;
  skip: () => void;
}

export const usePlayback = create<PlaybackState>((set, get) => ({
  handle: null,
  start: (h) => {
    get().handle?.cancel();
    set({ handle: h });
    void h.done.then(() => {
      if (get().handle === h) set({ handle: null });
    });
  },
  cancel: () => {
    const h = get().handle;
    if (!h) return;
    set({ handle: null });
    h.cancel();
  },
  skip: () => get().handle?.skipToEnd(),
}));
