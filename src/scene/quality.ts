/** 3D quality setting (A01-10). `auto` resolves to low or high at run time. */
export type QualitySetting = 'auto' | 'low' | 'high';
export type ResolvedQuality = 'low' | 'high';

export interface QualityProfile {
  /** R3F Canvas `dpr` (number or [min, max]). */
  readonly dpr: number | readonly [number, number];
  readonly antialias: boolean;
  readonly shadows: boolean;
  /** Directional light shadow map size (square). */
  readonly shadowMapSize: number;
}

const PROFILES: Readonly<Record<ResolvedQuality, QualityProfile>> = {
  low: { dpr: 1, antialias: false, shadows: false, shadowMapSize: 0 },
  high: { dpr: [1, 1.5], antialias: true, shadows: true, shadowMapSize: 2048 },
};

export function qualityProfile(q: ResolvedQuality): QualityProfile {
  return PROFILES[q];
}

/** Auto starts at high and only ever steps down (no flicker within a session). */
export const AUTO_START: ResolvedQuality = 'high';
/** Below this measured FPS over the sample window, auto drops to low. */
export const AUTO_MIN_FPS = 45;
/** Seconds of *animating* frames to measure before deciding. */
export const AUTO_SAMPLE_SECONDS = 2;
/**
 * A frame counts as animating when it follows the previous frame within this gap (s). The
 * frameloop is demand-driven: an idle invalidate is an isolated frame; a running sim, a solution
 * tween or an orbit produces back-to-back frames.
 */
export const AUTO_CONTINUOUS_GAP = 0.1;
/**
 * While an animation is known to be running (sim running, solution tween, camera transition) a
 * frame counts up to this gap, so a device rendering below 10 fps is measured as slow instead of
 * being mistaken for idle (QA S4 #3).
 */
export const AUTO_ANIMATING_GAP = 0.5;

/**
 * Pure FPS sampler for auto quality. Feed it frame timestamps (seconds); it returns the decision
 * once enough animating time is collected, `null` before that. Isolated frames are ignored, so an
 * app that never animates stays at the start level.
 */
export function createFpsSampler(minFps = AUTO_MIN_FPS, seconds = AUTO_SAMPLE_SECONDS, gap = AUTO_CONTINUOUS_GAP, animatingGap = AUTO_ANIMATING_GAP) {
  let last: number | null = null;
  let time = 0;
  let frames = 0;
  let decided: ResolvedQuality | null = null;
  return {
    /** `animating`: an animation is known to be active, so a long gap means slow, not idle. */
    frame(t: number, animating = false): ResolvedQuality | null {
      if (decided) return decided;
      const dt = last === null ? Infinity : t - last;
      last = t;
      if (dt > (animating ? animatingGap : gap) || dt <= 0) return null;
      time += dt;
      frames++;
      if (time >= seconds) decided = frames / time < minFps ? 'low' : 'high';
      return decided;
    },
    get fps(): number {
      return time > 0 ? frames / time : 0;
    },
  };
}
