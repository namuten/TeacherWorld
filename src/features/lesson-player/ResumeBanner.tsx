import { History, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, IconButton, t } from '@/ui';
import { usePrefsStore, type LessonPosition } from '../shared/prefs-store';
import { prepareResume, resumePath } from '../shared/resume';
import { usePlayer } from './player-context';

/**
 * Opening a lesson at its first step while a later position is saved: offer "이어서 하기" — never
 * jump there silently (Stage 4). The saved position is read once on mount, before this visit
 * overwrites it.
 */
export function ResumeBanner() {
  const { lesson, stepIndex } = usePlayer();
  const navigate = useNavigate();
  const [saved] = useState<LessonPosition | undefined>(() => usePrefsStore.getState().positions[lesson.id]);
  const [dismissed, setDismissed] = useState(false);
  const [startIndex] = useState(stepIndex);
  if (dismissed || !saved || startIndex !== 0 || stepIndex !== 0 || saved.stepNumber <= 1) return null;
  return (
    <div role="region" aria-label={t('resume.action')} className="fixed top-20 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-card border-2 border-accent bg-surface px-5 py-3 shadow-2xl" data-testid="resume-banner">
      <History aria-hidden className="size-7 text-accent" />
      <span className="text-xl font-semibold present:text-[1.75rem]">{t('resume.prompt', { step: saved.stepNumber })}</span>
      <Button
        variant="primary"
        size="lg"
        onClick={() => {
          prepareResume(lesson.id, saved);
          setDismissed(true);
          void navigate(resumePath(saved));
        }}
      >
        {t('resume.action')}
      </Button>
      <IconButton label={t('resume.dismiss')} variant="ghost" icon={<X aria-hidden className="size-6" />} onClick={() => setDismissed(true)} />
    </div>
  );
}
