import { useLayoutEffect } from 'react';
import { Link, useParams } from 'react-router';
import { resolveText } from '@/contracts';
import { getLesson } from '@/content-loader';
import { StateMessage, buttonClasses, t } from '@/ui';
import { useContent } from '../shared/content';
import { lessonIdFrom } from '../shared/lesson-urls';
import { WebtoonStrip } from './WebtoonStrip';

/**
 * Student review webtoon (CR-7), opened at home from a link the teacher shares. Phone first: no teacher
 * controls and no links into the player; the only link is back to `#/`, the review hub on a phone. Rendered outside AppShell, so it is not hidden on small screens.
 */
export default function WebtoonPage() {
  const { labId = '', lessonSlug = '' } = useParams();
  const index = useContent();
  const lesson = getLesson(index, lessonIdFrom(labId, lessonSlug));
  // In-app arrivals (from the review hub) keep the window's scroll; always start at the title and page 1.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [labId, lessonSlug]);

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

  return (
    <main className="min-h-dvh bg-surface-muted pb-8">
      <header className="mx-auto flex max-w-[1100px] flex-col gap-1 px-4 pt-6 pb-4">
        <Link to="/" className={buttonClasses('secondary', 'md', 'mb-3 self-start')}>
          {t('webtoon.moreLessons')}
        </Link>
        <p className="text-base font-semibold text-ink-muted">{lessonTitle}</p>
        <h1 className="text-2xl font-bold md:text-3xl">{resolveText(webtoon.title, band)}</h1>
        <p className="text-base text-ink-muted">{t('webtoon.zoomHint')}</p>
      </header>
      <WebtoonStrip webtoon={webtoon} className="md:px-4" />
    </main>
  );
}
