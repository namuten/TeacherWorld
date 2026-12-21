import { BookOpen, CheckCircle2, Clock, ListOrdered } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { resolveText } from '@/contracts';
import { GRADES, getLesson, gradeToBand, listLessons, stepsForBand } from '@/content-loader';
import { INCLUDE_DRAFTS, useContent } from '../shared/content';
import { usePrefsStore } from '../shared/prefs-store';
import { Badge, Button, Card, SegmentedControl, StateMessage, buttonClasses, t } from '@/ui';
import { PageHeader } from '../shared/PageHeader';
import { Media } from '../shared/Media';
import { lessonPath, lessonSlug, parseGrade } from '../shared/lesson-urls';
import { WebtoonDialog } from '../webtoon/WebtoonDialog';

export default function LessonListPage() {
  const { labId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const index = useContent();
  const lastGrade = usePrefsStore((s) => s.lastGrade);
  const taught = usePrefsStore((s) => s.taught);
  const setPref = usePrefsStore((s) => s.setPref);
  const lab = index.labs.get(labId);
  const grade = params.has('grade') ? parseGrade(params.get('grade')) : lastGrade;
  // Kept after closing so the dialog closes natively (focus returns to the card button) instead of unmounting.
  const [webtoon, setWebtoon] = useState<{ id: string; open: boolean } | null>(null);

  if (!lab || (lab.status !== 'published' && !INCLUDE_DRAFTS)) {
    return (
      <>
        <PageHeader title={t('home.comingSoon')} backTo="/" backLabel={t('nav.home')} />
        <StateMessage title={t('home.comingSoon')} body={t('list.labNotFound')} className="min-h-[50vh]" action={<Link to="/" className={buttonClasses('primary', 'lg')}>{t('nav.home')}</Link>} />
      </>
    );
  }

  const lessons = listLessons(index, { labId, grade: grade ?? undefined, includeDrafts: INCLUDE_DRAFTS });
  const band = grade ? gradeToBand(grade) : undefined;
  const webtoonLesson = webtoon ? getLesson(index, webtoon.id) : undefined;
  const setGrade = (g: number) => {
    const next = g === 0 ? null : g;
    setPref('lastGrade', next);
    setParams(next ? { grade: String(next) } : {}, { replace: true });
  };

  return (
    <>
      <PageHeader title={lab.title.ko} backTo="/" backLabel={t('nav.home')} />
      <main className="mx-auto flex max-w-[110rem] flex-col gap-6 px-6 py-6 2xl:px-12">
        <div className="flex flex-wrap items-center gap-4">
          <span id="grade-label" className="text-xl font-bold">{t('list.grade')}</span>
          <SegmentedControl
            label={t('list.grade')}
            size="lg"
            value={grade ?? 0}
            onChange={setGrade}
            options={[{ value: 0, label: t('list.allGrades') }, ...GRADES.map((g) => ({ value: Number(g), label: t('list.gradeN', { n: g }) }))]}
          />
        </div>
        {lessons.length === 0 ? (
          <StateMessage title={t('list.empty')} className="min-h-[40vh]" />
        ) : (
          <ul className="grid grid-cols-2 gap-5 xl:grid-cols-3 2xl:grid-cols-4">
            {lessons.map((l) => {
              const lesson = getLesson(index, l.id);
              const b = band && l.gradeBands.includes(band) ? band : l.gradeBands[0] ?? 'g3-4';
              const stepCount = lesson ? stepsForBand(lesson, b).length : 0;
              const hero = lesson?.media?.find((m) => m.id === 'hero' && m.kind === 'image');
              return (
                <li key={l.id} className="relative">
                  <Link to={lessonPath(labId, lessonSlug(l.id), band)} className="block h-full rounded-card">
                    <Card className="flex h-full flex-col gap-3 p-6 transition-shadow hover:shadow-lg">
                      {hero && <Media media={hero} band={b} className="aspect-[16/10] w-full rounded-ui object-cover" />}
                      <div className="flex flex-wrap gap-2">
                        {l.gradeBands.map((gb) => (
                          <Badge key={gb} tone="accent">{t(`band.${gb}`)}</Badge>
                        ))}
                        {l.status !== 'published' && <Badge tone="warning">{t(l.status === 'draft' ? 'list.draft' : 'list.review')}</Badge>}
                        {taught.includes(l.id) && (
                          <Badge tone="success">
                            <CheckCircle2 aria-hidden className="size-4" />
                            {t('list.taught')}
                          </Badge>
                        )}
                      </div>
                      <h2 className="text-2xl">{resolveText(l.title, b)}</h2>
                      <p className="flex-1 text-lg text-ink-muted">{resolveText(l.summary, b)}</p>
                      <p className={`flex gap-4 text-base font-semibold text-ink-muted${lesson?.webtoon ? ' pr-28' : ''}`}>
                        <span className="inline-flex items-center gap-1"><Clock aria-hidden className="size-5" />{t('list.minutes', { n: l.defaultMinutes })}</span>
                        <span className="inline-flex items-center gap-1"><ListOrdered aria-hidden className="size-5" />{t('list.steps', { n: stepCount })}</span>
                      </p>
                    </Card>
                  </Link>
                  {/* Sibling of the card link (not inside it), so it never triggers the card's navigation. */}
                  {lesson?.webtoon && (
                    <Button
                      variant="secondary"
                      className="absolute right-4 bottom-4 whitespace-nowrap"
                      icon={<BookOpen aria-hidden className="size-5" />}
                      aria-label={t('webtoon.cardButtonLabel', { title: resolveText(l.title, b) })}
                      onClick={() => setWebtoon({ id: l.id, open: true })}
                    >
                      {t('webtoon.cardButton')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
      {webtoonLesson && webtoon && (
        <WebtoonDialog key={webtoon.id} lesson={webtoonLesson} band={band} open={webtoon.open} onClose={() => setWebtoon({ ...webtoon, open: false })} />
      )}
    </>
  );
}
