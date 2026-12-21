/**
 * Parser for interactive 3D cooking scene URLs (`cooking:<dish>?stage=<stage>`).
 * Pure module (no three/React) so both scene and tests can validate stage specs.
 */
export type MiniPizzaStage = 'prep' | 'assemble' | 'bake';
export const MINI_PIZZA_STAGES: readonly MiniPizzaStage[] = ['prep', 'assemble', 'bake'];

export type EggSoupStage = 'prep' | 'boil' | 'pour';
export const EGG_SOUP_STAGES: readonly EggSoupStage[] = ['prep', 'boil', 'pour'];

export type KoreanDishId =
  | 'carrot-egg'
  | 'enoki-jeon'
  | 'squid-strips'
  | 'spinach-namul'
  | 'quail-eggs'
  | 'dakbokkeumtang';

export type KoreanDishStage = 'prep' | 'cook' | 'mix' | 'blanch' | 'braise';

export const KOREAN_DISH_STAGES: Readonly<Record<KoreanDishId, readonly KoreanDishStage[]>> = {
  'carrot-egg': ['prep', 'cook'],
  'enoki-jeon': ['prep', 'cook'],
  'squid-strips': ['prep', 'mix'],
  'spinach-namul': ['blanch', 'mix'],
  'quail-eggs': ['prep', 'braise'],
  dakbokkeumtang: ['prep', 'braise'],
};

export type CookingSceneSpec =
  | { readonly dish: 'mini-pizza'; readonly stage: MiniPizzaStage }
  | { readonly dish: 'egg-soup'; readonly stage: EggSoupStage }
  | { readonly dish: KoreanDishId; readonly stage: KoreanDishStage }
  | { readonly dish: 'unknown'; readonly src: string; readonly reason: string };

export const COOKING_PREFIX = 'cooking:';

export function parseCookingSrc(src: string): CookingSceneSpec {
  if (!src.startsWith(COOKING_PREFIX)) {
    return { dish: 'unknown', src, reason: 'missing cooking: prefix' };
  }
  const [dish = '', query = ''] = src.slice(COOKING_PREFIX.length).split('?');
  const q = new URLSearchParams(query);
  if (dish === 'mini-pizza') {
    const stage = q.get('stage') ?? 'prep';
    if (!MINI_PIZZA_STAGES.includes(stage as MiniPizzaStage)) {
      return { dish: 'unknown', src, reason: `unknown mini-pizza stage "${stage}"` };
    }
    return { dish: 'mini-pizza', stage: stage as MiniPizzaStage };
  }
  if (dish === 'egg-soup') {
    const stage = q.get('stage') ?? 'prep';
    if (!EGG_SOUP_STAGES.includes(stage as EggSoupStage)) {
      return { dish: 'unknown', src, reason: `unknown egg-soup stage "${stage}"` };
    }
    return { dish: 'egg-soup', stage: stage as EggSoupStage };
  }
  if (dish in KOREAN_DISH_STAGES) {
    const id = dish as KoreanDishId;
    const allowed = KOREAN_DISH_STAGES[id];
    const stage = (q.get('stage') ?? allowed[0]!) as KoreanDishStage;
    if (!allowed.includes(stage)) {
      return { dish: 'unknown', src, reason: `unknown ${dish} stage "${stage}"` };
    }
    return { dish: id, stage };
  }
  return { dish: 'unknown', src, reason: `unknown cooking dish "${dish}"` };
}
