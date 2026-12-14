import { X } from 'lucide-react';
import { resolveText, type GradeBand, type Lesson } from '@/contracts';
import { Button, Dialog, t } from '@/ui';
import { WebtoonStrip } from './WebtoonStrip';

export interface WebtoonDialogProps {
  lesson: Lesson;
  open: boolean;
  onClose: () => void;
  band?: GradeBand;
}

/**
 * The lesson's review webtoon as a full-screen layer over the current screen (overview, lesson list).
 * Esc or 닫기 returns to where you were; the native dialog gives focus back to the trigger.
 * Renders nothing for a lesson without a webtoon.
 */
export function WebtoonDialog({ lesson, open, onClose, band }: WebtoonDialogProps) {
  const webtoon = lesson.webtoon;
  if (!webtoon) return null;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={resolveText(webtoon.title, band ?? lesson.gradeBands[0] ?? 'g3-4')}
      className="h-dvh! max-h-dvh! w-screen! max-w-none! rounded-none! bg-surface-muted!"
      actions={
        <Button variant="primary" size="lg" data-autofocus icon={<X aria-hidden className="size-6" />} onClick={onClose}>
          {t('webtoon.close')}
        </Button>
      }
    >
      <p className="mb-3 text-base text-ink-muted">{t('webtoon.zoomHint')}</p>
      <WebtoonStrip webtoon={webtoon} className="pb-4" />
    </Dialog>
  );
}
