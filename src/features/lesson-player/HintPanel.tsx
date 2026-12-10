import { Lightbulb } from 'lucide-react';
import { Button, RichText, t } from '@/ui';
import { Media } from '../shared/Media';
import { forBand, usePlayer, useText } from './player-context';

/** Progressive hints (level order); `revealed` comes from the session store. */
export function HintList({ revealed, onReveal }: { revealed: number; onReveal?: () => void }) {
  const { step, band, presenting } = usePlayer();
  const tx = useText();
  const hints = [...forBand(step.hints, band)].sort((a, b) => a.level - b.level);
  if (hints.length === 0) return <p className="text-lg text-ink-muted present:text-[1.75rem]">{t('player.noHints')}</p>;
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3" data-testid="hint-list">
        {hints.slice(0, revealed).map((h, i) => (
          <li key={h.id} className="flex gap-3 rounded-ui bg-warning-soft p-4 text-lg present:text-[1.75rem] present:leading-snug">
            <Lightbulb aria-hidden className="mt-0.5 size-6 shrink-0 text-warning" />
            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold text-warning present:text-[1.75rem]">{t('player.hintCount', { n: i + 1, total: hints.length })}</span>
              <span>
                <RichText text={tx(h.text)} />
              </span>
              {h.media?.map((m) => <Media key={m.id} media={m} className="max-h-48 w-auto rounded-ui" />)}
            </div>
          </li>
        ))}
      </ol>
      {onReveal && revealed < hints.length && (
        <Button variant="secondary" size={presenting ? 'xl' : 'lg'} className="present:text-[1.75rem]" shortcut="H" onClick={onReveal} icon={<Lightbulb aria-hidden className="size-6" />}>
          {t('player.hintCount', { n: revealed + 1, total: hints.length })}
        </Button>
      )}
    </div>
  );
}

/** Teacher-only notes for the current step (hidden in presentation mode). */
export function TeacherNotesList() {
  const { step, band } = usePlayer();
  const notes = forBand(step.teacherNotes, band);
  if (notes.length === 0) return <p className="text-lg text-ink-muted">—</p>;
  return (
    <ul className="flex flex-col gap-2 text-lg">
      {notes.map((n, i) => (
        <li key={i} className="rounded-ui bg-surface-muted p-3">
          {n.text.ko}
        </li>
      ))}
    </ul>
  );
}
