import { BookOpen, ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { Badge, StateMessage, t } from '@/ui';
import { INCLUDE_DRAFTS, useContent } from '../shared/content';
import { buildReviewHub, type HubLesson } from './review-hub';

function LessonRow({ lesson, highlight = false }: { lesson: HubLesson; highlight?: boolean }) {
  return (
    <Link
      to={lesson.href}
      className={`flex min-h-14 items-center gap-3 rounded-card border-2 p-4 transition-colors ${
        highlight ? 'border-accent bg-accent-soft' : 'border-transparent bg-surface hover:border-accent'
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xl font-bold">{lesson.title}</span>
        <span className="mt-1 flex flex-wrap gap-1">
          {lesson.gradeBands.map((gb) => (
            <Badge key={gb} tone="accent">{t(`band.${gb}`)}</Badge>
          ))}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-base font-semibold text-accent">
        <BookOpen aria-hidden className="size-5" />
        {t('hub.open')}
        <ChevronRight aria-hidden className="size-5" />
      </span>
    </Link>
  );
}

/**
 * Student review hub shown instead of teacher screens on phone-width viewports (AppShell). Lists the
 * lessons with a webtoon; a lab or lesson named in the current URL comes first. Links only to webtoons.
 */
export function PhoneReviewHub() {
  const { pathname } = useLocation();
  const hub = buildReviewHub(useContent(), { includeDrafts: INCLUDE_DRAFTS, pathname });

  return (
    <main className="min-h-dvh bg-surface-muted pb-8">
      <header className="flex flex-col gap-1 px-4 pt-6 pb-4">
        <p className="text-base font-semibold text-ink-muted">{t('app.title')}</p>
        <h1 className="text-3xl font-extrabold">{t('hub.title')}</h1>
        <p className="text-base text-ink-muted">{t('hub.tagline')}</p>
      </header>
      {hub.sections.length === 0 ? (
        <StateMessage title={t('hub.empty')} className="min-h-[50vh]" />
      ) : (
        <div className="flex flex-col gap-6 px-4">
          {hub.focus && (
            <section aria-labelledby="hub-focus-h" className="flex flex-col gap-2">
              <h2 id="hub-focus-h" className="text-lg font-bold text-accent">{t('hub.focus')}</h2>
              <LessonRow lesson={hub.focus} highlight />
            </section>
          )}
          {hub.sections.map((s) => (
            <section key={s.labId} aria-labelledby={`hub-${s.labId}-h`} className="flex flex-col gap-2">
              <h2 id={`hub-${s.labId}-h`} className="text-xl font-bold">{t(s.titleKey)}</h2>
              <ul className="flex flex-col gap-2">
                {s.lessons.map((l) => (
                  <li key={l.id}>
                    <LessonRow lesson={l} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
