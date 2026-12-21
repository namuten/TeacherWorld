import { BookOpen, ExternalLink as ExternalLinkIcon, FileText, History, Maximize, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { resolveText, type GradeBand } from '@/contracts';
import { getCatalogForLab, getLesson, partName, stepsForBand } from '@/content-loader';
import { useContent } from '../shared/content';
import { usePrefsStore } from '../shared/prefs-store';
import { Badge, Button, Card, SegmentedControl, StateMessage, buttonClasses, t, toast } from '@/ui';
import { PageHeader } from '../shared/PageHeader';
import { Media } from '../shared/Media';
import { KIND_COLOR, KIND_LABEL } from '../shared/kind';
import { chooseBand, labPath, lessonIdFrom, stepPath } from '../shared/lesson-urls';
import { WebtoonDialog } from '../webtoon/WebtoonDialog';
import { useSessionStore } from '../lesson-player/session-store';
import { prepareResume, resumePath } from '../shared/resume';
import { disposeLessonRuntimes } from '../lesson-player/lesson-runtime';
import { ExternalLink } from '../shared/ExternalLink';
import { lessonDesignUrl } from '../shared/help-links';

export default function LessonOverviewPage() {
  const { labId = '', lessonSlug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const index = useContent();
  const lastGrade = usePrefsStore((s) => s.lastGrade);
  const clearLesson = useSessionStore((s) => s.clearLesson);
  const clearPosition = usePrefsStore((s) => s.clearPosition);
  const lessonId = lessonIdFrom(labId, lessonSlug);
  const lesson = getLesson(index, lessonId);
  const saved = usePrefsStore((s) => s.positions[lessonId]);
  const [webtoonOpen, setWebtoonOpen] = useState(false);
  const designUrl = lessonDesignUrl(lessonId);

  if (!lesson) {
    return (
      <>
        <PageHeader title={t('overview.notFound')} backTo={labPath(labId)} backLabel={t('nav.lessonList')} />
        <StateMessage title={t('overview.notFound')} className="min-h-[50vh]" />
      </>
    );
  }

  const band = chooseBand(lesson.gradeBands, params.get('band'), lastGrade);
  const steps = stepsForBand(lesson, band);
  const first = steps[0];
  const tx = (g: Parameters<typeof resolveText>[0]) => resolveText(g, band);
  const byBand = <T extends { bands?: GradeBand[] | undefined }>(xs: readonly T[] | undefined) => (xs ?? []).filter((x) => !x.bands || x.bands.includes(band));
  const catalog = getCatalogForLab(index, labId);
  const totalMin = steps.reduce((n, s) => n + s.durationMin, 0);
  const heroMedia = lesson.media?.find((m) => m.id === 'hero' && m.kind === 'image');
  const ingredientsMedia = lesson.media?.find((m) => m.id === 'ingredients' && m.kind === 'image');

  return (
    <>
      <PageHeader
        title={tx(lesson.title)}
        backTo={labPath(labId, lastGrade)}
        backLabel={t('nav.lessonList')}
        actions={
          // Review webtoon (CR-7): opens as a layer popup over the overview; students use the /webtoon route.
          lesson.webtoon && (
            <Button variant="secondary" className="whitespace-nowrap" icon={<BookOpen aria-hidden className="size-6" />} onClick={() => setWebtoonOpen(true)} data-testid="webtoon-link">
              {t('webtoon.open')}
            </Button>
          )
        }
      />
      <main className="mx-auto grid max-w-[110rem] gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] 2xl:px-12">
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3 p-6">
            <div className="flex flex-wrap items-center gap-3">
              {lesson.gradeBands.length > 1 ? (
                <SegmentedControl
                  label={t('band.label')}
                  value={band}
                  onChange={(b) => setParams({ band: b }, { replace: true })}
                  options={lesson.gradeBands.map((b) => ({ value: b, label: t(`band.${b}`) }))}
                />
              ) : (
                <Badge tone="accent">{t(`band.${band}`)}</Badge>
              )}
              <Badge>{t('list.minutes', { n: lesson.defaultMinutes })}</Badge>
            </div>
            <p className="text-xl">{tx(lesson.summary)}</p>
            {heroMedia && (
              <figure className="overflow-hidden rounded-ui border border-border bg-surface-muted">
                <Media media={heroMedia} band={band} className="max-h-72 w-full object-cover" />
                {heroMedia.caption && <figcaption className="px-3 py-1.5 text-sm font-semibold text-ink-muted">{tx(heroMedia.caption)}</figcaption>}
              </figure>
            )}
            <div className="rounded-ui bg-accent-soft p-4">
              <p className="text-base font-semibold text-accent">{t('overview.keyQuestion')}</p>
              <p className="text-2xl font-bold">{tx(lesson.keyQuestion)}</p>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="mb-3 text-2xl">{t('overview.objectives')}</h2>
            <ul className="list-disc space-y-2 pl-6 text-lg">
              {byBand(lesson.objectives).map((o) => (
                <li key={o.id}>{tx(o.text)}</li>
              ))}
            </ul>
          </Card>

          {lesson.kit && (
            <Card className="p-6">
              <h2 className="mb-3 text-2xl">
                {t('overview.kit')} <span className="text-lg font-semibold text-ink-muted">· {t(`overview.buildUnit.${lesson.kit.buildUnit}`)}</span>
              </h2>
              {ingredientsMedia && (
                <figure className="mb-4 overflow-hidden rounded-ui border border-border bg-white p-2">
                  <Media media={ingredientsMedia} band={band} className="w-full rounded-ui object-contain" />
                  {ingredientsMedia.caption && <figcaption className="mt-1 px-1 text-sm font-semibold text-ink-muted">{tx(ingredientsMedia.caption)}</figcaption>}
                </figure>
              )}
              <ul className="grid grid-cols-2 gap-2 text-lg">
                {lesson.kit.parts.map((p) => (
                  <li key={p.partId} className="flex justify-between gap-2 rounded-ui bg-surface-muted px-3 py-2">
                    <span>{catalog ? partName(index, catalog.catalogId, p.partId, band) : p.partId}</span>
                    <span className="tabular font-bold">×{p.qty}</span>
                  </li>
                ))}
                {lesson.kit.extraMaterials?.map((m) => (
                  <li key={m.name.ko} className="flex justify-between gap-2 rounded-ui bg-surface-muted px-3 py-2">
                    <span>{m.name.ko}</span>
                    {m.qty && <span className="font-bold">{m.qty}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {lesson.safety && lesson.safety.length > 0 && (
            <Card className="border-warning p-6">
              <h2 className="mb-3 flex items-center gap-2 text-2xl text-warning">
                <ShieldAlert aria-hidden className="size-7" />
                {t('overview.safety')}
              </h2>
              <ul className="list-disc space-y-1 pl-6 text-lg">
                {lesson.safety.map((s) => (
                  <li key={s.ko}>{s.ko}</li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Card className="p-6">
            <h2 className="mb-3 text-2xl">
              {t('overview.steps')} <span className="text-lg font-semibold text-ink-muted">· {t('list.minutes', { n: totalMin })}</span>
            </h2>
            <ol className="flex flex-col gap-2">
              {steps.map((s, i) => (
                <li key={s.id}>
                  <Link to={stepPath(labId, lessonSlug, s.id, { band })} className="flex items-center gap-3 rounded-ui px-3 py-2 text-lg hover:bg-surface-sunken">
                    <span className="tabular w-8 text-right font-bold text-ink-muted">{i + 1}</span>
                    <span className="w-24 shrink-0 rounded-full px-2 py-0.5 text-center text-sm font-bold text-white" style={{ background: KIND_COLOR[s.kind] }}>
                      {t(KIND_LABEL[s.kind])}
                    </span>
                    <span className="flex-1">{tx(s.title)}</span>
                    <span className="tabular text-ink-muted">{t('list.minutes', { n: s.durationMin })}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Card>

          {lesson.teacherNotes && lesson.teacherNotes.length > 0 && (
            <Card className="p-6">
              <details>
                <summary className="cursor-pointer text-2xl font-bold">{t('overview.teacherNotes')}</summary>
                <ul className="mt-3 list-disc space-y-2 pl-6 text-lg">
                  {byBand(lesson.teacherNotes).map((n, i) => (
                    <li key={i}>{n.text.ko}</li>
                  ))}
                </ul>
              </details>
            </Card>
          )}

          {first && (
            <div className="flex flex-wrap gap-3">
              {/* Labels never wrap; buttons size to their label (basis auto) and grow, so a button that
                  doesn't fit moves to the next row instead of squeezing 수업 시작 onto two lines. */}
              {saved && saved.stepNumber > 1 && (
                <Link to={resumePath(saved)} onClick={() => prepareResume(lessonId, saved)} className={buttonClasses('primary', 'xl', 'basis-full whitespace-nowrap')} data-testid="resume-offer">
                  <History aria-hidden className="size-7" />
                  {t('resume.action')} · {t('home.resumeStep', { step: saved.stepNumber })}
                </Link>
              )}
              <Link to={stepPath(labId, lessonSlug, first.id, { band })} className={buttonClasses(saved && saved.stepNumber > 1 ? 'secondary' : 'primary', 'xl', 'grow whitespace-nowrap')}>
                <Play aria-hidden className="size-7" />
                {t('overview.start')}
              </Link>
              <Link to={stepPath(labId, lessonSlug, first.id, { band, present: true })} className={buttonClasses('secondary', 'xl', 'grow whitespace-nowrap')}>
                <Maximize aria-hidden className="size-7" />
                {t('overview.startPresent')}
              </Link>
              <Button
                size="xl"
                variant="ghost"
                className="whitespace-nowrap"
                icon={<RotateCcw aria-hidden className="size-6" />}
                onClick={() => {
                  clearLesson(lessonId);
                  clearPosition(lessonId);
                  disposeLessonRuntimes(lessonId);
                  toast(t('settings.cleared'));
                }}
              >
                {t('overview.restart')}
              </Button>
            </div>
          )}

          {/* Teacher-only, below the CTAs: a quiet text link, never inside the player. */}
          {designUrl && (
            <ExternalLink
              href={designUrl}
              className="inline-flex min-h-12 items-center gap-2 self-start rounded-ui px-1 text-lg font-semibold text-accent underline underline-offset-4"
              data-testid="lesson-design-link"
            >
              <FileText aria-hidden className="size-5" />
              {t('overview.design')}
              <ExternalLinkIcon aria-hidden className="size-4" />
            </ExternalLink>
          )}
        </div>
      </main>
      <WebtoonDialog lesson={lesson} band={band} open={webtoonOpen} onClose={() => setWebtoonOpen(false)} />
    </>
  );
}
