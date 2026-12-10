import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { QuizItem, QuizStep } from '@/contracts';
import { Button, RichText, cn, t } from '@/ui';
import { Media } from '../../shared/Media';
import { forBand, usePlayer, useText } from '../player-context';
import { useSessionStore } from '../session-store';
import { useTypeScale } from '../type-scale';
import { StepFrame } from './StepFrame';

const CIRCLED = ['①', '②', '③', '④', '⑤'];

/** Teacher-reveal quiz (stage0-contract R18): the class answers aloud; S / 정답 공개 reveals. */
export function QuizStepView({ step }: { step: QuizStep }) {
  const { lesson, band } = usePlayer();
  const tx = useText();
  const ts = useTypeScale();
  const items = forBand(step.items, band);
  const rawIndex = useSessionStore((s) => s.lessons[lesson.id]?.quizIndex[step.id] ?? 0);
  const index = Math.min(rawIndex, Math.max(0, items.length - 1));
  const item = items[index];
  const revealed = useSessionStore((s) => (item ? !!s.lessons[lesson.id]?.revealed[`${step.id}:${item.id}`] : false));
  const setQuizIndex = useSessionStore((s) => s.setQuizIndex);
  const toggleReveal = useSessionStore((s) => s.toggleReveal);
  if (!item) return <StepFrame>{null}</StepFrame>;

  return (
    <StepFrame>
      <div className="flex items-center gap-3">
        <span className={`${ts.meta} tabular font-bold text-phase-quiz`}>{t('quiz.itemOf', { n: index + 1, total: items.length })}</span>
        <span className="flex gap-1.5" aria-hidden>
          {items.map((it, i) => (
            <span key={it.id} className={cn('size-3 rounded-full', i === index ? 'bg-phase-quiz' : 'bg-border')} />
          ))}
        </span>
      </div>
      <p className={ts.question} data-testid="quiz-question">
        <RichText text={tx(item.prompt)} />
      </p>
      {item.media && <Media media={item.media} className="max-h-[30vh] w-auto self-start rounded-card" />}
      <QuizBody item={item} revealed={revealed} />
      {revealed && (
        <div role="status" className={`rounded-card border-l-8 border-success bg-success-soft p-5 ${ts.body}`}>
          <p className="font-bold">{tx(item.feedback.correct)}</p>
          {item.explanation && <p className="mt-2">{tx(item.explanation)}</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button size="lg" variant="secondary" disabled={index === 0} onClick={() => setQuizIndex(lesson.id, step.id, index - 1)} icon={<ChevronLeft aria-hidden className="size-6" />}>
          {t('quiz.prevItem')}
        </Button>
        <Button
          size="lg"
          variant={revealed ? 'secondary' : 'primary'}
          shortcut="S"
          onClick={() => toggleReveal(lesson.id, `${step.id}:${item.id}`)}
          icon={revealed ? <EyeOff aria-hidden className="size-6" /> : <Eye aria-hidden className="size-6" />}
        >
          {revealed ? t('quiz.hide') : t('quiz.reveal')}
        </Button>
        <Button size="lg" variant="secondary" disabled={index >= items.length - 1} onClick={() => setQuizIndex(lesson.id, step.id, index + 1)} icon={<ChevronRight aria-hidden className="size-6" />}>
          {t('quiz.nextItem')}
        </Button>
      </div>
    </StepFrame>
  );
}

function Tile({ mark, children, correct, revealed }: { mark: string; children: ReactNode; correct: boolean; revealed: boolean }) {
  const ts = useTypeScale();
  return (
    <li
      className={cn(
        'flex min-h-16 items-center gap-4 rounded-card border-[3px] bg-surface p-4 transition-colors',
        ts.body,
        revealed && correct ? 'border-success bg-success-soft' : 'border-border-strong',
        revealed && !correct && 'border-dashed text-ink-muted',
      )}
      data-testid="quiz-tile"
      data-state={revealed ? (correct ? 'correct' : 'wrong') : undefined}
    >
      <span aria-hidden className="text-[1.3em] font-extrabold text-accent">{mark}</span>
      <span className="flex-1">{children}</span>
      {revealed && correct && (
        <span className="inline-flex items-center gap-1 rounded-full bg-success px-3 py-1 text-base font-bold text-white present:text-2xl">
          <Check aria-hidden className="size-5" />
          {t('quiz.correct')}
        </span>
      )}
      {/* State never by colour alone (readability R14): wrong choices get ✕ + text too. */}
      {revealed && !correct && (
        <span className="inline-flex items-center gap-1 rounded-full border-2 border-border-strong px-3 py-1 text-base font-bold text-ink present:text-2xl">
          <X aria-hidden className="size-5" />
          {t('quiz.wrong')}
        </span>
      )}
    </li>
  );
}

function QuizBody({ item, revealed }: { item: QuizItem; revealed: boolean }) {
  const tx = useText();
  const ts = useTypeScale();
  switch (item.type) {
    case 'trueFalse':
      return (
        <ul className="grid grid-cols-2 gap-4">
          <Tile mark="O" correct={item.answer} revealed={revealed}>{t('quiz.true')}</Tile>
          <Tile mark="X" correct={!item.answer} revealed={revealed}>{t('quiz.false')}</Tile>
        </ul>
      );
    case 'multipleChoice':
    case 'imageSelect':
      return (
        <ul className="grid gap-4 md:grid-cols-2">
          {item.choices.map((c, i) => (
            <Tile key={c.id} mark={CIRCLED[i] ?? String(i + 1)} correct={item.answer.includes(c.id)} revealed={revealed}>
              <span className="flex flex-col gap-2">
                {c.media && <Media media={c.media} className="max-h-[22vh] w-auto rounded-ui" />}
                {c.text && tx(c.text)}
              </span>
            </Tile>
          ))}
        </ul>
      );
    case 'ordering': {
      const order = revealed ? item.answer.map((id) => item.items.find((x) => x.id === id)).filter((x) => !!x) : item.items;
      return (
        <div className="flex flex-col gap-2">
          {revealed && <p className={`${ts.meta} font-bold text-success`}>{t('quiz.orderLabel')}</p>}
          <ol className="grid gap-3">
            {order.map((c, i) => (
              <Tile key={c.id} mark={revealed ? `${i + 1}` : (CIRCLED[i] ?? '')} correct revealed={revealed}>
                {c.media && <Media media={c.media} className="max-h-[18vh] w-auto rounded-ui" />}
                {c.text && tx(c.text)}
              </Tile>
            ))}
          </ol>
        </div>
      );
    }
  }
}
