import { createStore } from 'zustand/vanilla';
import type { EngineCommand, SavedAssembly, StepGoal } from '@/contracts';
import { computeDerived, type Derived } from './assembly/derived';
import { EMPTY_ASSEMBLY, reduce, type ReducerContext } from './assembly/reducer';
import { cluster, worldPort } from './assembly/topology';
import { indexCatalog } from './catalog-index';
import { checkCollisionAt, querySnap } from './snap';
import type {
  AssemblyEngine,
  AssemblyState,
  CommandResult,
  CommandSource,
  EngineEvent,
  EngineEventOf,
  EngineEventType,
  EngineOptions,
  EngineSnapshot,
  SimOutputs,
} from './types';
import { validateGoals } from './validate';

export { EMPTY_ASSEMBLY };

export function emptySnapshot(): EngineSnapshot {
  return { assembly: EMPTY_ASSEMBLY, history: { canUndo: false, canRedo: false }, locked: false, revision: 0 };
}

interface HistoryEntry {
  readonly state: AssemblyState;
  readonly label: string;
}

const label = (cmd: EngineCommand) => (cmd.type === 'transaction' ? cmd.label : cmd.type);

/** Deterministic id generator: `<prefix><n>` skipping ids already present in the state. */
function counterIds(): ReducerContext['newId'] {
  const next = { p: 0, c: 0 };
  return (prefix, state) => {
    const pool = prefix === 'p' ? state.instances : state.connections;
    let id: string;
    do id = `${prefix}${++next[prefix]}`;
    while (pool[id]);
    return id;
  };
}

/**
 * Assembly engine (contract §9): immutable state in a zustand/vanilla store, synchronous
 * deterministic dispatch, snapshot undo/redo, discrete events.
 */
