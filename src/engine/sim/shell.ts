import type { InstanceId, PartCatalog, Pose, Vec3 } from '@/contracts';
import type {
  AssemblyEngine,
  AssemblyState,
  SimBuildResult,
  SimFrame,
  SimInput,
  SimInputSpec,
  SimOutputs,
  SimStatus,
  SimVisual,
  SimWarning,
  Simulation,
} from '../types';

/** Mutable per-frame state a scenario writes in `advance`. */
export interface FrameState {
  time: number;
  angle: Float32Array;
  groupIndexOf: Record<InstanceId, number>;
  rootOffset: Vec3;
  overrides: Record<InstanceId, Pose>;
  visuals: SimVisual[];
}

/** What a scenario implements; the shell handles status, locking, time scale and listeners. */
export interface ScenarioModel {
  build(state: AssemblyState, catalog: PartCatalog, inputs: readonly SimInput[]): SimBuildResult & { inputs?: readonly SimInputSpec[] };
  /** Advance by dt seconds (already time-scaled). Return 'paused' to stop (e.g. target turns reached). */
  advance(dt: number, f: FrameState): void | 'paused';
  reset(f: FrameState): void;
  setInput(id: string, value: number): void;
  outputs(f: FrameState): SimOutputs;
  /** Size of the per-group angle buffer after build. */
  groupCount(): number;
  groupIndexOf(): Record<InstanceId, number>;
}

export const EMPTY_OUTPUTS: SimOutputs = { perGroup: {}, perInstance: {} };

export function createSimulationShell(scenarioId: string, model: ScenarioModel, engine?: AssemblyEngine): Simulation {
  let status: SimStatus = 'idle';
  let built = false;
  let timeScale = 1;
  let inputs: readonly SimInputSpec[] = [];
  const statusFns = new Set<(s: SimStatus) => void>();
  const warnFns = new Set<(w: SimWarning) => void>();
  const f: FrameState = { time: 0, angle: new Float32Array(0), groupIndexOf: {}, rootOffset: [0, 0, 0], overrides: {}, visuals: [] };

  /** `force`: notify even when unchanged — build/stop/reset replace the rest frame, so listeners repaint / re-read outputs. */
  const setStatus = (s: SimStatus, force = false) => {
    if (s === status && !force) return;
    status = s;
    engine?.setSimulationLock(s === 'running' || s === 'paused');
    statusFns.forEach((fn) => fn(s));
  };
  const warn = (w: SimWarning) => warnFns.forEach((fn) => fn(w));

  const sim: Simulation = {
    kind: 'kinematic',
    scenarioId,
    get status() {
      return status;
    },
    get inputs() {
      return inputs;
    },
    build(state, catalog, ins) {
      if (status === 'running' || status === 'paused') setStatus('idle');
      const res = model.build(state, catalog, ins);
      inputs = res.inputs ?? [];
      f.angle = new Float32Array(model.groupCount());
      f.groupIndexOf = model.groupIndexOf();
      model.reset(f);
      built = res.ok;
      if (!res.ok) {
        warn(res.warning);
        setStatus(res.warning.kind === 'jammed' ? 'jammed' : 'idle', true);
        return { ok: false, warning: res.warning };
      }
      setStatus('idle', true);
      return { ok: true };
    },
    start() {
      if (built && status !== 'jammed') setStatus('running');
    },
    pause() {
      if (status === 'running') setStatus('paused');
    },
    stop() {
      model.reset(f);
      setStatus(status === 'jammed' ? 'jammed' : 'idle', true);
    },
    reset() {
      // Back to t = 0 *and* idle: releases the engine lock and always emits 'status' so the scene
      // repaints the rest frame (even idle → idle).
      model.reset(f);
      setStatus(status === 'jammed' ? 'jammed' : 'idle', true);
    },
    step(dt) {
      if (status !== 'running') return;
      const d = Math.min(Math.max(dt, 0), 1 / 20) * timeScale;
      f.time += d;
      if (model.advance(d, f) === 'paused') setStatus('paused');
    },
    setInput(id, value) {
      model.setInput(id, value);
      inputs = inputs.map((i) => (i.id === id ? { ...i, value } : i));
    },
    setTimeScale(scale) {
      timeScale = Math.min(2, Math.max(0.1, scale));
    },
    frame: (): SimFrame => f,
    outputs: () => (built ? model.outputs(f) : EMPTY_OUTPUTS),
    on(type: 'status' | 'warning', fn: ((s: SimStatus) => void) | ((w: SimWarning) => void)) {
      const set = (type === 'status' ? statusFns : warnFns) as Set<typeof fn>;
      set.add(fn);
      return () => {
        set.delete(fn);
      };
    },
  };
  return sim;
}
