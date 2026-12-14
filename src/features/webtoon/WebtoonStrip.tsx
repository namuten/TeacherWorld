import { X } from 'lucide-react';
import { useState } from 'react';
import type { LessonWebtoon, MediaRef } from '@/contracts';
import { Button, Dialog, cn, t } from '@/ui';

/** Page files are 16:9 (1600×900); width/height reserve the space before the image loads. */
const PAGE_W = 1600;
const PAGE_H = 900;

function pageSrc(page: MediaRef): string {
  return `${import.meta.env.BASE_URL}${page.src.replace(/^\/+/, '')}`;
}

/**
 * The webtoon pages stacked full width (page 1 eager, the rest lazy), tap a page to zoom it at natural
 * width, credit underneath. Shared by the student route and the WebtoonDialog popup (CR-7).
 */
export function WebtoonStrip({ webtoon, className }: { webtoon: LessonWebtoon; className?: string }) {
  const [zoomed, setZoomed] = useState<number | null>(null);
  const zoomPage = zoomed === null ? undefined : webtoon.pages[zoomed];
  return (
    <div className={cn('mx-auto w-full max-w-[1100px]', className)}>
      <ol className="flex w-full flex-col gap-3 md:gap-6">
        {webtoon.pages.map((page, i) => (
          <li key={page.id}>
            <button
              type="button"
              aria-label={t('webtoon.pageLabel', { n: i + 1 })}
              onClick={() => setZoomed(i)}
              className="block w-full cursor-zoom-in focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-accent md:overflow-hidden md:rounded-card md:shadow"
            >
              <img
                src={pageSrc(page)}
                alt={page.alt?.ko ?? ''}
                width={PAGE_W}
                height={PAGE_H}
                {...(i > 0 ? { loading: 'lazy' as const } : {})}
                className="block h-auto w-full"
              />
            </button>
          </li>
        ))}
      </ol>
      {webtoon.credit && <p className="mt-4 px-4 text-sm text-ink-muted md:px-0">{webtoon.credit}</p>}

      {/* Nested in WebtoonDialog when shown in the popup; Dialog stops cancel/close so only this layer closes. */}
      <Dialog
        open={zoomPage !== undefined}
        onClose={() => setZoomed(null)}
        title={zoomed === null ? '' : t('webtoon.pageLabel', { n: zoomed + 1 })}
        className="h-dvh! max-h-dvh! w-screen! max-w-none! rounded-none!"
        footer={
          <Button variant="primary" size="lg" data-autofocus icon={<X aria-hidden className="size-6" />} onClick={() => setZoomed(null)}>
            {t('webtoon.close')}
          </Button>
        }
      >
        {zoomPage && <img src={pageSrc(zoomPage)} alt={zoomPage.alt?.ko ?? ''} width={PAGE_W} height={PAGE_H} className="block h-auto max-w-none" />}
      </Dialog>
    </div>
  );
}
