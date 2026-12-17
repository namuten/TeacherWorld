import { useEffect, useMemo, useState } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { ExperimentStep } from '@/contracts';
import { emptySnapshot, type SimInputSpec, type SimOutputs, type SimStatus, type SimWarning, type Simulation } from '@/engine';
import { usePlayer } from './player-context';
import { createStepSimulation } from './sim-factory';

const OUTPUT_POLL_MS = 250;
const IDLE_STORE = createStore(() => emptySnapshot());

export interface StepSimulationState {
  readonly sim: Simulation | null;
  readonly inputs: readonly SimInputSpec[];
  readonly status: SimStatus;
  readonly outputs: SimOutputs | null;
  readonly warning: SimWarning | null;
  readonly speed: number;
  readonly setSpeed: (x: number) => void;
  readonly run: () => void;
  readonly pause: () => void;
  readonly reset: () => void;
  /** Stop and unlock the engine (before loading another trial). */
  readonly stop: () => void;
  readonly setInput: (id: string, value: number) => void;
}

/** Simulation lifecycle for an experiment step + trial (see `useSimulationState`). */
export function useStepSimulation(step: ExperimentStep | null, trialId: string | null): StepSimulationState {
  const { runtime } = usePlayer();
  const engine = runtime?.engine ?? null;
  const sim = useMemo(() => (step && engine ? createStepSimulation(step, trialId, engine) : null), [step, trialId, engine]);
  return useSimulationState(sim);
}

/**
 * Lifecycle and actions for a simulation (experiment trial or observe `assembly` subject). Rebuilds
 * whenever the assembly changes while idle (e.g. a trial load). Outputs are polled at 4 Hz while
 * running — never per frame into React; the scene advances and animates the simulation itself.
 */
export function useSimulationState(sim: Simulation | null): StepSimulationState {
  const { runtime } = usePlayer();
  const engine = runtime?.engine ?? null;
  const [status, setStatus] = useState<SimStatus>('idle');
  const [outputs, setOutputs] = useState<SimOutputs | null>(null);
  const [warning, setWarning] = useState<SimWarning | null>(null);
  const [inputs, setInputs] = useState<readonly SimInputSpec[]>([]);
  const [speed, setSpeedState] = useState(1);
  const assembly = useStore(engine?.store ?? IDLE_STORE, (s) => (engine ? s.assembly : null));

  useEffect(() => {
    if (!sim) return;
    // Refresh outputs on every status change: auto-pausing scenarios (lever, pulley, winch, frame
    // load, rubber car) stop polling with the final values only available after the pause.
    const offStatus = sim.on('status', (s) => {
      setStatus(s);
      setOutputs(sim.outputs());
    });
    const offWarn = sim.on('warning', setWarning);
    return () => {
      offStatus();
      offWarn();
      sim.stop();
      setStatus('idle');
      setOutputs(null);
      setWarning(null);
      setInputs([]);
    };
  }, [sim]);

  useEffect(() => {
    if (!sim || !runtime || !assembly || sim.status === 'running' || sim.status === 'paused') return;
    setWarning(null);
    const res = sim.build(assembly, runtime.catalog, []);
    setInputs(sim.inputs);
    setOutputs(res.ok ? sim.outputs() : null);
  }, [sim, runtime, assembly]);

  useEffect(() => {
    if (!sim || status !== 'running') return;
    const h = setInterval(() => setOutputs(sim.outputs()), OUTPUT_POLL_MS);
    return () => clearInterval(h);
  }, [sim, status]);

  return {
    sim,
    inputs,
    status,
    outputs,
    warning,
    speed,
    setSpeed: (x) => {
      const v = Math.min(2, Math.max(0.1, Math.round(x * 100) / 100));
      setSpeedState(v);
      sim?.setTimeScale(v);
    },
    run: () => {
      sim?.setTimeScale(speed);
      sim?.start();
    },
    pause: () => {
      sim?.pause();
      if (sim) setOutputs(sim.outputs());
    },
    // "처음으로": back to t=0 and idle — stop() also releases the engine's simulation lock.
    reset: () => {
      if (!sim) return;
      sim.stop();
      sim.reset();
      setOutputs(sim.outputs());
    },
    stop: () => sim?.stop(),
    setInput: (id, value) => {
      sim?.setInput(id, value);
      if (sim) setInputs(sim.inputs);
    },
  };
}
