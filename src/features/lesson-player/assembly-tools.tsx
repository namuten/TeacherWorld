import { RotateCw, RefreshCcw, Scissors, Trash2, ScanSearch } from 'lucide-react';
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { WorkspaceApi } from '@/scene';
import { partName } from '@/content-loader';
import { Button, cn, t, type StringKey } from '@/ui';
import { DRAG_SLOP } from './tray-constants';
import { usePlayer } from './player-context';


/** Pointer that keeps dragging the part into the scene (A01 `beginPlacement` options). */
export type PlacementPointer = NonNullable<Parameters<WorkspaceApi['beginPlacement']>[1]>;

export interface TrayItem {
  readonly partId: string;
  readonly qty?: number;
}

/**
 * DOM parts tray (A02-6). Horizontal swipe scrolls the tray (`touch-action: pan-x`); a tap or an
 * upward drag starts placement in the scene, which then follows the pointer.
 */
export function PartsTray({ items, onPlace, disabled }: { items: readonly TrayItem[]; onPlace: (partId: string, pointer?: PlacementPointer) => void; disabled?: boolean }) {
  const { index, band, runtime } = usePlayer();
  const press = useRef<{ id: number; x: number; y: number; partId: string; done: boolean } | null>(null);
  if (items.length === 0) return null;
  const catalogId = runtime?.catalog.catalogId ?? '';

  const down = (e: ReactPointerEvent<HTMLButtonElement>, partId: string) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, partId, done: false };
  };
  const move = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (!p || p.done || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) > DRAG_SLOP && Math.abs(dx) >= Math.abs(dy)) {
      press.current = null; // horizontal: the browser scrolls the tray
      return;
    }
    if (-dy > DRAG_SLOP) {
      p.done = true;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      onPlace(p.partId, { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType });
    }
  };
  const up = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    press.current = null;
    if (!p || p.done || p.id !== e.pointerId) return;
    // Tap → tap-to-place. Keep this pointerup from reaching the scene's window listener, which
    // would otherwise commit the new placement under the tray (QA Stage 2 #5).
    e.stopPropagation();
    e.preventDefault();
    onPlace(p.partId);
  };

  return (
    <div role="toolbar" aria-label={t('tray.label')} className="flex flex-col gap-1 rounded-card border border-border-strong bg-surface/95 p-2 shadow-xl backdrop-blur" data-testid="parts-tray">
      <p className="px-1 text-sm font-semibold text-ink-muted present:text-2xl">{t('tray.hint')}</p>
      <ul className="flex max-w-[min(90vw,48rem)] touch-pan-x gap-2 present:gap-3 overflow-x-auto overscroll-x-contain">
        {items.map(({ partId, qty }) => {
          const name = partName(index, catalogId, partId, band);
          return (
            <li key={partId} className="shrink-0">
              <button
                type="button"
                disabled={disabled}
                aria-label={t('tray.place', { name })}
                className={cn('flex min-h-14 min-w-14 flex-col items-center justify-center gap-0.5 rounded-ui border-2 border-border-strong bg-surface px-3 py-1 text-base font-bold select-none present:text-2xl', 'hover:border-accent focus-visible:outline-3 disabled:opacity-50')}
                onPointerDown={(e) => down(e, partId)}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={() => (press.current = null)}
                onClick={(e) => {
                  if (e.detail === 0) onPlace(partId); // keyboard activation only; pointer handled above
                }}
              >
                <span>{name}</span>
                {qty !== undefined && <span className="tabular text-sm font-semibold text-ink-muted present:text-2xl">{t('tray.count', { n: qty })}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Scene actions on the current selection (A01 WorkspaceApi); failures arrive as `invalidAction` toasts. */
export type SelectionActions = Pick<WorkspaceApi, 'rotateSelection' | 'detachSelection' | 'deleteSelection'> & { camera: Pick<WorkspaceApi['camera'], 'focus'> };

const TOOLS: readonly { key: StringKey; icon: typeof RotateCw; run: (a: SelectionActions, selected: string) => void }[] = [
  // Focus-on-part (A01-10): frames the selected part and what it connects to.
  { key: 'toolbar.focus', icon: ScanSearch, run: (a, selected) => a.camera.focus(selected) },
  { key: 'toolbar.rotateY', icon: RotateCw, run: (a) => a.rotateSelection('y', 1) },
  { key: 'toolbar.rotateX', icon: RefreshCcw, run: (a) => a.rotateSelection('x', 1) },
  { key: 'toolbar.detach', icon: Scissors, run: (a) => a.detachSelection() },
  { key: 'toolbar.delete', icon: Trash2, run: (a) => a.deleteSelection() },
];

/** Touch toolbar for the selected part (56 px targets): look at it, rotate, detach, delete. */
export function PartToolbar({ actions, selected }: { actions: SelectionActions | null; selected: string | null }) {
  if (!selected || !actions) return null;
  return (
    <div role="toolbar" aria-label={t('toolbar.label')} className="flex gap-2 present:gap-3 rounded-card border border-border-strong bg-surface/95 p-2 shadow-xl backdrop-blur" data-testid="part-toolbar">
      {TOOLS.map(({ key, icon: Icon, run }) => (
        <Button key={key} size="lg" variant={key === 'toolbar.delete' ? 'danger' : 'secondary'} icon={<Icon aria-hidden className="size-6" />} onClick={() => run(actions, selected)}>
          {t(key)}
        </Button>
      ))}
    </div>
  );
}
