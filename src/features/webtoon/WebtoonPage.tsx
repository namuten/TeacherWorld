import { X } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { resolveText, type MediaRef } from '@/contracts';
import { getLesson } from '@/content-loader';
import { Button, Dialog, StateMessage, t } from '@/ui';
import { useContent } from '../shared/content';
import { lessonIdFrom } from '../shared/lesson-urls';

/** Page files are 16:9 (1600×900); width/height reserve the space before the image loads. */
const PAGE_W = 1600;
const PAGE_H = 900;

function pageSrc(page: MediaRef): string {
  return `${import.meta.env.BASE_URL}${page.src.replace(/^\/+/, '')}`;
}

/**
 * Student review webtoon (CR-7), opened at home from a link the teacher shares. Phone first: no teacher
 * controls and no links into the player. Rendered outside AppShell, so it is not hidden on small screens.
 */
export default function WebtoonPage() {
  const { labId = '', lessonSlug = '' } = useParams();
  const index = useContent();
  const lesson = getLesson(index, lessonIdFrom(labId, lessonSlug));
  const [zoomed, setZoomed] = useState<number | null>(null);

  if (!lesson) return <StateMessage title={t('overview.notFound')} className="min-h-dvh" />;

  const band = lesson.gradeBands[0] ?? 'g3-4';
  const lessonTitle = resolveText(lesson.title, band);
  const webtoon = lesson.webtoon;
  if (!webtoon) {
    return (
      <main className="min-h-dvh bg-surface-muted">
        <StateMessage title={t('webtoon.empty')} body={lessonTitle} className="min-h-dvh" />
      </main>
    );
  }

  const zoomPage = zoomed === null ? undefined : webtoon.pages[zoomed];
  return (
    <main className="min-h-dvh bg-surface-muted pb-8">
      <header className="mx-auto flex max-w-[1100px] flex-col gap-1 px-4 pt-6 pb-4">
        <p className="text-base font-semibold text-ink-muted">{lessonTitle}</p>
        <h1 className="text-2xl font-bold md:text-3xl">{resolveText(webtoon.title, band)}</h1>
        <p className="text-base text-ink-muted">{t('webtoon.zoomHint')}</p>
      </header>
      <ol className="mx-auto flex w-full max-w-[1100px] flex-col gap-3 md:gap-6 md:px-4">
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
      {webtoon.credit && <p className="mx-auto mt-4 max-w-[1100px] px-4 text-sm text-ink-muted">{webtoon.credit}</p>}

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
    </main>
  );
}
