import { create } from 'zustand';

interface AnnounceState {
  message: string;
  nonce: number;
  announce: (message: string) => void;
}
export const useAnnounceStore = create<AnnounceState>((set) => ({
  message: '',
  nonce: 0,
  announce: (message) => set((s) => ({ message, nonce: s.nonce + 1 })),
}));

/** Announce text to screen readers via the shared polite live region. */
export function announce(message: string): void {
  useAnnounceStore.getState().announce(message);
}
