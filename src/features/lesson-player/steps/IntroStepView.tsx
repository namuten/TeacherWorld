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
      {step.media?.map((m) => <Media key={m.id} media={m} className="max-h-[40vh] w-auto self-start rounded-card" />)}
      {step.showKeyQuestion && (
        <div className="rounded-card border-l-8 border-phase-intro bg-surface p-6 shadow-sm">
          <p className={`${ts.meta} font-bold text-phase-intro`}>{t('player.keyQuestion')}</p>
          <p className={ts.lead}>{tx(lesson.keyQuestion)}</p>
        </div>
      )}
    </StepFrame>
  );
}
