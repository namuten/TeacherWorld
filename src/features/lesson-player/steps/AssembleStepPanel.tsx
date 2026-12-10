import type { AssembleStep, ExperimentStep } from '@/contracts';
import { RichText, t } from '@/ui';
import { forBand, usePlayer, useText } from '../player-context';
import { useSessionStore } from '../session-store';
import { useTypeScale } from '../type-scale';
import { PredictionView } from './PredictionView';
import { Section } from './StepFrame';
import { trialSetup } from '../trial-setup';

/** Instruction panel content for 3D steps (shown beside the workspace). */
export function AssembleInstruction({ step }: { step: AssembleStep }) {
  const tx = useText();
  const ts = useTypeScale();
  return (
    <div className="flex flex-col gap-4">
      <p className={ts.body}>
        <RichText text={tx(step.instruction)} />
      </p>
      {step.commonErrors && step.commonErrors.length > 0 && (
        <Section title={t('player.commonErrors')}>
          <ul className="flex flex-col gap-2 text-lg">
            {step.commonErrors.map((e, i) => (
              <li key={i} className="rounded-ui bg-warning-soft p-3">
                <p className="font-bold">{tx(e.text)}</p>
                <p>{tx(e.fix)}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

export function ExperimentInstruction({ step }: { step: ExperimentStep }) {
  const { lesson, band } = usePlayer();
  const tx = useText();
  const ts = useTypeScale();
  const revealed = useSessionStore((s) => !!s.lessons[lesson.id]?.revealed[`${step.id}:expected`]);
  const trials = forBand(step.trials, band);
  const setupOf = (id: string) => trialSetup(step, id, band);
  return (
    <div className="flex flex-col gap-5">
      <Section title={t('player.question')}>
        <p className={`${ts.body} font-bold`}>{tx(step.question)}</p>
      </Section>
      {step.setupInstruction && <p className="text-lg">{tx(step.setupInstruction)}</p>}
      {step.prediction && <PredictionView prediction={step.prediction} />}
      <dl className="grid gap-2 text-lg">
        <div>
          <dt className="font-bold text-ink-muted">{t('player.variables.independent')}</dt>
          <dd>{step.variables.independent.map((v) => tx(v.label)).join(', ')}</dd>
        </div>
        <div>
          <dt className="font-bold text-ink-muted">{t('player.variables.dependent')}</dt>
          <dd>{step.variables.dependent.map((v) => tx(v.label)).join(', ')}</dd>
        </div>
        {step.variables.controlled.length > 0 && (
          <div>
            <dt className="font-bold text-ink-muted">{t('player.variables.controlled')}</dt>
            <dd>{step.variables.controlled.map((c) => tx(c)).join(', ')}</dd>
          </div>
        )}
      </dl>
      <Section title={t('player.trials')}>
        <ol className="flex flex-col gap-2 text-lg">
          {trials.map((tr, i) => (
            <li key={tr.id} className="rounded-ui bg-surface-muted p-3">
              <p className="font-bold">
                {i + 1}. {tx(tr.label)}
              </p>
              {setupOf(tr.id).length > 0 && (
                <p className="text-base text-ink-muted">{setupOf(tr.id).map((e) => `${e.label}: ${e.value}`).join(' · ')}</p>
              )}
              {tr.instruction && <p>{tx(tr.instruction)}</p>}
              {revealed && (
                <ul className="mt-1 text-success">
                  {tr.expected.map((ex) => (
                    <li key={ex.variableId}>→ {tx(ex.description)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </Section>
      {step.realVsSimNote && (
        <Section title={t('player.realVsSim')}>
          <p className="text-lg">{tx(step.realVsSimNote)}</p>
        </Section>
      )}
    </div>
  );
}
