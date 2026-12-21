import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router';
import type { WrapUpStep } from '@/contracts';
import { getLesson } from '@/content-loader';
import { RichText, buttonClasses, t } from '@/ui';
import { lessonPath, lessonSlug } from '../../shared/lesson-urls';
import { Media } from '../../shared/Media';
import { usePlayer, useText } from '../player-context';
import { useTypeScale } from '../type-scale';
import { Section, StepFrame } from './StepFrame';

export function WrapUpStepView({ step }: { step: WrapUpStep }) {
  const { index, labId, band, presenting } = usePlayer();
  const tx = useText();
  const ts = useTypeScale();
  const next = step.nextLessonId ? getLesson(index, step.nextLessonId) : undefined;
  return (
    <StepFrame>
      {step.media && step.media.length > 0 && (
        <div className="flex flex-wrap gap-4">
          {step.media.map((m) => (
            <figure key={m.id} className="overflow-hidden rounded-card border border-border bg-white p-2 shadow-sm">
              <Media media={m} band={band} className="max-h-[34vh] w-auto rounded-ui object-contain" />
              {m.caption && <figcaption className={`mt-1.5 px-1 font-semibold text-ink-muted ${ts.meta}`}>{tx(m.caption)}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      <Section title={t('player.takeaways')}>
        <ul className={`flex flex-col gap-3 ${ts.body}`}>
          {step.takeaways.map((x, i) => (
            <li key={i} className="flex items-start gap-3">
              <CheckCircle2 aria-hidden className="mt-1 size-[1.2em] shrink-0 text-success" />
              <span>
                <RichText text={tx(x)} />
              </span>
            </li>
          ))}
        </ul>
      </Section>
      {step.reflection && (
        <Section title={t('player.reflection')}>
          <p className={ts.body}>{tx(step.reflection)}</p>
        </Section>
      )}
      {step.homeConnection && (
        <Section title={t('player.homeConnection')}>
          <p className={ts.body}>{tx(step.homeConnection)}</p>
        </Section>
      )}
      {step.cleanupChecklist && <p className={`${ts.body} font-bold text-warning`}>{t('player.cleanup')}</p>}
      {next && !presenting && (
        <Link to={lessonPath(labId, lessonSlug(next.id), band)} className={buttonClasses('primary', 'lg', 'self-start')}>
          {t('player.nextLesson')}: {tx(next.title)}
          <ArrowRight aria-hidden className="size-6" />
        </Link>
      )}
    </StepFrame>
  );
}
