import { create } from 'zustand';

export interface ToastItem {
  id: number;
  text: string;
}
interface ToastState {
  items: ToastItem[];
  push: (text: string) => void;
  dismiss: (id: number) => void;
}
let seq = 0;
export const useToastStore = create<ToastState>((set) => ({
  items: [],
  push: (text) => set((s) => ({ items: [...s.items.slice(-2), { id: ++seq, text }] })),
  dismiss: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

/** Show a short polite message. */
export function toast(text: string): void {
  useToastStore.getState().push(text);
}
