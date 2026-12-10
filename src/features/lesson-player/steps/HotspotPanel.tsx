import { Eye, EyeOff, Tag, X } from 'lucide-react';
import { useEffect } from 'react';
import { Button, IconButton, cn, t } from '@/ui';
import { useHotspots } from '../hotspots';
import { usePlayer, useText } from '../player-context';
import { useSessionStore } from '../session-store';
import { usePlayerUi } from '../ui-store';

/**
 * Hotspot list for an observe-model step (Stage 5). Always in the DOM, so a label can be revealed
 * even when its 3D anchor is off-screen. Tap reveals + selects (students may tap in student mode:
 * observation is non-destructive); S / Enter / V are the teacher keys.
 */
export function HotspotList({ className, vertical }: { className?: string; vertical?: boolean }) {
  const { step } = usePlayer();
  const tx = useText();
  const setUi = usePlayerUi((s) => s.set);
  const locked = useSessionStore((s) => s.locked);
  const { hotspots, isRevealed, selected, activate, toggleAll, allRevealed } = useHotspots();
  useEffect(() => {
    setUi({ hotspot: null });
  }, [setUi, step.id]);
  if (hotspots.length === 0) return null;
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <ol aria-label={t('hotspot.list')} className={cn('flex gap-3', vertical ? 'flex-col' : 'flex-wrap')} data-testid="hotspot-list">
        {hotspots.map((h, i) => {
          const shown = isRevealed(h.id);
          return (
            <li key={h.id}>
              <button
                type="button"
                aria-pressed={selected?.id === h.id}
                aria-label={shown ? tx(h.label) : t('hotspot.reveal', { n: i + 1 })}
                onClick={() => activate(h)}
                className={cn(
                  'flex min-h-14 min-w-14 items-center gap-3 rounded-ui border-2 px-4 text-xl font-bold transition-colors present:min-h-18 present:text-[2rem]',
                  selected?.id === h.id ? 'border-accent bg-accent-soft' : 'border-border-strong bg-surface hover:bg-surface-sunken',
                )}
                data-testid="hotspot-item"
                data-revealed={shown}
              >
                <span aria-hidden className="tabular grid size-9 shrink-0 place-items-center rounded-full bg-accent text-lg text-accent-ink present:size-12 present:text-2xl">
                  {i + 1}
                </span>
                <span>{shown ? tx(h.label) : '?'}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {!locked && (
        <Button className={vertical ? undefined : 'self-start'} variant="secondary" size="lg" shortcut="S" onClick={toggleAll} icon={allRevealed ? <EyeOff aria-hidden className="size-6" /> : <Eye aria-hidden className="size-6" />}>
          {allRevealed ? t('hotspot.hideAll') : t('hotspot.showAll')}
        </Button>
      )}
    </div>
  );
}

/** Selected hotspot: its label and description (≤ 3 lines; ≥ 28px in presentation). */
export function HotspotDetail({ className }: { className?: string }) {
  const tx = useText();
  const { selected, isRevealed, deselect } = useHotspots();
  if (!selected || !isRevealed(selected.id)) return null;
  return (
    <div role="status" className={cn('flex max-w-[34em] gap-3 rounded-card border-2 border-accent bg-surface p-5 shadow-lg', className)} data-testid="hotspot-detail">
      <Tag aria-hidden className="mt-1 size-7 shrink-0 text-accent present:size-9" />
      <div className="flex flex-col gap-1">
        <p className="text-2xl font-extrabold present:text-[2rem]">{tx(selected.label)}</p>
        {selected.description && <p className="line-clamp-3 text-xl leading-snug break-keep present:text-[1.75rem]">{tx(selected.description)}</p>}
      </div>
      <IconButton className="ml-auto shrink-0 self-start" variant="ghost" size="lg" label={t('hotspot.close')} onClick={deselect} icon={<X aria-hidden className="size-7" />} data-testid="hotspot-detail-close" />
    </div>
  );
}
