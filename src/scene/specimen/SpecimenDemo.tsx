import { useRef, useState } from 'react';
import { useAnchorScreenPosition } from '../use-anchor-screen-position';
import { useSpecimenScreenRect } from '../use-specimen-screen-rect';
import { WorkspaceProvider } from '../WorkspaceProvider';
import { specimenAnchors, parseSpecimenSrc } from './specimen-src';
import SpecimenWorkspace from './SpecimenWorkspace';
import type { SpecimenApi } from './types';

const btn = 'min-h-11 min-w-11 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 active:bg-slate-100';

/** A DOM hotspot label pinned to an anchor (what A02's player does with real hotspot texts). */
function Label({ anchor }: { readonly anchor: string }) {
  const p = useAnchorScreenPosition(anchor);
  if (!p?.visible) return null;
  return (
    <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded bg-slate-900/85 px-2 py-0.5 font-mono text-xs text-white" style={{ left: p.x, top: p.y }} data-testid={`hotspot-${anchor}`}>
      {anchor.slice(5)}
    </span>
  );
}

/**
 * Dev demo for the specimen workspace (A01-11): #/dev/workspace?specimen=insect|spider|bean|fish|bird[&variant=bee|<bean stage>].
 * Presets, focus on each hotspot anchor, highlights and labels.
 */
const PRESENT_INSETS = { left: 300, bottom: 250 } as const;

export type DemoSpecimenKind = 'insect' | 'spider' | 'bean' | 'fish' | 'bird';

function demoSrc(kind: DemoSpecimenKind, variant: string | undefined): string {
  if (kind === 'insect') return `procedural:insect?variant=${variant ?? 'ant'}`;
  if (kind === 'bean') return `procedural:bean?stage=${variant ?? 'seed'}`;
  return `procedural:${kind}`;
}

export default function SpecimenDemo({ kind, variant, present }: { readonly kind: DemoSpecimenKind; readonly variant?: string; readonly present?: boolean }) {
  const src = demoSrc(kind, variant);
  const anchors = specimenAnchors(parseSpecimenSrc(src)).filter((a) => !/-(l|r)\d?$|-(fl|fr|hl|hr)$/.test(a));
  const api = useRef<SpecimenApi>(null);
  const [lit, setLit] = useState<string[]>([]);
  const [labels, setLabels] = useState(true);
  const [log, setLog] = useState<string[]>([]);
  return (
    <WorkspaceProvider>
      <div className="flex h-full min-h-[600px] flex-col gap-2 p-2" data-testid="specimen-demo">
        <div className="flex flex-wrap items-center gap-2">
          {anchors.map((a) => (
            <button
              key={a}
              type="button"
              className={btn}
              aria-pressed={lit.includes(a)}
              onClick={() => {
                setLit([a]);
                api.current?.camera.focus([a]);
              }}
            >
              {a.slice(5)}
            </button>
          ))}
          <button type="button" className={btn} onClick={() => setLit([])}>clear</button>
          <button type="button" className={btn} aria-pressed={labels} onClick={() => setLabels((v) => !v)}>labels</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['side-left', 'side-right', 'top', 'front', 'overview'] as const).map((p) => (
            <button key={p} type="button" className={btn} onClick={() => api.current?.camera.setPreset(p)}>{p}</button>
          ))}
          <button type="button" className={btn} onClick={() => api.current?.camera.reset()}>reset</button>
          <span className="ml-auto font-mono text-sm" data-testid="specimen-log">{log.join(' · ')}</span>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-slate-200">
          <SpecimenWorkspace
            ref={api}
            model={{ id: 'demo', kind: 'model', src }}
            anchors={anchors}
            highlights={lit}
            {...(present ? { viewInsets: PRESENT_INSETS } : {})}
            onEvent={(e) => setLog((l) => [`${e.type}${'quality' in e ? `:${e.quality}` : ''}${'anchors' in e ? `:${e.anchors.join(',')}` : ''}`, ...l].slice(0, 4))}
            className="absolute inset-0"
          />
          {labels && anchors.map((a) => <Label key={a} anchor={a} />)}
          {labels && <BoundsOutline />}
          {present && (
            <>
              {/* Emulated presentation UI: hotspot rail (left) and caption + dock (bottom). */}
              <div className="pointer-events-none absolute top-0 bottom-0 left-0 bg-slate-800/40" style={{ width: PRESENT_INSETS.left }} data-testid="emul-rail" />
              <div className="pointer-events-none absolute right-0 bottom-0 left-0 bg-slate-800/40" style={{ height: PRESENT_INSETS.bottom }} data-testid="emul-dock" />
            </>
          )}
        </div>
      </div>
    </WorkspaceProvider>
  );
}

/** Outline of useSpecimenScreenRect (for checking callout placement). */
function BoundsOutline() {
  const r = useSpecimenScreenRect();
  if (!r) return null;
  return (
    <div
      data-testid="specimen-rect"
      className="pointer-events-none absolute border-2 border-dashed border-sky-500"
      style={{ left: r.left, top: r.top, width: r.right - r.left, height: r.bottom - r.top }}
    />
  );
}
