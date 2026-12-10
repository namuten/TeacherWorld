import type { z } from 'zod';
import type { Prediction } from '@/contracts';
import { t } from '@/ui';
import { useText } from '../player-context';
import { useTypeScale } from '../type-scale';
import { Section } from './StepFrame';

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];

/** Prediction prompt: no right answer — the class votes by hand. */
export function PredictionView({ prediction }: { prediction: z.infer<typeof Prediction> }) {
  const tx = useText();
  const ts = useTypeScale();
  return (
    <Section title={t('player.prediction')}>
      <p className={`${ts.body} font-bold`}>{tx(prediction.question)}</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {prediction.choices.map((c, i) => (
          <li key={c.id} className={`flex items-center gap-3 rounded-ui border-2 border-border bg-surface p-4 ${ts.body}`}>
            <span aria-hidden className="font-bold text-accent">{CIRCLED[i]}</span>
            {tx(c.text)}
          </li>
        ))}
      </ul>
    </Section>
  );
}