export function createAssemblyEngine(options: EngineOptions): AssemblyEngine {
  const { catalog, historyLimit = 100, collision = 'obb' } = options;
  const idx = indexCatalog(catalog);
  const custom = options.idFactory;
  const ctx: ReducerContext = {
    idx,
    newId: custom
      ? (prefix, state) => {
          const pool = prefix === 'p' ? state.instances : state.connections;
          let id: string;
          do id = custom(prefix);
          while (pool[id]);
          return id;
        }
      : counterIds(),
  };

  const store = createStore<EngineSnapshot>()(() => emptySnapshot());
  const listeners = new Map<EngineEventType, Set<(e: EngineEvent) => void>>();
  let past: HistoryEntry[] = [];
  let future: HistoryEntry[] = [];
  let teacherLock = false;
  let simLock = false;
  let derivedCache: { state: AssemblyState; value: Derived } | null = null;

  const emit = (e: EngineEvent): void => {
    listeners.get(e.type)?.forEach((fn) => fn(e));
  };

  const derivedOf = (state: AssemblyState): Derived => {
    if (derivedCache?.state !== state) derivedCache = { state, value: computeDerived(state, idx) };
    return derivedCache.value;
  };

  const historyFlags = () => ({
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    ...(past.length ? { undoLabel: past[past.length - 1]!.label } : {}),
    ...(future.length ? { redoLabel: future[future.length - 1]!.label } : {}),
  });

  /** Commit a new assembly state and emit diff events. */
  const commit = (prev: AssemblyState, next: AssemblyState) => {
    store.setState((s) => ({ assembly: next, history: historyFlags(), revision: s.revision + 1 }));
    for (const c of Object.values(next.connections)) if (!prev.connections[c.id]) emit({ type: 'connected', connection: c });
    for (const c of Object.values(prev.connections)) if (!next.connections[c.id]) emit({ type: 'disconnected', connection: c });
    const key = (m: { a: string; b: string }) => `${m.a}|${m.b}`;
    const before = new Map(derivedOf(prev).meshes.map((m) => [key(m), m]));
    const after = new Map(derivedOf(next).meshes.map((m) => [key(m), m]));
    for (const [k, m] of after) if (!before.has(k)) emit({ type: 'meshFormed', mesh: m });
    for (const [k, m] of before) if (!after.has(k)) emit({ type: 'meshBroken', mesh: m });
    emit({ type: 'historyChanged', canUndo: past.length > 0, canRedo: future.length > 0 });
  };

  const setLockFlag = () => {
    const locked = teacherLock || simLock;
    if (store.getState().locked !== locked) store.setState((s) => ({ locked, revision: s.revision + 1 }));
  };

  const dispatch = (cmd: EngineCommand, meta?: { readonly source: CommandSource }): CommandResult => {
    const source = meta?.source ?? 'user';
    const reject = (reason: CommandResult & { ok: false }) => {
      emit({ type: 'commandRejected', cmd, reason: reason.reason });
      return reason;
    };
    if (simLock) return reject({ ok: false, reason: 'simulation-running' });
    if (teacherLock && source === 'user') return reject({ ok: false, reason: 'locked' });

    const prev = store.getState().assembly;
    const res = reduce(prev, cmd, ctx);
    if (!res.ok) return reject(res);
    if (cmd.type === 'loadAssembly') {
      // A full state replace (step/trial load) is never undoable: start a fresh history.
      past = [];
    } else {
      past = [...past, { state: prev, label: label(cmd) }].slice(-historyLimit);
    }
    future = [];
    commit(prev, res.state);
    emit({ type: 'commandApplied', cmd, source, revision: store.getState().revision });
    return { ok: true, state: res.state, ...(res.created.length ? { created: res.created } : {}) };
  };

  const travel = (from: HistoryEntry[], to: HistoryEntry[]): boolean => {
    if (simLock || from.length === 0) return false;
    const entry = from.pop()!;
    const cur = store.getState().assembly;
    to.push({ state: cur, label: entry.label });
    commit(cur, entry.state);
    return true;
  };

  const serialize = (): SavedAssembly => {
    const { assembly } = store.getState();
    return {
      format: 'sciplay.assembly',
      version: 1,
      catalogId: catalog.catalogId,
      catalogVersion: catalog.catalogVersion,
      instances: assembly.order.map((id) => assembly.instances[id]!),
      connections: Object.values(assembly.connections).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })),
    };
  };

  if (options.initial) {
    const res = reduce(EMPTY_ASSEMBLY, { type: 'loadAssembly', assembly: options.initial }, ctx);
    if (res.ok) store.setState({ assembly: res.state });
  }

  return {
    store,
    catalog,
    dispatch,
    undo: () => travel(past, future),
    redo: () => travel(future, past),
    setInteractionLock(locked) {
      teacherLock = locked;
      setLockFlag();
    },
    setSimulationLock(running) {
      simLock = running;
      setLockFlag();
    },
    querySnap: (q) => querySnap(store.getState().assembly, ctx, q, collision),
    checkCollision: (q) => (collision === 'off' ? false : checkCollisionAt(store.getState().assembly, ctx, q)),
    portWorldPose(ref) {
      const wp = worldPort(store.getState().assembly, idx, ref);
      return wp ? { position: wp.position, axis: wp.axis } : null;
    },
    rigidCluster: (id) => cluster(store.getState().assembly, id),
    derived() {
      const d = derivedOf(store.getState().assembly);
      return { meshes: d.meshes, rotationGroups: d.rotationGroups };
    },
    validate: (goals: readonly StepGoal[], sim?: SimOutputs) =>
      validateGoals(goals, store.getState().assembly, idx, derivedOf(store.getState().assembly), sim),
    serialize,
    on<E extends EngineEventType>(type: E, fn: (e: EngineEventOf<E>) => void) {
      const set = listeners.get(type) ?? new Set();
      const wrapped = fn as (e: EngineEvent) => void;
      set.add(wrapped);
      listeners.set(type, set);
      return () => {
        set.delete(wrapped);
      };
    },
    dispose() {
      listeners.clear();
    },
  };
}
