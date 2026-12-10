import { CheckCircle2, Target } from 'lucide-react';
import { cn, t } from '@/ui';
import type { GoalProgress as Progress } from './use-engine';

/** Assembly goal progress (engine.validate) — bar in the panel, chip in presentation. */
export function GoalProgress({ progress, variant = 'bar' }: { progress: Progress | null; variant?: 'bar' | 'chip' }) {
  if (!progress) return null;
  const { done, total, satisfied } = progress;
  const label = satisfied ? t('player.goalDone') : t('player.goal', { done, total });
  const Icon = satisfied ? CheckCircle2 : Target;
  if (variant === 'chip') {
    return (
      <span
        className={cn('tabular inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-2xl font-bold shadow', satisfied ? 'bg-success text-white' : 'bg-surface text-ink')}
        data-testid="goal-progress"
      >
        <Icon aria-hidden className="size-7" />
        {label}
      </span>
    );
  }
  return (
    <div className="flex flex-col gap-2" data-testid="goal-progress">
      <div className="flex items-center justify-between gap-2 text-lg font-bold">
        <span className={cn('inline-flex items-center gap-2', satisfied ? 'text-success' : 'text-ink')}>
          <Icon aria-hidden className="size-6" />
          {satisfied ? t('player.goalDone') : t('player.goalLabel')}
        </span>
        <span className="tabular text-ink-muted">
          {done}/{total}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={t('player.goalLabel')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-3 overflow-hidden rounded-full bg-surface-sunken"
      >
        <div className={cn('h-full rounded-full transition-[width] duration-(--duration-base)', satisfied ? 'bg-success' : 'bg-accent')} style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}
