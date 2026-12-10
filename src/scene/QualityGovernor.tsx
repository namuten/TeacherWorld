import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { createFpsSampler, type ResolvedQuality } from './quality';

/**
 * Auto quality (A01-10): samples only animating frames (back-to-back renders) and reports once
 * whether the device holds AUTO_MIN_FPS at the start level. Mounted only while quality = 'auto'
 * and undecided; never steps back up.
 */
export function QualityGovernor({
  onResolve,
  isAnimating = () => false,
}: {
  readonly onResolve: (q: ResolvedQuality, fps: number) => void;
  /** True while a sim runs, a solution tween plays or the camera transitions (see AUTO_ANIMATING_GAP). */
  readonly isAnimating?: () => boolean;
}) {
  const sampler = useRef(createFpsSampler());
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    // Wall-clock (not the R3F clock: reading it would disturb the loop's own delta).
    const d = sampler.current.frame(performance.now() / 1000, isAnimating());
    if (!d) return;
    done.current = true;
    onResolve(d, sampler.current.fps);
  });
  return null;
}
