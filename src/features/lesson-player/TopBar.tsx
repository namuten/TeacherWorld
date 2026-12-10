import { ChevronLeft, HelpCircle, Maximize, Minimize, Settings } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { GradeBand } from '@/contracts';
import { IconButton, SegmentedControl, buttonClasses, cn, t } from '@/ui';
import { TimerBadge } from '../presentation/overlays';
import { KIND_COLOR, KIND_LABEL, phaseGroups } from '../shared/kind';
import { lessonPath } from '../shared/lesson-urls';
import type { PlayerControls } from './use-player-controls';
import { usePlayer, useText } from './player-context';

/**
 * Step progress grouped by phase. Below xl (tablet) non-active phases collapse to a single dot so
 * 13+ steps fit at 1180px; the active step is always scrolled into view, with edge fades on overflow.
 */
export function PhaseStepper({ onGo, disabled }: { onGo: (i: number) => void; disabled?: boolean }) {
  const { steps, stepIndex } = usePlayer();
  const tx = useText();
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = activeRef.current;
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [stepIndex]);
  const stepLabel = (i: number) => {
    const step = steps[i];
    return `${t('player.stepOf', { n: i + 1, total: steps.length })} · ${step ? tx(step.title) : ''}`;
  };
  return (
    <nav
      aria-label={t('overview.steps')}
      data-testid="phase-stepper"
      className="flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_0.75rem,black_calc(100%-0.75rem),transparent)] px-3"
    >
      {phaseGroups(steps).map((g, gi) => {
        const active = g.indices.includes(stepIndex);
        const first = g.indices[0] ?? 0;
        const color = KIND_COLOR[g.kind];
        return (
          <div key={gi} className={cn('flex shrink-0 items-center rounded-full px-1.5 py-0.5', active && 'bg-surface-sunken')}>
            {active && (
              <span className="px-1 text-base font-bold whitespace-nowrap" style={{ color }}>
                {t(KIND_LABEL[g.kind])}
              </span>
            )}
            {!active && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onGo(first)}
                aria-label={`${t(KIND_LABEL[g.kind])} · ${stepLabel(first)}`}
                title={t(KIND_LABEL[g.kind])}
                className="grid h-10 w-6 place-items-center rounded-full xl:hidden"
              >
                <span className={cn('block size-3 rounded-full', first > stepIndex && 'opacity-35')} style={{ background: color }} />
              </button>
            )}
            {g.indices.map((i) => (
              <button
                key={i}
                ref={i === stepIndex ? activeRef : undefined}
                type="button"
                disabled={disabled}
                onClick={() => onGo(i)}
                aria-current={i === stepIndex ? 'step' : undefined}
                aria-label={stepLabel(i)}
                title={steps[i] ? tx(steps[i].title) : undefined}
                className={cn('h-10 w-6 place-items-center rounded-full 2xl:w-7', active ? 'grid' : 'hidden xl:grid')}
              >
                <span
                  className={cn('block rounded-full transition-all', i === stepIndex ? 'size-4' : 'size-3', i > stepIndex && 'opacity-35')}
                  style={{ background: color }}
                />
              </button>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

export function TopBar({ controls, isFullscreen, locked }: { controls: PlayerControls; isFullscreen: boolean; locked: boolean }) {
  const { lesson, labId, slug, band, steps, stepIndex } = usePlayer();
  const tx = useText();
  const [params, setParams] = useSearchParams();
  const setBand = (b: GradeBand) => {
    const next = new URLSearchParams(params);
    next.set('band', b);
    setParams(next, { replace: true });
  };
  return (
    <header className="flex min-h-16 items-center gap-2 border-b border-border bg-surface px-3 2xl:gap-3 2xl:px-5" data-locked={locked}>
      {!locked && (
        <Link to={lessonPath(labId, slug, band)} className={buttonClasses('ghost', 'md', 'w-12 shrink-0 px-0')} aria-label={t('player.backToOverview')} title={t('player.backToOverview')}>
          <ChevronLeft aria-hidden className="size-6" />
        </Link>
      )}
      <div className={cn('min-w-0 shrink-0 basis-auto', locked && 'pl-2', 'max-w-[13rem] xl:max-w-[18rem] 2xl:max-w-[26rem]')}>
        <h1 className="truncate text-xl font-bold 2xl:text-2xl">{tx(lesson.title)}</h1>
        <p className="tabular text-sm font-semibold text-ink-muted">{t('player.stepOf', { n: stepIndex + 1, total: steps.length })}</p>
      </div>
      <div className="flex min-w-0 flex-1 justify-center">
        <PhaseStepper onGo={controls.goTo} disabled={locked} />
      </div>
      {!locked && lesson.gradeBands.length > 1 && (
        <SegmentedControl
          label={t('band.label')}
          value={band}
          onChange={setBand}
          options={lesson.gradeBands.map((b) => ({ value: b, label: t(`band.${b}`) }))}
          className="shrink-0 flex-nowrap"
        />
      )}
      <TimerBadge onClick={locked ? undefined : controls.toggleTimer} />
      {!locked && (
        <>
          <IconButton label={t('player.help')} shortcut="?" variant="ghost" icon={<HelpCircle aria-hidden className="size-6" />} onClick={controls.toggleHelp} />
          <IconButton
            label={isFullscreen ? t('player.exitPresent') : t('player.present')}
            shortcut="F"
            variant="ghost"
            icon={isFullscreen ? <Minimize aria-hidden className="size-6" /> : <Maximize aria-hidden className="size-6" />}
            onClick={controls.togglePresent}
          />
          <Link to="/settings" className={buttonClasses('ghost', 'md', 'w-12 shrink-0 px-0')} aria-label={t('nav.settings')} title={t('nav.settings')}>
            <Settings aria-hidden className="size-6" />
          </Link>
        </>
      )}
    </header>
  );
}
