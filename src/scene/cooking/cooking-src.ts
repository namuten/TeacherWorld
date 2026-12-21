/**
 * Parser for interactive 3D cooking scene URLs (`cooking:<dish>?stage=<stage>`).
 * Pure module (no three/React) so both scene and tests can validate stage specs.
 */
export type MiniPizzaStage = 'prep' | 'assemble' | 'bake';
export const MINI_PIZZA_STAGES: readonly MiniPizzaStage[] = ['prep', 'assemble', 'bake'];

export type CookingSceneSpec =
  | { readonly dish: 'mini-pizza'; readonly stage: MiniPizzaStage }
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
  return { dish: 'unknown', src, reason: `unknown cooking dish "${dish}"` };
}
