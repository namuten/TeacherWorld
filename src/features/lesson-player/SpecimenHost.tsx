import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import type { MediaRef } from '@/contracts';
import { SpecimenWorkspace, useAnchorScreenPosition, useSpecimenScreenRect, type KeyRegistrar, type SpecimenApi, type SpecimenEvent } from '@/scene';
import { Spinner, cn, t, toast } from '@/ui';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { Media } from '../shared/Media';
import { usePrefsStore } from '../shared/prefs-store';
import { useResolvedQuality } from '../shared/resolved-quality';
import { useReducedMotion } from '../shared/use-document-prefs';
import { anchorArea, placeMarkers, specimenBridge, useHotspots, type Callout, type Hotspot } from './hotspots';
import { usePlayer, useText } from './player-context';
import { workspaceBridge } from './workspace-bridge';

type ViewInsets = NonNullable<ComponentProps<typeof SpecimenWorkspace>['viewInsets']>;
const INSET_MARGIN = 16;

/**
 * Presentation: CSS-px insets of the specimen canvas covered by the player's overlays (A01 frames the
 * specimen into the free area). Measured from the real layout — left: hotspot rail's right edge;
 * bottom: top of the caption / hotspot detail / dock stack; top: the phase chip — and re-measured
 * on resize, font scale and caption/detail swaps (ResizeObserver + MutationObserver).
 */
