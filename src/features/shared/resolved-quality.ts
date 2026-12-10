import { create } from 'zustand';

/**
 * Last 3D quality the Workspace reported (`qualityResolved`, A01-10), for Settings ("자동 → 낮음").
 * In memory only: auto re-measures every session.
 */
export const useResolvedQuality = create<{ resolved: { setting: 'auto' | 'low' | 'high'; quality: 'low' | 'high' } | null }>()(() => ({ resolved: null }));
