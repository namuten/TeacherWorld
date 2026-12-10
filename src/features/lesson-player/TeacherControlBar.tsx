import { ChevronLeft, ChevronRight, Eye, Lightbulb, Lock, Redo2, RotateCcw, Timer, Undo2 } from 'lucide-react';
import { Button, cn, t } from '@/ui';
import type { PlayerControls } from './use-player-controls';
import { usePlayer } from './player-context';
import { CameraMenu } from './CameraMenu';

/** Bottom teacher bar (ui-design-guide §3.4). Same actions as the keyboard dispatcher. */
export function TeacherControlBar({ controls, floating }: { controls: PlayerControls; floating?: boolean }) {
  const { stepIndex } = usePlayer();
  const size = floating ? 'xl' : 'lg';
  const iconCls = floating ? 'size-8' : 'size-6';
  return (
    <div
      role="toolbar"
      aria-label={t('player.controls')}
      className={cn(
        'flex items-center',
        floating ? 'gap-3' : 'gap-2',
        floating ? 'max-w-full rounded-[2.5rem] border border-border-strong bg-surface/95 p-2 shadow-2xl backdrop-blur' : 'min-h-18 border-t border-border bg-surface px-3 2xl:px-5',
      )}
      data-testid="teacher-controls"
    >
      <Button size={size} variant="secondary" onClick={controls.prev} disabled={stepIndex === 0} shortcut="←" icon={<ChevronLeft aria-hidden className={iconCls} />}>
        <span className={floating ? 'sr-only' : 'max-lg:sr-only'}>{t('player.prev')}</span>
      </Button>
      <div className={cn('flex min-w-0 flex-1 items-center justify-center', floating ? 'flex-wrap gap-3' : 'gap-2')}>
        <Button size={size} variant="ghost" onClick={controls.hint} disabled={controls.hintTotal === 0} shortcut="H" icon={<Lightbulb aria-hidden className={iconCls} />}>
          <span className={cn(floating && 'sr-only')}>
            {controls.hintTotal > 0 ? t('player.hintCount', { n: controls.hintsRevealed, total: controls.hintTotal }) : t('player.hint')}
          </span>
        </Button>
        {controls.canSolution && (
          <Button size={size} variant="ghost" onClick={controls.solution} shortcut="S" icon={<Eye aria-hidden className={iconCls} />}>
            <span className={cn(floating && 'sr-only', 'max-xl:sr-only')}>{controls.hasHotspots ? t('hotspot.showAll') : t('player.solution')}</span>
          </Button>
        )}
        {controls.canEdit && (
          <>
            <Button size={size} variant="ghost" onClick={controls.undo} disabled={!controls.canUndo} shortcut="Ctrl+Z" aria-label={t('player.undo')} icon={<Undo2 aria-hidden className={iconCls} />}>
              <span className={cn(floating && 'sr-only', 'max-2xl:sr-only')}>{t('player.undo')}</span>
            </Button>
            <Button size={size} variant="ghost" onClick={controls.redo} disabled={!controls.canRedo} shortcut="Ctrl+Shift+Z" aria-label={t('player.redo')} icon={<Redo2 aria-hidden className={iconCls} />}>
              <span className={cn(floating && 'sr-only', 'max-2xl:sr-only')}>{t('player.redo')}</span>
            </Button>
          </>
        )}
        {controls.canCamera && <CameraMenu floating={floating} />}
        {controls.canReset && (
          <Button size={size} variant="ghost" onClick={controls.requestReset} shortcut="R" icon={<RotateCcw aria-hidden className={iconCls} />}>
            <span className={cn(floating && 'sr-only', 'max-xl:sr-only')}>{t('player.reset')}</span>
          </Button>
        )}
        <Button size={size} variant="ghost" onClick={controls.toggleTimer} shortcut="T" icon={<Timer aria-hidden className={iconCls} />}>
          <span className={cn(floating && 'sr-only', 'max-xl:sr-only')}>{t('player.timer')}</span>
        </Button>
        <Button size={size} variant="ghost" onClick={controls.toggleLock} shortcut="L" icon={<Lock aria-hidden className={iconCls} />}>
          <span className={cn(floating && 'sr-only', 'max-xl:sr-only')}>{t('player.lock')}</span>
        </Button>
      </div>
      <Button size={size} variant="primary" onClick={controls.next} shortcut="→">
        <span className={floating ? 'sr-only' : undefined}>{t('player.next')}</span>
        <ChevronRight aria-hidden className={iconCls} />
      </Button>
    </div>
  );
}