function usePresentationInsets(root: RefObject<HTMLDivElement | null>, enabled: boolean): ViewInsets | undefined {
  const [insets, setInsets] = useState<ViewInsets | undefined>(undefined);
  useEffect(() => {
    const host = root.current;
    const player = host?.closest('[data-testid=player]');
    if (!enabled || !host || !player || typeof ResizeObserver === 'undefined') return;
    const q = (id: string) => player.querySelector<HTMLElement>(`[data-testid=${id}]`);
    const measure = () => {
      const h = host.getBoundingClientRect();
      if (h.width === 0 || h.height === 0) return;
      const rail = q('hotspot-rail')?.getBoundingClientRect();
      const chip = q('phase-chip')?.getBoundingClientRect();
      const stack = q('bottom-stack');
      // First visible child of the bottom stack (caption / detail, else the dock).
      const tops = stack ? [...stack.children].map((c) => c.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.top) : [];
      const next: ViewInsets = {
        top: chip ? Math.max(0, Math.round(chip.bottom - h.top + INSET_MARGIN)) : 0,
        left: rail ? Math.max(0, Math.round(rail.right - h.left + INSET_MARGIN)) : 0,
        bottom: tops.length ? Math.max(0, Math.round(h.bottom - Math.min(...tops) + INSET_MARGIN)) : 0,
        right: 0,
      };
      setInsets((prev) => (prev && prev.top === next.top && prev.left === next.left && prev.bottom === next.bottom ? prev : next));
    };
    const ro = new ResizeObserver(measure);
    const observeAll = () => {
      ro.disconnect();
      ro.observe(host);
      for (const id of ['hotspot-rail', 'phase-chip', 'bottom-stack']) {
        const el = q(id);
        if (el) ro.observe(el);
      }
      for (const c of q('bottom-stack')?.children ?? []) ro.observe(c);
      measure();
    };
    // Caption ⇄ detail swaps and the rail mounting replace elements: re-attach the observers.
    const mo = new MutationObserver(observeAll);
    mo.observe(player, { childList: true, subtree: true });
    observeAll();
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [root, enabled]);
  return enabled ? insets : undefined;
}

/**
 * Observe step with a 3D model (Stage 5, specimenObserve): A01's SpecimenWorkspace plus DOM hotspot
 * markers pinned with `useAnchorScreenPosition`. Markers whose anchor is off-screen or missing are
 * hidden; the DOM HotspotList keeps every hotspot revealable. No assembly UI here.
 */
export function SpecimenHost({ model, registerKeys, className, overlay }: { model: MediaRef; registerKeys?: KeyRegistrar; className?: string; overlay?: ReactNode }) {
  const quality = usePrefsStore((s) => s.quality);
  const highContrast = usePrefsStore((s) => s.highContrast);
  const reducedMotion = useReducedMotion();
  const { hotspots, isRevealed, selected } = useHotspots();
  const api = useRef<SpecimenApi>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable' | 'contextLost'>('loading');
  const [missing, setMissing] = useState<ReadonlySet<string>>(new Set());
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { presenting } = usePlayer();
  // Normal mode: no insets — the canvas is its own panel and the detail overlay is small (bottom-left).
  const viewInsets = usePresentationInsets(root, presenting && status !== 'unavailable');
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    setSize({ w: el.clientWidth, h: el.clientHeight });
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [status]);
  const anchors = useMemo(() => hotspots.map((h) => h.anchor), [hotspots]);
  // Revealed parts are tinted; a selected one alone, so the class sees which part the label means.
  const highlights = useMemo(
    () => (selected ? [selected.anchor] : hotspots.filter((h) => isRevealed(h.id)).map((h) => h.anchor)),
    [selected, hotspots, isRevealed],
  );
  const highlightedSet = useMemo(() => new Set(highlights), [highlights]);

  useEffect(() => {
    if (status !== 'ready') return;
    specimenBridge.current = {
      focus: (a) => api.current?.camera.focus(a),
      highlight: (a) => api.current?.highlight(a),
      clearHighlights: () => api.current?.clearHighlights(),
    };
    // Camera menu: presets + "이번 단계 부품 보기" frames every hotspot.
    workspaceBridge.current = {
      setPreset: (id) => api.current?.camera.setPreset(id),
      focusStep: () => {
        if (anchors.length === 0) return false;
        api.current?.camera.focus(anchors);
        return true;
      },
      resetToStepStart: () => api.current?.camera.reset(),
      showGhost: () => undefined,
      playSolution: () => undefined,
    };
    return () => {
      specimenBridge.current = null;
      workspaceBridge.current = null;
    };
  }, [status, anchors]);

  const onEvent = useCallback((e: SpecimenEvent) => {
    switch (e.type) {
      case 'ready':
      case 'webglContextRestored':
        setStatus('ready');
        break;
      // Also after mount, when a lost context is not restored in time (simulation-contract §13.9).
      case 'webglUnavailable':
        setStatus('unavailable');
        break;
      case 'webglContextLost':
        setStatus('contextLost');
        break;
      case 'loadError':
        toast(t('workspace.loadError'));
        break;
      case 'anchorsMissing':
        setMissing(new Set(e.anchors));
        break;
      case 'qualityResolved':
        useResolvedQuality.setState({ resolved: { setting: e.setting, quality: e.quality } });
        break;
    }
  }, []);

  if (status === 'unavailable') {
    return (
      <div className={cn('grid place-items-center bg-viewport-bg', className)} data-testid="specimen-fallback">
        <Media media={model} className="max-h-full w-auto rounded-card" />
      </div>
    );
  }
  return (
    <div ref={root} className={cn('relative isolate overflow-hidden bg-viewport-bg', className)} role="region" aria-label={model.alt?.ko ?? t('workspace.label')} data-testid="specimen-host" data-view-insets={viewInsets ? `${viewInsets.top},${viewInsets.right},${viewInsets.bottom},${viewInsets.left}` : undefined}>
      <ErrorBoundary resetKey={model.src} fallback={() => <Media media={model} className="m-auto max-h-full w-auto rounded-card" />}>
        <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label={t('workspace.loading')} /></div>}>
          <SpecimenWorkspace
            ref={api}
            model={model}
            anchors={anchors}
            highlights={highlights}
            quality={quality}
            contrast={highContrast ? 'high' : 'normal'}
            reducedMotion={reducedMotion}
            onEvent={onEvent}
            registerKeys={registerKeys}
            viewInsets={viewInsets}
            className="absolute inset-0"
          />
        </Suspense>
      </ErrorBoundary>
      {status === 'ready' && <MarkerLayer hotspots={hotspots} missing={missing} size={size} insets={viewInsets} highlighted={highlightedSet} />}
      {overlay}
      {status === 'contextLost' && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-surface/80" data-testid="specimen-context-lost">
          <Spinner label={t('workspace.contextLost')} />
        </div>
      )}
    </div>
  );
}

