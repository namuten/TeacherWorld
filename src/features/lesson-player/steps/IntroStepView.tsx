import type { IntroStep } from '@/contracts';
import { RichText, t } from '@/ui';
import { Media } from '../../shared/Media';
import { usePlayer, useText } from '../player-context';
import { useTypeScale } from '../type-scale';
import { StepFrame } from './StepFrame';

export function IntroStepView({ step }: { step: IntroStep }) {
  const { lesson } = usePlayer();
  const tx = useText();
  const ts = useTypeScale();
  return (
    <StepFrame>
      <p className={ts.lead}>
        <RichText text={tx(step.hook)} />
      </p>
      {step.media && step.media.length > 0 && (
        <div className={step.media.length > 1 ? 'grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]' : 'flex flex-col gap-3'}>
          {step.media.map((m) => (
            <figure key={m.id} className="overflow-hidden rounded-card border border-border bg-white p-2 shadow-sm">
              <Media media={m} className="max-h-[38vh] w-full rounded-ui object-contain" />
              {m.caption && <figcaption className={`mt-1.5 px-1 font-semibold text-ink-muted ${ts.meta}`}>{tx(m.caption)}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      {step.showKeyQuestion && (
        <div className="rounded-card border-l-8 border-phase-intro bg-surface p-6 shadow-sm">
          <p className={`${ts.meta} font-bold text-phase-intro`}>{t('player.keyQuestion')}</p>
          <p className={ts.lead}>{tx(lesson.keyQuestion)}</p>
        </div>
      )}
    </StepFrame>
  );
}
