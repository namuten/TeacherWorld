import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { PartCatalog } from '@/contracts';
import { createAssemblyEngine, createScenarioSimulation, DEMO_ASSEMBLIES, type Simulation } from '@/engine';
import { perfCommands } from './perf-assembly';
import type { WorkspaceApi, WorkspaceEvent } from './types';
import Workspace from './Workspace';
import SpecimenDemo, { type DemoSpecimenKind } from './specimen/SpecimenDemo';

export interface WorkspaceDemoProps {
  readonly catalog: PartCatalog;
  /** Perf harness: preload ~N parts and run the gear-train animation continuously. */
  readonly perfParts?: number;
}

function useFps(active: boolean) {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    if (!active) return;
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      frames++;
      if (t - last >= 1000) {
        setFps(Math.round((frames * 1000) / (t - last)));
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return fps;
}

/** `?quality=low|high|auto` from the hash query (HashRouter); default auto. */
function qualityFromHash(): 'auto' | 'low' | 'high' {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('quality');
  return q === 'low' || q === 'high' ? q : 'auto';
}

const btn = 'min-h-11 min-w-11 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 active:bg-slate-100';

/**
 * Developer demo (A01-5): every interaction with a real engine — tray placement, drag, rotate,
 * detach, delete, undo/redo, gear-train run — plus the 60-part perf harness (`perfParts`).
 * Dev-only; mounted by a dev route, not by lessons.
 */
const DEMO_SPECIMENS = ['insect', 'spider', 'bean', 'fish', 'bird'] as const;

/** `?specimen=insect|spider|bean|fish|bird[&variant=…]` (bean: variant = stage) → the specimen workspace demo (A01-11). */
function specimenFromHash(): { kind: DemoSpecimenKind; variant?: string; present?: boolean } | null {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const k = q.get('specimen');
  if (!DEMO_SPECIMENS.includes(k as DemoSpecimenKind)) return null;
  const v = q.get('variant');
  return { kind: k as DemoSpecimenKind, ...(v ? { variant: v } : {}), ...(q.get('insets') === 'present' ? { present: true } : {}) };
}

/** `?assembly=toy-motorcycle` → a named reference build from `DEMO_ASSEMBLIES`; unknown names are ignored. */
function assemblyFromHash(): keyof typeof DEMO_ASSEMBLIES | null {
  const a = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('assembly');
  return a && Object.prototype.hasOwnProperty.call(DEMO_ASSEMBLIES, a) ? (a as keyof typeof DEMO_ASSEMBLIES) : null;
}

export default function WorkspaceDemo(props: WorkspaceDemoProps) {
  const [specimen, setSpecimen] = useState(specimenFromHash);
  // Re-read ?specimen= when the location changes (QA S5), like ?quality=.
  useEffect(() => {
    const onHash = () => setSpecimen(specimenFromHash());
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);
  // Keyed: a different specimen remounts its own workspace.
  if (specimen) return <SpecimenDemo key={`${specimen.kind}:${specimen.variant ?? ''}:${specimen.present ? 1 : 0}`} {...specimen} />;
  return <AssemblyDemo {...props} />;
}

function AssemblyDemo({ catalog, perfParts }: WorkspaceDemoProps) {
  const engine = useMemo(() => createAssemblyEngine({ catalog }), [catalog]);
  const api = useRef<WorkspaceApi>(null);
  const [sim, setSim] = useState<Simulation | null>(() => {
    if (!perfParts) return null;
    engine.dispatch({ type: 'transaction', label: 'perf', commands: perfCommands(catalog, perfParts) }, { source: 'script' });
    const s = createScenarioSimulation('gear-train', { engine, params: { rpm: 30 } });
    s.build(engine.store.getState().assembly, catalog, []);
    s.start();
    return s;
  });
  const [log, setLog] = useState<string[]>([]);
  // ?assembly=<name>: replay the reference build once (as a script) and frame it.
  const [assemblyName] = useState(() => {
    const name = assemblyFromHash();
    if (name) engine.dispatch({ type: 'transaction', label: name, commands: DEMO_ASSEMBLIES[name]() }, { source: 'script' });
    return name;
  });
  const [selection, setSelection] = useState<string | null>(null);
  const history = useStore(engine.store, (s) => s.history);
  const parts = useStore(engine.store, (s) => s.assembly.order.length);
  const fps = useFps(true);
  // Perf harness: ?quality=low|high|auto in the hash query (default auto); switchable below.
  const [quality, setQuality] = useState(qualityFromHash);
  // Re-read ?quality= when the location changes (QA S4 #4).
  useEffect(() => {
    const onHash = () => setQuality(qualityFromHash());
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);
  const [resolved, setResolved] = useState('');

  useEffect(() => () => sim?.stop(), [sim]);
  useEffect(() => {
    if (!assemblyName) return;
    const t = setTimeout(() => api.current?.camera.setPreset('overview'), 300);
    return () => clearTimeout(t);
  }, [assemblyName]);

  const onEvent = (e: WorkspaceEvent) => {
    if (e.type === 'selectionChanged') setSelection(e.instanceId);
    if (e.type === 'qualityResolved') setResolved(`${e.quality}${e.fps ? ` @${Math.round(e.fps)}` : ''}`);
    setLog((l) => [`${e.type}${'reason' in e ? `: ${e.reason}` : ''}`, ...l].slice(0, 6));
  };

  const toggleSim = () => {
    if (sim && sim.status === 'running') {
      sim.stop();
      setSim(null);
      return;
    }
    const s = createScenarioSimulation('gear-train', { engine, params: { rpm: 30 } });
    const r = s.build(engine.store.getState().assembly, catalog, []);
    if (!r.ok) setLog((l) => [`sim: ${r.warning.kind}`, ...l]);
    else {
      s.start();
      setSim(s);
    }
  };

  return (
    <div className="flex h-full min-h-[600px] flex-col gap-2 p-2" data-testid="workspace-demo">
      <div className="flex flex-wrap items-center gap-2">
        {catalog.parts.map((p) => (
          <button key={p.id} type="button" className={btn} onPointerDown={() => api.current?.beginPlacement(p.id)}>
            {p.id}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => api.current?.rotateSelection('y', 1)}>↻ Y</button>
        <button type="button" className={btn} onClick={() => api.current?.rotateSelection('x', 1)}>↻ X</button>
        <button type="button" className={btn} disabled={!selection} onClick={() => api.current?.detachSelection()}>detach</button>
        <button type="button" className={btn} disabled={!selection} onClick={() => api.current?.deleteSelection()}>delete</button>
        <button type="button" className={btn} disabled={!history.canUndo} onClick={() => engine.undo()}>undo</button>
        <button type="button" className={btn} disabled={!history.canRedo} onClick={() => engine.redo()}>redo</button>
        <button type="button" className={btn} onClick={() => api.current?.cancelPlacement()}>cancel</button>
        <button type="button" className={btn} onClick={toggleSim}>{sim?.status === 'running' ? 'stop' : 'run gear-train'}</button>
        {(['overview', 'front', 'top', 'side-left'] as const).map((p) => (
          <button key={p} type="button" className={btn} onClick={() => api.current?.camera.setPreset(p)}>{p}</button>
        ))}
        <button type="button" className={btn} disabled={!selection} onClick={() => selection && api.current?.camera.focus(selection)}>focus</button>
        <button type="button" className={btn} onClick={() => api.current?.camera.zoomBy(1.25)}>＋</button>
        <button type="button" className={btn} onClick={() => api.current?.camera.zoomBy(0.8)}>－</button>
        <button type="button" className={btn} onClick={() => api.current?.camera.reset()}>reset</button>
        {(['auto', 'low', 'high'] as const).map((q) => (
          <button key={q} type="button" className={btn} aria-pressed={quality === q} onClick={() => setQuality(q)}>{q}</button>
        ))}
        <span className="ml-auto font-mono text-sm" data-testid="perf-fps">
          parts {parts} · {fps} fps · {resolved}
        </span>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-slate-200">
        <Suspense fallback={null}>
          <Workspace
            ref={api}
            engine={engine}
            {...(sim ? { simulation: sim } : {})}
            step={null}
            interaction="full"
            quality={quality}
            onEvent={onEvent}
            className="absolute inset-0"
          />
        </Suspense>
      </div>
      <ol className="font-mono text-xs text-slate-600">{log.map((l, i) => <li key={i}>{l}</li>)}</ol>
    </div>
  );
}