type Pos = { x: number; y: number; visible: boolean } | null;
/** Per-layer store: projected anchor positions, plus the last committed layout (hysteresis input). */
type PosStore = StoreApi<{ pos: Record<string, Pos>; prev?: readonly (Callout | null)[] }>;

/** Reports one anchor's projected position into the layer store (keeps hooks out of loops). */
function AnchorProbe({ id, anchor, store }: { id: string; anchor: string; store: PosStore }) {
  const p = useAnchorScreenPosition(anchor);
  useEffect(() => {
    store.setState((s) => ({ pos: { ...s.pos, [id]: p } }));
  }, [store, id, p]);
  return null;
}

const remPx = () => (typeof document === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);

/**
 * Callout hotspot markers (Stage 5 QA #2/#3). Every visible anchor gets a small non-interactive dot
 * at its exact projected position; its numbered ≥ 56px button is placed by `placeMarkers` (8
 * directions × increasing radius, off the specimen area, inside the safe area) and tied back to the
 * dot by an SVG leader line when not adjacent. A revealed button shows its label pill, except that
 * non-selected ones go number-only (names are in the rail) in presentation at ≥ 150% or when the
 * full pills can't all be placed off the specimen. The dot goes hollow while its part is highlighted
 * so it never hides small parts (eyes, pedipalps).
 */
