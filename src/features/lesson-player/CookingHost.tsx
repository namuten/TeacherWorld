import { Check, Droplets, Flame, RotateCcw, Scissors, Snowflake, Sparkles, Timer, Utensils } from 'lucide-react';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import type { MediaRef } from '@/contracts';
import { CookingWorkspace, parseCookingSrc, type EggSoupAction, type EggSoupState, type KoreanDishState, type MiniPizzaState } from '@/scene';
import { Badge, Button, Spinner, cn, t } from '@/ui';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { Media } from '../shared/Media';
import { usePrefsStore } from '../shared/prefs-store';
import { useReducedMotion } from '../shared/use-document-prefs';
import { playCookingSfx } from './cooking-sfx';
import { usePlayer } from './player-context';
import { useSessionStore } from './session-store';

const INITIAL_PIZZA: MiniPizzaState = {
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

const INITIAL_SOUP: EggSoupState = {
  scallionSliced: false,
  eggWhisked: false,
  sauteed: false,
  waterAdded: false,
  seasoned: false,
  boilProgress: 0,
  pourPhase: 'idle',
  waitSeconds: 0,
  saltAdded: false,
};

const INITIAL_KOREAN: KoreanDishState = { step: 0, heatOn: false, progress: 0 };

interface DishStepSpec {
  readonly label: string;
  readonly sfx: 'chop' | 'spread' | 'place' | 'sprinkle' | 'bakeDone' | 'cool';
}

const KOREAN_STEPS: Readonly<Record<string, { readonly steps: readonly DishStepSpec[]; readonly doneText: string }>> = {
  'carrot-egg:prep': {
    steps: [
      { label: '1. 당근 가늘게 채 썰기', sfx: 'chop' },
      { label: '2. 달걀 3개·소금 1/6t 곱게 풀기', sfx: 'spread' },
    ],
    doneText: '당근 채 썰기와 달걀 풀기 완료',
  },
  'carrot-egg:cook': {
    steps: [
      { label: '1. 식용유 1T에 당근 2분 볶기', sfx: 'spread' },
      { label: '2. 소금 1/6t 간해 한쪽으로 모으기', sfx: 'place' },
      { label: '3. 달걀물 붓고 저어 몽글하게 익히기', sfx: 'place' },
      { label: '4. 불 끄고 참기름 1t·통깨 뿌리기', sfx: 'bakeDone' },
    ],
    doneText: '부드러운 당근 달걀볶음 완성',
  },
  'enoki-jeon:prep': {
    steps: [
      { label: '1. 팽이버섯 밑동 자르고 3cm 썰기', sfx: 'chop' },
      { label: '2. 당근·쪽파 잘게 다지기', sfx: 'chop' },
      { label: '3. 달걀·부침가루 3T·소금 반죽 버무리기', sfx: 'spread' },
    ],
    doneText: '팽이버섯전 반죽 준비 완료',
  },
  'enoki-jeon:cook': {
    steps: [
      { label: '1. 식용유 2T 팬에 한 숟갈씩 얇게 펴기', sfx: 'place' },
      { label: '2. 중불 앞면 2분 노릇하게 굽기', sfx: 'spread' },
      { label: '3. 3D 뒤집기로 뒷면 2분 굽기', sfx: 'place' },
      { label: '4. 초간장(간장 1T·식초 1T) 곁들이기', sfx: 'bakeDone' },
    ],
    doneText: '노릇노릇 팽이버섯전 완성',
  },
  'squid-strips:prep': {
    steps: [
      { label: '1. 진미채 가위로 먹기 좋게 자르기', sfx: 'chop' },
      { label: '2. 미지근한 물 살짝 헹궈 물기 꼭 짜기', sfx: 'cool' },
    ],
    doneText: '부드러운 진미채 손질 완료',
  },
  'squid-strips:mix': {
    steps: [
      { label: '1. 마요네즈 1T 먼저 조물조물 버무리기', sfx: 'spread' },
      { label: '2. 불 없이 섞은 양념장 넣고 버무리기', sfx: 'place' },
      { label: '3. 참기름 1/2T·통깨 뿌려 마무리', sfx: 'bakeDone' },
    ],
    doneText: '촉촉한 진미채 무침 완성',
  },
  'spinach-namul:blanch': {
    steps: [
      { label: '1. 뿌리 다듬어 흐르는 물에 씻기', sfx: 'cool' },
      { label: '2. 소금 1t 끓는 물에 30초 데치기', sfx: 'spread' },
      { label: '3. 찬물(얼음물)에 헹궈 식히기', sfx: 'cool' },
    ],
    doneText: '초록빛 유지! 30초 데치기와 냉각 완료',
  },
  'spinach-namul:mix': {
    steps: [
      { label: '1. 물기 꼭 짜고 먹기 좋게 썰기', sfx: 'chop' },
      { label: '2. 국간장·다진마늘·참기름 무치기', sfx: 'spread' },
      { label: '3. 통깨 1t 뿌려 담기', sfx: 'bakeDone' },
    ],
    doneText: '향긋한 시금치나물 완성',
  },
  'quail-eggs:prep': {
    steps: [
      { label: '1. 소금 1t 끓는 물에 메추리알 8분 삶기', sfx: 'spread' },
      { label: '2. 찬물에 식혀 껍질 벗기기', sfx: 'cool' },
      { label: '3. 꽈리고추 꼭지 떼고 썰기', sfx: 'chop' },
    ],
    doneText: '메추리알 껍질 벗기기와 꽈리고추 손질 완료',
  },
  'quail-eggs:braise': {
    steps: [
      { label: '1. 물 150mL·간장 3T·맛술 1T 끓이기', sfx: 'spread' },
      { label: '2. 메추리알 넣고 중불 8분 졸이기', sfx: 'place' },
      { label: '3. 꽈리고추·올리고당 1T 넣고 2분 + 통깨', sfx: 'bakeDone' },
    ],
    doneText: '윤기 좌르르 메추리알 조림 완성',
  },
  'dakbokkeumtang:prep': {
    steps: [
      { label: '1. 닭 끓는 물 3분 데쳐 찬물 헹구기', sfx: 'cool' },
      { label: '2. 감자·당근·양파 큼직하게, 파·고추 썰기', sfx: 'chop' },
      { label: '3. 양념장 재료 모두 섞기', sfx: 'spread' },
    ],
    doneText: '닭볶음탕 재료와 양념장 준비 완료',
  },
  'dakbokkeumtang:braise': {
    steps: [
      { label: '1. 닭·감자·당근·양념장·물 500mL 15분 끓이기', sfx: 'place' },
      { label: '2. 양파 넣고 10분 더 졸이기', sfx: 'spread' },
      { label: '3. 대파·청양고추 넣고 3분 더 끓여 완성', sfx: 'bakeDone' },
    ],
    doneText: '얼큰하고 깊은 닭볶음탕 완성',
  },
};

/**
 * Interactive 3D cooking host for `cooking:<dish>?stage=...` observe steps.
 * Supports `mini-pizza` (slice, layer, bake/cool) and `egg-soup` (slice/whisk, sauté/boil, pour/20s wait).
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
  const [pizza, setPizza] = useState<MiniPizzaState>(INITIAL_PIZZA);
  const [soup, setSoup] = useState<EggSoupState>(INITIAL_SOUP);
  const [korean, setKorean] = useState<KoreanDishState>(INITIAL_KOREAN);

  // Mini-pizza bake & cool progression.
  useEffect(() => {
    if (spec.dish !== 'mini-pizza') return;
    if (pizza.heatPhase !== 'baking' && pizza.heatPhase !== 'cooling') return;
    if (reducedMotion) {
      const id = window.setTimeout(() => {
        setPizza((s) =>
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
      setPizza((s) => {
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
  }, [spec.dish, pizza.heatPhase, reducedMotion, soundOn]);

  // Egg-soup boiling progression (water added -> 100°C).
  useEffect(() => {
    if (spec.dish !== 'egg-soup' || !soup.waterAdded || soup.boilProgress >= 1) return;
    if (reducedMotion) {
      const id = window.setTimeout(() => setSoup((s) => ({ ...s, boilProgress: 1 })), 0);
      return () => window.clearTimeout(id);
    }
    const id = window.setInterval(() => {
      setSoup((s) => {
        const next = Math.min(1, s.boilProgress + 0.08);
        return { ...s, boilProgress: next };
      });
    }, 90);
    return () => window.clearInterval(id);
  }, [spec.dish, soup.waterAdded, soup.boilProgress, reducedMotion]);

  // Egg-soup pouring (1.4 s stream) -> 20s coagulation countdown (~2.2 s simulated).
  useEffect(() => {
    if (spec.dish !== 'egg-soup') return;
    if (soup.pourPhase === 'pouring') {
      const id = window.setTimeout(() => {
        setSoup((s) => (s.pourPhase === 'pouring' ? { ...s, pourPhase: 'waiting', waitSeconds: 0 } : s));
      }, reducedMotion ? 0 : 1400);
      return () => window.clearTimeout(id);
    }
    if (soup.pourPhase === 'waiting' && soup.waitSeconds < 20) {
      if (reducedMotion) {
        const id = window.setTimeout(() => setSoup((s) => ({ ...s, waitSeconds: 20 })), 0);
        return () => window.clearTimeout(id);
      }
      const id = window.setInterval(() => {
        setSoup((s) => {
          if (s.pourPhase !== 'waiting') return s;
          const next = Math.min(20, s.waitSeconds + 1);
          if (next === 20) playCookingSfx('bakeDone', soundOn);
          return { ...s, waitSeconds: next };
        });
      }, 110);
      return () => window.clearInterval(id);
    }
    return undefined;
  }, [spec.dish, soup.pourPhase, soup.waitSeconds, reducedMotion, soundOn]);

  const onPizzaAction = useCallback(
    (action: 'slice-tomato' | 'slice-pepper' | 'add-sauce' | 'add-tomato' | 'add-pepper' | 'add-cheese') => {
      if (locked) return;
      if (action === 'slice-tomato' || action === 'slice-pepper') playCookingSfx('chop', soundOn);
      else if (action === 'add-sauce') playCookingSfx('spread', soundOn);
      else if (action === 'add-tomato' || action === 'add-pepper') playCookingSfx('place', soundOn);
      else if (action === 'add-cheese') playCookingSfx('sprinkle', soundOn);
      setPizza((s) => {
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

  const onSoupAction = useCallback(
    (action: EggSoupAction) => {
      if (locked) return;
      if (action === 'slice-scallion') playCookingSfx('chop', soundOn);
      else if (action === 'whisk-egg' || action === 'saute-scallion') playCookingSfx('spread', soundOn);
      else if (action === 'add-water' || action === 'season-broth' || action === 'pour-egg') playCookingSfx('place', soundOn);
      else if (action === 'stir-now' || action === 'stir-after-wait') playCookingSfx('cool', soundOn);
      else if (action === 'add-salt') playCookingSfx('sprinkle', soundOn);

      setSoup((s) => {
        switch (action) {
          case 'slice-scallion':
            return { ...s, scallionSliced: true };
          case 'whisk-egg':
            return { ...s, eggWhisked: true };
          case 'saute-scallion':
            return { ...s, sauteed: true };
          case 'add-water':
            return { ...s, sauteed: true, waterAdded: true };
          case 'season-broth':
            return { ...s, sauteed: true, waterAdded: true, boilProgress: 1, seasoned: true };
          case 'pour-egg':
            return { ...s, pourPhase: 'pouring', waitSeconds: 0, saltAdded: false };
          case 'stir-now':
            return { ...s, pourPhase: 'cloudy' };
          case 'stir-after-wait':
            return { ...s, pourPhase: 'fluffy', waitSeconds: 20 };
          case 'add-salt':
            return { ...s, saltAdded: true };
        }
      });
    },
    [locked, soundOn],
  );

  const reset = () => {
    if (locked) return;
    if (spec.dish === 'mini-pizza') setPizza(INITIAL_PIZZA);
    else if (spec.dish === 'egg-soup') setSoup(INITIAL_SOUP);
    else setKorean(INITIAL_KOREAN);
  };

  if (spec.dish === 'unknown' || status === 'unavailable') {
    return (
      <div className={cn('grid place-items-center bg-viewport-bg', className)} data-testid="cooking-fallback">
        <Media media={model} className="max-h-full w-auto rounded-card" />
      </div>
    );
  }

  const btnSize = presenting ? 'xl' : 'lg';

  return (
    <div
      className={cn('relative isolate overflow-hidden bg-viewport-bg', className)}
      role="region"
      aria-label={model.alt?.ko ?? t('workspace.label')}
      data-testid="cooking-host"
      data-cooking-dish={spec.dish}
      data-cooking-stage={spec.stage}
    >
      <ErrorBoundary resetKey={model.src} fallback={() => <Media media={model} className="m-auto max-h-full w-auto rounded-card" />}>
        <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label={t('workspace.loading')} /></div>}>
          {spec.dish === 'mini-pizza' ? (
            <CookingWorkspace
              dish="mini-pizza"
              stage={spec.stage}
              state={pizza}
              onAction={onPizzaAction}
              quality={quality}
              contrast={highContrast ? 'high' : 'normal'}
              reducedMotion={reducedMotion}
              onReady={() => setStatus('ready')}
              onWebglUnavailable={() => setStatus('unavailable')}
              onContextLost={() => setStatus('contextLost')}
              onContextRestored={() => setStatus('ready')}
              className="absolute inset-0"
            />
          ) : spec.dish === 'egg-soup' ? (
            <CookingWorkspace
              dish="egg-soup"
              stage={spec.stage}
              state={soup}
              onAction={onSoupAction}
              quality={quality}
              contrast={highContrast ? 'high' : 'normal'}
              reducedMotion={reducedMotion}
              onReady={() => setStatus('ready')}
              onWebglUnavailable={() => setStatus('unavailable')}
              onContextLost={() => setStatus('contextLost')}
              onContextRestored={() => setStatus('ready')}
              className="absolute inset-0"
            />
          ) : (
            <CookingWorkspace
              dish={spec.dish}
              stage={spec.stage}
              state={korean}
              quality={quality}
              contrast={highContrast ? 'high' : 'normal'}
              reducedMotion={reducedMotion}
              onReady={() => setStatus('ready')}
              onWebglUnavailable={() => setStatus('unavailable')}
              onContextLost={() => setStatus('contextLost')}
              onContextRestored={() => setStatus('ready')}
              className="absolute inset-0"
            />
          )}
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
          {spec.dish === 'mini-pizza' && spec.stage === 'prep' && (
            <>
              <Button size={btnSize} variant={pizza.tomatoSliced ? 'secondary' : 'primary'} disabled={locked || pizza.tomatoSliced} icon={pizza.tomatoSliced ? <Check aria-hidden className="size-5" /> : <Scissors aria-hidden className="size-5" />} onClick={() => onPizzaAction('slice-tomato')}>
                {pizza.tomatoSliced ? '방울토마토 썰기 완료' : '방울토마토 썰기'}
              </Button>
              <Button size={btnSize} variant={pizza.pepperSliced ? 'secondary' : 'primary'} disabled={locked || pizza.pepperSliced} icon={pizza.pepperSliced ? <Check aria-hidden className="size-5" /> : <Scissors aria-hidden className="size-5" />} onClick={() => onPizzaAction('slice-pepper')}>
                {pizza.pepperSliced ? '피망 썰기 완료' : '피망 썰기'}
              </Button>
              {pizza.tomatoSliced && pizza.pepperSliced && <Badge tone="success">재료 손질 완료</Badge>}
            </>
          )}

          {spec.dish === 'mini-pizza' && spec.stage === 'assemble' && (
            <>
              <Button size={btnSize} variant={pizza.sauceAdded ? 'secondary' : 'primary'} disabled={locked || pizza.sauceAdded} icon={pizza.sauceAdded ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />} onClick={() => onPizzaAction('add-sauce')}>
                1. 소스 바르기
              </Button>
              <Button size={btnSize} variant={pizza.tomatoAdded ? 'secondary' : 'primary'} disabled={locked || pizza.tomatoAdded} icon={pizza.tomatoAdded ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />} onClick={() => onPizzaAction('add-tomato')}>
                2. 토마토 올리기
              </Button>
              <Button size={btnSize} variant={pizza.pepperAdded ? 'secondary' : 'primary'} disabled={locked || pizza.pepperAdded} icon={pizza.pepperAdded ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />} onClick={() => onPizzaAction('add-pepper')}>
                3. 피망 올리기
              </Button>
              <Button size={btnSize} variant={pizza.cheeseAdded ? 'secondary' : 'primary'} disabled={locked || pizza.cheeseAdded} icon={pizza.cheeseAdded ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />} onClick={() => onPizzaAction('add-cheese')}>
                4. 치즈 올리기
              </Button>
              {pizza.sauceAdded && pizza.tomatoAdded && pizza.pepperAdded && pizza.cheeseAdded && <Badge tone="success">토핑 완성</Badge>}
            </>
          )}

          {spec.dish === 'mini-pizza' && spec.stage === 'bake' && (() => {
            const tempC = Math.round(22 + pizza.heatProgress * 158);
            const txt =
              pizza.heatPhase === 'raw'
                ? `${tempC}°C · 굽기 전 (고체 치즈)`
                : pizza.heatPhase === 'baking'
                  ? `${tempC}°C · 굽는 중 (치즈가 녹고 있어요)`
                  : pizza.heatPhase === 'baked'
                    ? `${tempC}°C · 구움 완료 (치즈가 말랑하게 녹음)`
                    : pizza.heatPhase === 'cooling'
                      ? `${tempC}°C · 식히는 중`
                      : `${tempC}°C · 식힘 완료 (치즈가 다시 굳었어요)`;
            return (
              <>
                <Button size={btnSize} variant={pizza.heatPhase === 'raw' || pizza.heatPhase === 'cooled' ? 'primary' : 'secondary'} disabled={locked || pizza.heatPhase === 'baking' || pizza.heatPhase === 'baked'} icon={<Flame aria-hidden className="size-5" />} onClick={() => !locked && setPizza((s) => ({ ...s, heatPhase: 'baking', coolProgress: 0 }))}>
                  오븐에 굽기
                </Button>
                <Button size={btnSize} variant={pizza.heatPhase === 'baked' ? 'primary' : 'secondary'} disabled={locked || pizza.heatPhase !== 'baked'} icon={<Snowflake aria-hidden className="size-5" />} onClick={() => { if (!locked) { playCookingSfx('cool', soundOn); setPizza((s) => ({ ...s, heatPhase: 'cooling' })); } }}>
                  식히기
                </Button>
                <Badge tone={pizza.heatPhase === 'baked' || pizza.heatPhase === 'baking' ? 'warning' : 'accent'}>{txt}</Badge>
              </>
            );
          })()}

          {spec.dish === 'egg-soup' && spec.stage === 'prep' && (
            <>
              <Button size={btnSize} variant={soup.scallionSliced ? 'secondary' : 'primary'} disabled={locked || soup.scallionSliced} icon={soup.scallionSliced ? <Check aria-hidden className="size-5" /> : <Scissors aria-hidden className="size-5" />} onClick={() => onSoupAction('slice-scallion')}>
                {soup.scallionSliced ? '대파 송송 썰기 완료' : '대파 송송 썰기'}
              </Button>
              <Button size={btnSize} variant={soup.eggWhisked ? 'secondary' : 'primary'} disabled={locked || soup.eggWhisked} icon={soup.eggWhisked ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />} onClick={() => onSoupAction('whisk-egg')}>
                {soup.eggWhisked ? '달걀 풀기 완료' : '달걀 곱게 풀기'}
              </Button>
              {soup.scallionSliced && soup.eggWhisked && <Badge tone="success">재료 손질 완료</Badge>}
            </>
          )}

          {spec.dish === 'egg-soup' && spec.stage === 'boil' && (() => {
            const tempC = Math.round(22 + soup.boilProgress * 78);
            return (
              <>
                <Button size={btnSize} variant={soup.sauteed ? 'secondary' : 'primary'} disabled={locked || soup.sauteed} icon={soup.sauteed ? <Check aria-hidden className="size-5" /> : <Flame aria-hidden className="size-5" />} onClick={() => onSoupAction('saute-scallion')}>
                  1. 참기름에 대파 볶기
                </Button>
                <Button size={btnSize} variant={soup.waterAdded ? 'secondary' : 'primary'} disabled={locked || !soup.sauteed || soup.waterAdded} icon={soup.waterAdded ? <Check aria-hidden className="size-5" /> : <Droplets aria-hidden className="size-5" />} onClick={() => onSoupAction('add-water')}>
                  2. 물 600mL 끓이기
                </Button>
                <Button size={btnSize} variant={soup.seasoned ? 'secondary' : 'primary'} disabled={locked || soup.boilProgress < 1 || soup.seasoned} icon={soup.seasoned ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />} onClick={() => onSoupAction('season-broth')}>
                  3. 국간장·다진마늘 넣기
                </Button>
                <Badge tone={soup.boilProgress >= 1 ? 'warning' : 'accent'}>
                  {soup.seasoned ? '100°C · 구수한 국물 완성' : soup.waterAdded ? `${tempC}°C · 국물 끓이는 중` : soup.sauteed ? '대파 향 내는 중 (1분)' : '냄비 준비'}
                </Badge>
              </>
            );
          })()}

          {spec.dish === 'egg-soup' && spec.stage === 'pour' && (
            <>
              <Button size={btnSize} variant={soup.pourPhase === 'idle' ? 'primary' : 'secondary'} disabled={locked || soup.pourPhase !== 'idle'} icon={<Droplets aria-hidden className="size-5" />} onClick={() => onSoupAction('pour-egg')}>
                1. 달걀물 가늘게 붓기
              </Button>
              <Button size={btnSize} variant="secondary" disabled={locked || (soup.pourPhase !== 'pouring' && soup.pourPhase !== 'waiting')} icon={<Utensils aria-hidden className="size-5" />} onClick={() => onSoupAction('stir-now')}>
                바로 저어 보기 (비교)
              </Button>
              <Button size={btnSize} variant={soup.pourPhase === 'waiting' && soup.waitSeconds >= 20 ? 'primary' : 'secondary'} disabled={locked || soup.pourPhase !== 'waiting' || soup.waitSeconds < 20} icon={<Timer aria-hidden className="size-5" />} onClick={() => onSoupAction('stir-after-wait')}>
                2. 20초 뒤 살살 젓기
              </Button>
              <Button size={btnSize} variant={soup.pourPhase === 'fluffy' && !soup.saltAdded ? 'primary' : 'secondary'} disabled={locked || (soup.pourPhase !== 'fluffy' && soup.pourPhase !== 'cloudy') || soup.saltAdded} icon={soup.saltAdded ? <Check aria-hidden className="size-5" /> : <Sparkles aria-hidden className="size-5" />} onClick={() => onSoupAction('add-salt')}>
                3. 소금 간 맞추기
              </Button>
              <Badge tone={soup.pourPhase === 'cloudy' ? 'warning' : soup.pourPhase === 'fluffy' ? 'success' : 'accent'}>
                {soup.pourPhase === 'idle'
                  ? '100°C 팔팔 끓는 국물'
                  : soup.pourPhase === 'pouring'
                    ? '달걀물을 가늘게 붓는 중'
                    : soup.pourPhase === 'waiting'
                      ? `기다리는 중 ${soup.waitSeconds}초 / 20초`
                      : soup.pourPhase === 'cloudy'
                        ? '바로 저어서 국물이 뿌옇게 흐려졌어요'
                        : soup.saltAdded
                          ? '맑고 몽글몽글한 대파 달걀국 완성'
                          : '20초 기다려 몽글몽글하게 익었어요'}
              </Badge>
            </>
          )}

          {spec.dish !== 'mini-pizza' && spec.dish !== 'egg-soup' && (() => {
            const cfg = KOREAN_STEPS[`${spec.dish}:${spec.stage}`];
            if (!cfg) return null;
            return (
              <>
                {cfg.steps.map((st, idx) => {
                  const n = idx + 1;
                  const done = korean.step >= n;
                  const next = korean.step === idx;
                  return (
                    <Button
                      key={st.label}
                      size={btnSize}
                      variant={next ? 'primary' : 'secondary'}
                      disabled={locked || !next}
                      icon={done ? <Check aria-hidden className="size-5" /> : <Utensils aria-hidden className="size-5" />}
                      onClick={() => {
                        if (locked || !next) return;
                        playCookingSfx(st.sfx, soundOn);
                        setKorean({ step: n, heatOn: n > 0, progress: n / cfg.steps.length });
                      }}
                    >
                      {st.label}
                    </Button>
                  );
                })}
                {korean.step >= cfg.steps.length && <Badge tone="success">{cfg.doneText}</Badge>}
              </>
            );
          })()}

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
