import { Check, Flame, RotateCcw, Scissors, Snowflake, Utensils } from 'lucide-react';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import type { MediaRef } from '@/contracts';
import { CookingWorkspace, parseCookingSrc, type MiniPizzaState } from '@/scene';
import { Badge, Button, Spinner, cn, t } from '@/ui';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { Media } from '../shared/Media';
import { usePrefsStore } from '../shared/prefs-store';
import { useReducedMotion } from '../shared/use-document-prefs';
import { usePlayer } from './player-context';
import { useSessionStore } from './session-store';
import { playCookingSfx } from './cooking-sfx';

const INITIAL_STATE: MiniPizzaState = {
  tomatoSliced: false,
  pepperSliced: false,
  sauceAdded: false,
  tomatoAdded: false,
  pepperAdded: false,
  cheeseAdded: false,
  heatPhase: 'raw',
  heatProgress: 0,
  coolProgress: 0,
};

/**
 * Interactive 3D cooking host for `cooking:<dish>?stage=...` observe steps.
 * Lets teachers and students slice ingredients, layer toppings, and heat/cool in 3D.
 */
export function CookingHost({ model, className }: { model: MediaRef; className?: string }) {
  const quality = usePrefsStore((s) => s.quality);
  const highContrast = usePrefsStore((s) => s.highContrast);
  const soundOn = usePrefsStore((s) => s.sound);
  const reducedMotion = useReducedMotion();
  const { presenting } = usePlayer();
  const locked = useSessionStore((s) => s.locked);
  const spec = useMemo(() => parseCookingSrc(model.src), [model.src]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable' | 'contextLost'>('loading');
  const [state, setState] = useState<MiniPizzaState>(INITIAL_STATE);

  // Smooth heating / cooling progression timer (1.8 s transition, instant under reducedMotion).
  useEffect(() => {
    if (state.heatPhase !== 'baking' && state.heatPhase !== 'cooling') return;
    if (reducedMotion) {
      const id = window.setTimeout(() => {
        setState((s) =>
          s.heatPhase === 'baking'
            ? { ...s, heatPhase: 'baked', heatProgress: 1, coolProgress: 0 }
            : s.heatPhase === 'cooling'
              ? { ...s, heatPhase: 'cooled', heatProgress: 0, coolProgress: 1 }
              : s,
        );
      }, 0);
      return () => window.clearTimeout(id);
    }
    const id = window.setInterval(() => {
      setState((s) => {
        if (s.heatPhase === 'baking') {
          const next = Math.min(1, s.heatProgress + 0.06);
          if (next >= 1) {
            playCookingSfx('bakeDone', soundOn);
            return { ...s, heatPhase: 'baked', heatProgress: 1, coolProgress: 0 };
          }
          return { ...s, heatProgress: next };
        }
        if (s.heatPhase === 'cooling') {
          const nextCool = Math.min(1, s.coolProgress + 0.06);
          const nextHeat = Math.max(0, s.heatProgress - 0.06);
          return nextCool >= 1 ? { ...s, heatPhase: 'cooled', heatProgress: 0, coolProgress: 1 } : { ...s, heatProgress: nextHeat, coolProgress: nextCool };
        }
        return s;
      });
    }, 80);
    return () => window.clearInterval(id);
  }, [state.heatPhase, reducedMotion, soundOn]);

  const onAction = useCallback(
    (action: 'slice-tomato' | 'slice-pepper' | 'add-sauce' | 'add-tomato' | 'add-pepper' | 'add-cheese') => {
      if (locked) return;
      if (action === 'slice-tomato' || action === 'slice-pepper') playCookingSfx('chop', soundOn);
      else if (action === 'add-sauce') playCookingSfx('spread', soundOn);
      else if (action === 'add-tomato' || action === 'add-pepper') playCookingSfx('place', soundOn);
      else if (action === 'add-cheese') playCookingSfx('sprinkle', soundOn);
      setState((s) => {
        switch (action) {
          case 'slice-tomato':
            return { ...s, tomatoSliced: true };
          case 'slice-pepper':
            return { ...s, pepperSliced: true };
          case 'add-sauce':
            return { ...s, sauceAdded: true };
          case 'add-tomato':
            return { ...s, tomatoAdded: true };
          case 'add-pepper':
            return { ...s, pepperAdded: true };
          case 'add-cheese':
            return { ...s, cheeseAdded: true };
        }
      });
    },
    [locked, soundOn],
  );

  const startBake = () => {
    if (locked) return;
    setState((s) => ({ ...s, heatPhase: 'baking', coolProgress: 0 }));
  };
  const startCool = () => {
    if (locked) return;
    playCookingSfx('cool', soundOn);
    setState((s) => ({ ...s, heatPhase: 'cooling' }));
  };
  const reset = () => {
    if (locked) return;
    setState(INITIAL_STATE);
  };

  if (spec.dish === 'unknown' || status === 'unavailable') {
    return (
      <div className={cn('grid place-items-center bg-viewport-bg', className)} data-testid="cooking-fallback">
        <Media media={model} className="max-h-full w-auto rounded-card" />
      </div>
    );
  }

  const stage = spec.stage;
  const tempC = Math.round(22 + state.heatProgress * 158);
  const prepDone = state.tomatoSliced && state.pepperSliced;
  const assembleDone = state.sauceAdded && state.tomatoAdded && state.pepperAdded && state.cheeseAdded;
  const btnSize = presenting ? 'xl' : 'lg';

  const bakeStatusText =
    state.heatPhase === 'raw'
      ? `${tempC}°C · 굽기 전 (고체 치즈)`
      : state.heatPhase === 'baking'
        ? `${tempC}°C · 굽는 중 (치즈가 녹고 있어요)`
        : state.heatPhase === 'baked'
          ? `${tempC}°C · 구움 완료 (치즈가 말랑하게 녹음)`
          : state.heatPhase === 'cooling'
            ? `${tempC}°C · 식히는 중`
            : `${tempC}°C · 식힘 완료 (치즈가 다시 굳었어요)`;

  return (
    <div
      className={cn('relative isolate overflow-hidden bg-viewport-bg', className)}
      role="region"
      aria-label={model.alt?.ko ?? t('workspace.label')}
      data-testid="cooking-host"
      data-cooking-stage={stage}
    >
      <ErrorBoundary resetKey={model.src} fallback={() => <Media media={model} className="m-auto max-h-full w-auto rounded-card" />}>
        <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label={t('workspace.loading')} /></div>}>
          <CookingWorkspace
            stage={stage}
            state={state}
            onAction={onAction}
            quality={quality}
            contrast={highContrast ? 'high' : 'normal'}
            reducedMotion={reducedMotion}
            onReady={() => setStatus('ready')}
            onWebglUnavailable={() => setStatus('unavailable')}
            onContextLost={() => setStatus('contextLost')}
            onContextRestored={() => setStatus('ready')}
            className="absolute inset-0"
          />
        </Suspense>
      </ErrorBoundary>

      {/* Interactive cooking control bar */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-3 z-10 flex flex-wrap items-center justify-center gap-2',
          presenting ? 'top-20' : 'bottom-3',
        )}
        data-testid="cooking-controls"
      >
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-card border-2 border-border-strong bg-surface/95 px-4 py-2.5 shadow-xl backdrop-blur">
          {stage === 'prep' && (
            <>
              <Button
                size={btnSize}
                variant={state.tomatoSliced ? 'secondary' : 'primary'}
                disabled={locked || state.tomatoSliced}
                icon={state.tomatoSliced ? <Check aria-hidden className="size-5" /> : <Scissors aria-hidden className="size-5" />}
                onClick={() => onAction('slice-tomato')}
              >
                {state.tomatoSliced ? '방울토마토 썰기 완료' : '방울토마토 썰기'}
              </Button>
              <Button
                size={btnSize}
                variant={state.pepperSliced ? 'secondary' : 'primary'}
                disabled={locked || state.pepperSliced}
                icon={state.pepperSliced ? <Check aria-hidden className="size-5" /> : <Scissors aria-hidden className="size-5" />}
                onClick={() => onAction('slice-pepper')}
              >
                {state.pepperSliced ? '피망 썰기 완료' : '피망 썰기'}
              </Button>
              {prepDone && <Badge tone="success">재료 손질 완료</Badge>}
            </>
          )}

          {stage === 'assemble' && (
            <>
              <Button
                size={btnSize}
                variant={state.sauceAdded ? 'secondary' : 'primary'}
                disabled={locked || state.sauceAdded}
                icon={state.sauceAdded ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />}
                onClick={() => onAction('add-sauce')}
              >
                1. 소스 바르기
              </Button>
              <Button
                size={btnSize}
                variant={state.tomatoAdded ? 'secondary' : 'primary'}
                disabled={locked || state.tomatoAdded}
                icon={state.tomatoAdded ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />}
                onClick={() => onAction('add-tomato')}
              >
                2. 토마토 올리기
              </Button>
              <Button
                size={btnSize}
                variant={state.pepperAdded ? 'secondary' : 'primary'}
                disabled={locked || state.pepperAdded}
                icon={state.pepperAdded ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />}
                onClick={() => onAction('add-pepper')}
              >
                3. 피망 올리기
              </Button>
              <Button
                size={btnSize}
                variant={state.cheeseAdded ? 'secondary' : 'primary'}
                disabled={locked || state.cheeseAdded}
                icon={state.cheeseAdded ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />}
                onClick={() => onAction('add-cheese')}
              >
                4. 치즈 올리기
              </Button>
              {assembleDone && <Badge tone="success">토핑 완성</Badge>}
            </>
          )}

          {stage === 'bake' && (
            <>
              <Button
                size={btnSize}
                variant={state.heatPhase === 'raw' || state.heatPhase === 'cooled' ? 'primary' : 'secondary'}
                disabled={locked || state.heatPhase === 'baking' || state.heatPhase === 'baked'}
                icon={<Flame aria-hidden className="size-5" />}
                onClick={startBake}
              >
                오븐에 굽기
              </Button>
              <Button
                size={btnSize}
                variant={state.heatPhase === 'baked' ? 'primary' : 'secondary'}
                disabled={locked || state.heatPhase !== 'baked'}
                icon={<Snowflake aria-hidden className="size-5" />}
                onClick={startCool}
              >
                식히기
              </Button>
              <Badge tone={state.heatPhase === 'baked' || state.heatPhase === 'baking' ? 'warning' : 'accent'}>
                {bakeStatusText}
              </Badge>
            </>
          )}

          <Button size={btnSize} variant="ghost" disabled={locked} icon={<RotateCcw aria-hidden className="size-5" />} onClick={reset}>
            처음부터
          </Button>
        </div>
      </div>

      {status === 'contextLost' && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-surface/80" data-testid="cooking-context-lost">
          <Spinner label={t('workspace.contextLost')} />
        </div>
      )}
    </div>
  );
}