function MarkerLayer({ hotspots, missing, size, insets, highlighted }: { hotspots: readonly Hotspot[]; missing: ReadonlySet<string>; size: { w: number; h: number }; insets?: ViewInsets; highlighted: ReadonlySet<string> }) {
  const [store] = useState<PosStore>(() => createStore(() => ({ pos: {} })));
  const pos = useStore(store, (s) => s.pos);
  const tx = useText();
  const { presenting } = usePlayer();
  const { isRevealed, selected, activate } = useHotspots();
  const specimenRect = useSpecimenScreenRect();
  const rem = remPx();
  const m = 3.5 * rem;
  const labelFs = (presenting ? 2 : 1.25) * rem;
  const pad = 8;
  const bounds = {
    left: (insets?.left ?? 0) + pad,
    top: Math.max(insets?.top ?? 0, 0) + pad,
    right: size.w - (insets?.right ?? 0) - pad,
    // Presentation without a measurement yet: keep the old fixed allowance for the bottom stack.
    bottom: size.h - (insets?.bottom ?? (presenting ? 20 * rem : 0)) - pad,
  };
  const anchors = hotspots.map((h) => {
    const p = pos[h.id];
    return p?.visible && !missing.has(h.anchor) ? { ax: p.x, ay: p.y } : null;
  });
  // The specimen's projected 3D bounds (A01); before the first frame, an estimate from the anchors.
  const avoid = specimenRect ?? anchorArea(anchors, m * 0.6);
  // Pill = button gap-2 + px-3 + 2px borders + text. Spacing scales with rem (it was fixed at the
  // 16px values, 16px short at 150%); glyphs get 8% slack for engines whose Korean bold runs wider
  // (Stage 6: Firefox pills overlapped the next marker).
  const pillW = (h: Hotspot) => 2 * rem + 4 + Math.ceil(tx(h.label).length * labelFs * 1.08);
  const run = (compact: boolean) =>
    placeMarkers(
      hotspots.map((h, i) => {
        const a = anchors[i];
        if (!a) return null;
        const full = isRevealed(h.id) && (!compact || selected?.id === h.id);
        return { ...a, w: m + (full ? pillW(h) : 0) };
      }),
      { m, bounds, avoid, dot: 10, prev: store.getState().prev },
    );
  const forceCompact = presenting && rem >= 24;
  let compact = forceCompact;
  let slots = run(compact);
  if (!compact && slots.some((c, i) => c && c.onSpecimen && isRevealed(hotspots[i]!.id))) {
    compact = true;
    slots = run(true);
  }
  // Remember this layout for the next one (doesn't re-render: `pos` subscribers ignore `prev`).
  useEffect(() => {
    store.setState({ prev: slots });
  });
  return (
    <>
      {hotspots.map((h) => (
        <AnchorProbe key={h.id} id={h.id} anchor={h.anchor} store={store} />
      ))}
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible" data-testid="hotspot-leaders">
        {slots.map(
          (c, i) =>
            c?.leader && (
              <g key={hotspots[i]!.id} data-testid="hotspot-leader" data-hotspot={hotspots[i]!.id}>
                <line x1={c.leader.x1} y1={c.leader.y1} x2={c.leader.x2} y2={c.leader.y2} stroke="white" strokeWidth={6} strokeLinecap="round" />
                <line x1={c.leader.x1} y1={c.leader.y1} x2={c.leader.x2} y2={c.leader.y2} className="stroke-accent" strokeWidth={3} strokeLinecap="round" />
              </g>
            ),
        )}
      </svg>
      {slots.map((c, i) => {
        if (!c) return null;
        const h = hotspots[i]!;
        const a = anchors[i]!;
        const hollow = highlighted.has(h.anchor);
        return (
          <span
            key={h.id}
            aria-hidden
            className={cn('pointer-events-none absolute top-0 left-0 z-10 size-4 rounded-full border-[3px] border-white shadow-[0_0_0_2px_rgb(20_23_28)]', hollow ? 'bg-transparent' : 'bg-accent')}
            // Positioned by transform: follows the camera without counting as layout shift (CLS).
            style={{ transform: `translate(calc(${a.ax}px - 50%), calc(${a.ay}px - 50%))` }}
            data-testid="hotspot-anchor"
            data-hotspot={h.id}
            data-hollow={hollow}
          />
        );
      })}
      {slots.map((c, i) => {
        if (!c) return null;
        const h = hotspots[i]!;
        const n = i + 1;
        const shown = isRevealed(h.id);
        const isSel = selected?.id === h.id;
        const pill = shown && (!compact || isSel);
        return (
          <button
            key={h.id}
            type="button"
            onClick={() => activate(h)}
            aria-label={shown ? tx(h.label) : t('hotspot.reveal', { n })}
            aria-pressed={isSel}
            className={cn('absolute top-0 left-0 z-10 flex items-center gap-2 rounded-full p-0 text-left', c.side === 'left' && 'flex-row-reverse')}
            style={{ transform: c.side === 'right' ? `translate(${c.cx - m / 2}px, ${c.cy - m / 2}px)` : `translate(calc(${c.cx + m / 2}px - 100%), ${c.cy - m / 2}px)` }}
            data-testid="hotspot-marker"
            data-hotspot={h.id}
            data-revealed={shown}
            data-compact={shown && !pill}
          >
            <span
              aria-hidden
              className={cn(
                'tabular grid size-14 shrink-0 place-items-center rounded-full border-[3px] text-2xl font-extrabold shadow-lg',
                isSel ? 'border-white bg-accent text-accent-ink' : 'border-accent bg-surface text-accent',
              )}
            >
              {n}
            </span>
            {pill && (
              <span className="rounded-ui border-2 border-border-strong bg-surface px-3 py-1 text-xl font-extrabold whitespace-nowrap text-ink shadow-lg present:text-[2rem]" data-testid="hotspot-label">
                {tx(h.label)}
              </span>
            )}
          </button>
        );
      })}
    </>
  );
}
