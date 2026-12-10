import type { ExplainStep } from '@/contracts';
import { RichText, t } from '@/ui';
import { Media } from '../../shared/Media';
import { forBand, usePlayer, useText } from '../player-context';
import { useTypeScale } from '../type-scale';
import { Section, StepFrame } from './StepFrame';

export function ExplainStepView({ step }: { step: ExplainStep }) {
  const { band } = usePlayer();
  const tx = useText();
  const ts = useTypeScale();
  const terms = forBand(step.keyTerms, band);
  return (
    <StepFrame>
      <div className={`flex flex-col gap-4 ${ts.body}`}>
        {step.body.map((p, i) => (
          <p key={i}>
            <RichText text={tx(p)} />
          </p>
        ))}
      </div>
      {terms.length > 0 && (
        <Section title={t('player.keyTerms')}>
          <dl className={`grid gap-3 ${ts.body}`}>
            {terms.map((k) => (
              <div key={k.term.ko} className="rounded-ui bg-surface p-4 shadow-sm">
                <dt className="font-extrabold text-phase-explain">{k.term.ko}</dt>
                <dd>{tx(k.definition)}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
      {step.realWorld && step.realWorld.length > 0 && (
        <Section title={t('player.realWorld')}>
          <ul className={`grid gap-3 ${ts.body}`}>
            {step.realWorld.map((r, i) => (
              <li key={i} className="flex flex-col gap-2">
                {r.media && <Media media={r.media} className="max-h-[30vh] w-auto rounded-card" />}
                <span>{tx(r.text)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </StepFrame>
  );
}
