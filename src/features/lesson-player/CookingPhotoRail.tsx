import { X, ZoomIn } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { resolveText, type GradeBand, type MediaRef } from '@/contracts';
import { IconButton, cn } from '@/ui';
import { Media } from '../shared/Media';

interface CookingPhotoRailProps {
  media: readonly MediaRef[];
  band: GradeBand;
  /** When embedded inside SidePanel, omit outer chrome/scroll wrapper. */
  embedded?: boolean;
  className?: string;
}

/**
 * Reference recipe step photos shown in the right SidePanel (normal mode) or floating right rail
 * (presentation mode) alongside the 3D cooking viewport. Clicking any photo opens a zoom dialog.
 */
export function CookingPhotoRail({ media, band, embedded = false, className }: CookingPhotoRailProps) {
  const [zoomed, setZoomed] = useState<MediaRef | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (zoomed) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [zoomed]);

  if (media.length === 0) return null;

  return (
    <>
      <section
        aria-label="참고 조리 사진"
        data-testid="cooking-photo-rail"
        className={cn(
          embedded
            ? 'flex flex-col gap-3 border-t border-border pt-4'
            : 'flex flex-col gap-2.5 overflow-auto border-t border-border bg-surface-muted/95 p-3 lg:border-t-0 lg:border-l',
          className,
        )}
      >
        <p className="text-base font-extrabold tracking-tight text-ink">단계별 원본 사진 ({media.length})</p>
        <div className={cn('flex flex-col gap-3', !embedded && 'overflow-x-auto lg:overflow-x-visible')}>
          {media.map((m) => {
            const caption = m.caption ? resolveText(m.caption, band) : m.alt?.ko;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setZoomed(m)}
                className="group relative flex w-full flex-col overflow-hidden rounded-ui border border-border bg-white p-1.5 text-left shadow-sm transition hover:border-accent hover:shadow-md focus-visible:outline-2 focus-visible:outline-accent"
                aria-label={caption ? `${caption} 크게 보기` : '참고 사진 크게 보기'}
              >
                <div className="relative w-full overflow-hidden rounded-ui">
                  <Media media={m} band={band} className="w-full rounded-ui object-contain" />
                  <span
                    aria-hidden
                    className="absolute right-1.5 bottom-1.5 inline-flex size-7 items-center justify-center rounded-full bg-ink/70 text-white opacity-0 transition group-hover:opacity-100"
                  >
                    <ZoomIn className="size-4" />
                  </span>
                </div>
                {caption && <span className="mt-1 px-0.5 text-sm leading-snug font-semibold text-ink-muted">{caption}</span>}
              </button>
            );
          })}
        </div>
      </section>
      <dialog
        ref={dialogRef}
        onCancel={(e) => {
          e.preventDefault();
          setZoomed(null);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) setZoomed(null);
        }}
        aria-label={zoomed?.caption ? resolveText(zoomed.caption, band) : '참고 조리 사진 크게 보기'}
        className="m-auto max-h-[90dvh] max-w-[min(56rem,92vw)] overflow-auto rounded-card border border-border bg-white p-4 shadow-2xl backdrop:bg-black/60"
      >
        {zoomed && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <p className="text-lg font-bold text-ink">{zoomed.caption ? resolveText(zoomed.caption, band) : zoomed.alt?.ko}</p>
              <IconButton label="닫기" variant="ghost" icon={<X aria-hidden className="size-6" />} onClick={() => setZoomed(null)} />
            </div>
            <Media media={zoomed} band={band} className="max-h-[75dvh] w-full rounded-ui object-contain" />
          </div>
        )}
      </dialog>
    </>
  );
}
