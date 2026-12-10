import gsap from 'gsap';
import type { EngineCommand, Pose, SavedAssembly } from '@/contracts';
import type { AssemblyEngine } from '@/engine';
import type { TweenMap } from './Assembly';
import { chunkSolution } from './solution-chunks';
import type { ScriptPlayback } from './types';

const ENTRY_OFFSET: readonly [number, number, number] = [0, 4, 3];

export interface PlayOptions {
  readonly engine: AssemblyEngine;
  readonly start?: SavedAssembly;
  readonly solution: readonly EngineCommand[];
  readonly tweens: TweenMap;
  readonly invalidate: () => void;
  readonly speed?: number;
  readonly reducedMotion?: boolean;
}

/**
 * Animated "show solution" (contract §12): reset to the step start, then dispatch each chunk
 * (source 'script', one undo entry each) and tween changed parts from their previous pose.
 */
export function playScript({ engine, start, solution, tweens, invalidate, speed = 1, reducedMotion = false }: PlayOptions): ScriptPlayback {
  if (start) engine.dispatch({ type: 'loadAssembly', assembly: start }, { source: 'script' });
  const chunks = chunkSolution(solution);
  const dur = reducedMotion ? 0 : 0.7 / speed;
  const gap = reducedMotion ? 0.05 : 0.35 / speed;
  let next = 0;
  let resolve!: () => void;
  const done = new Promise<void>((r) => (resolve = r));

  const apply = (chunk: EngineCommand[]) => {
    const before = engine.store.getState().assembly.instances;
    const res = engine.dispatch({ type: 'transaction', label: 'solution', commands: chunk }, { source: 'script' });
    next++;
    if (!res.ok || dur === 0) return;
    const progress = { p: 0 };
    for (const inst of Object.values(res.state.instances)) {
      const prev = before[inst.id];
      if (prev && prev.pose === inst.pose) continue;
      const from: Pose = prev?.pose ?? {
        position: [inst.pose.position[0] + ENTRY_OFFSET[0], inst.pose.position[1] + ENTRY_OFFSET[1], inst.pose.position[2] + ENTRY_OFFSET[2]],
        rotation: inst.pose.rotation,
      };
      tweens.set(inst.id, { from, progress });
    }
    gsap.to(progress, { p: 1, duration: dur, ease: 'power2.out', onUpdate: invalidate, onComplete: invalidate });
    invalidate();
  };

  const tl = gsap.timeline({ onComplete: () => resolve() });
  chunks.forEach((chunk) => {
    tl.call(() => apply(chunk));
    tl.to({}, { duration: dur + gap });
  });

  const finish = (applyRest: boolean) => {
    tl.kill();
    if (applyRest && next < chunks.length) {
      engine.dispatch({ type: 'transaction', label: 'solution', commands: chunks.slice(next).flat() }, { source: 'script' });
      next = chunks.length;
    }
    tweens.clear();
    invalidate();
    resolve();
  };

  return {
    done,
    pause: () => void tl.pause(),
    resume: () => void tl.resume(),
    skipToEnd: () => finish(true),
    cancel: () => finish(false),
  };
}

export { chunkSolution };
