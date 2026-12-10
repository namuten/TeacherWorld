import { create } from 'zustand';

/** Ephemeral player UI state (not persisted). */
export type PanelTab = 'instruction' | 'hints' | 'teacher';

/**
 * Player overlays, **topmost first**. One list drives both Esc (`closeTop`) and the render order in
 * PlayerPage (rendered bottom-up, so later siblings paint on top at equal z). Modal dialogs sit in the
 * browser top layer anyway; timeUp (z-50) is above the z-40 screens.
 */
export const OVERLAY_STACK = ['help', 'confirmReset', 'pinOpen', 'timeUp', 'blank', 'spotlight', 'timerOpen'] as const;
export type OverlayKey = (typeof OVERLAY_STACK)[number];
interface PlayerUiState {
  blank: boolean;
  spotlight: boolean;
  help: boolean;
  timerOpen: boolean;
  confirmReset: boolean;
  /** Timer reached 0: large centre overlay (§3.7) until dismissed. */
  timeUp: boolean;
  /** Student-mode PIN unlock dialog (§4.1, when a PIN is configured). */
  pinOpen: boolean;
  tab: PanelTab;
  /** Selected hotspot id on an observe-model step (its description shows in the detail panel). */
  hotspot: string | null;
  /** Observe prompt shown in the presentation caption (stepped by the teacher). */
  promptIndex: number;
  /** Selected part instance in the workspace (set from the scene's selection event). */
  selected: string | null;
  set: (p: Partial<Omit<PlayerUiState, 'set' | 'closeTop'>>) => void;
  /** Close the topmost overlay; returns false when nothing was open. */
  closeTop: () => boolean;
}
export const usePlayerUi = create<PlayerUiState>((set, get) => ({
  blank: false,
  spotlight: false,
  help: false,
  timerOpen: false,
  confirmReset: false,
  timeUp: false,
  pinOpen: false,
  tab: 'instruction',
  hotspot: null,
  promptIndex: 0,
  selected: null,
  set: (p) => set(p),
  closeTop: () => {
    const s = get();
    for (const k of OVERLAY_STACK) {
      if (s[k]) {
        set({ [k]: false });
        return true;
      }
    }
    return false;
  },
}));

