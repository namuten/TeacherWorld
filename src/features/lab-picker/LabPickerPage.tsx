import { ArrowRight, BookOpen, Play, Settings } from 'lucide-react';
import { Link } from 'react-router';
import { resolveText } from '@/contracts';
import { getLesson } from '@/content-loader';
import { INCLUDE_DRAFTS, useContent } from '../shared/content';
import { latestPosition, usePrefsStore } from '../shared/prefs-store';
import { prepareResume, resumePath } from '../shared/resume';
import { Card, buttonClasses, cn, t } from '@/ui';
import { LAB_CARDS } from '../shared/labs';
import { labPath } from '../shared/lesson-urls';
import { ExternalLink } from '../shared/ExternalLink';
import { HELP_LINKS } from '../shared/help-links';

export default function LabPickerPage() {
  const index = useContent();
  const positions = usePrefsStore((s) => s.positions);
  const last = latestPosition(positions);
  const lastGrade = usePrefsStore((s) => s.lastGrade);
  const resumeLesson = last ? getLesson(index, last.lessonId) : undefined;

  return (
    <main className="mx-auto flex min-h-dvh max-w-[110rem] flex-col gap-8 px-6 py-8 2xl:px-12 2xl:py-12">
      <header className="flex flex-wrap items-start gap-4">
        <div className="flex-1">
          <h1 className="text-4xl font-extrabold 2xl:text-5xl">{t('app.title')}</h1>
          <p className="mt-2 text-xl text-ink-muted 2xl:text-2xl">{t('app.tagline')}</p>
        </div>
        <ExternalLink href={HELP_LINKS.teacherGuide} className={buttonClasses('secondary', 'lg')} data-testid="home-guide-link">
          <BookOpen aria-hidden className="size-6" />
          {t('nav.guide')}
        </ExternalLink>
        <Link to="/settings" className={buttonClasses('secondary', 'lg')}>
          <Settings aria-hidden className="size-6" />
          {t('nav.settings')}
        </Link>
      </header>

      {last && resumeLesson && (
        <section aria-labelledby="resume-h">
          <Link
            to={resumePath(last)}
            onClick={() => prepareResume(last.lessonId, last)}
            className="flex items-center gap-5 rounded-card border-2 border-accent bg-accent-soft p-5 transition-colors hover:bg-surface 2xl:p-6"
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
              <Play aria-hidden className="size-7" />
            </span>
            <span className="min-w-0 flex-1">
              <span id="resume-h" className="block text-lg font-semibold text-accent">{t('home.resume')}</span>
              <span className="block truncate text-2xl font-bold">
                {resolveText(resumeLesson.title, last.band)} · {t('home.resumeStep', { step: last.stepNumber })}
              </span>
            </span>
            <ArrowRight aria-hidden className="size-8 text-accent" />
          </Link>
        </section>
      )}

      <section aria-labelledby="labs-h" className="flex flex-col gap-4">
        <h2 id="labs-h" className="text-2xl 2xl:text-3xl">{t('home.chooseLab')}</h2>
        <ul className="grid grid-cols-2 gap-5 xl:grid-cols-4 2xl:gap-8">
          {LAB_CARDS.map((lab) => {
            const content = index.labs.get(lab.id);
            const enabled = !!content && (content.status === 'published' || INCLUDE_DRAFTS);
            const Icon = lab.icon;
            const body = (
              <Card className={cn('flex h-full flex-col gap-4 p-6 2xl:p-8', enabled ? 'transition-shadow hover:shadow-lg' : 'opacity-70')}>
                <span
                  className="grid size-16 place-items-center rounded-2xl text-white 2xl:size-20"
                  style={{ background: enabled ? lab.accentVar : 'var(--color-neutral-400)' }}
                >
                  <Icon aria-hidden className="size-9 2xl:size-11" />
                </span>
                <span className="text-2xl font-bold 2xl:text-3xl">{t(lab.titleKey)}</span>
                <span className="flex-1 text-lg text-ink-muted">{t(lab.descKey)}</span>
                <span className={buttonClasses(enabled ? 'primary' : 'secondary', 'lg', 'w-full')} aria-hidden>
                  {enabled ? t('home.start') : t('home.comingSoon')}
                </span>
              </Card>
            );
            return (
              <li key={lab.id}>
                {enabled ? (
                  <Link to={labPath(lab.id, lastGrade)} className="block h-full rounded-card" aria-label={t(lab.titleKey)}>
                    {body}
                  </Link>
                ) : (
                  <div aria-disabled="true" tabIndex={0} aria-label={`${t(lab.titleKey)} — ${t('home.comingSoon')}`} className="h-full rounded-card">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
