/**
 * Specimen selection (A01-11, Stage 5). Content picks a specimen through MediaRef `kind: "model"`:
 * `src: "procedural:insect?variant=ant"` / `"procedural:spider"` render a procedural specimen;
 * any other src is a GLB path (future licensed models) using the same `node:<name>` anchors.
 * Pure (no three).
 */
export type InsectVariant = 'ant' | 'bee' | 'beetle' | 'butterfly';
export const INSECT_VARIANTS: readonly InsectVariant[] = ['ant', 'bee', 'beetle', 'butterfly'];

/** 강낭콩의 한살이: `procedural:bean?stage=<stage>` (default `seed`). */
export type BeanStage = 'seed' | 'germinating' | 'sprout' | 'seedling' | 'flowering' | 'fruiting';
export const BEAN_STAGES: readonly BeanStage[] = ['seed', 'germinating', 'sprout', 'seedling', 'flowering', 'fruiting'];

export type SpecimenSpec =
  | { readonly kind: 'insect'; readonly variant: InsectVariant; readonly wings: 0 | 2 | 4; readonly color: string | null; readonly scale: number }
  | { readonly kind: 'spider'; readonly color: string | null; readonly scale: number }
  | { readonly kind: 'bean'; readonly stage: BeanStage; readonly color: string | null; readonly scale: number }
  | { readonly kind: 'fish'; readonly color: string | null; readonly scale: number }
  | { readonly kind: 'bird'; readonly color: string | null; readonly scale: number }
  | { readonly kind: 'glb'; readonly src: string }
  | { readonly kind: 'unknown'; readonly src: string; readonly reason: string };

const DEFAULT_WINGS: Readonly<Record<InsectVariant, 0 | 2 | 4>> = { ant: 0, bee: 4, beetle: 4, butterfly: 4 };

export const PROCEDURAL_PREFIX = 'procedural:';

export function parseSpecimenSrc(src: string): SpecimenSpec {
  if (!src.startsWith(PROCEDURAL_PREFIX)) return { kind: 'glb', src };
  const [kind = '', query = ''] = src.slice(PROCEDURAL_PREFIX.length).split('?');
  const q = new URLSearchParams(query);
  const color = q.get('color');
  const scaleRaw = Number(q.get('scale') ?? 1);
  const scale = Number.isFinite(scaleRaw) && scaleRaw > 0 ? Math.min(scaleRaw, 4) : 1;
  if (kind === 'insect') {
    const v = q.get('variant') ?? 'ant';
    if (!INSECT_VARIANTS.includes(v as InsectVariant)) return { kind: 'unknown', src, reason: `unknown insect variant "${v}"` };
    const variant = v as InsectVariant;
    const w = q.get('wings');
    const wings = w === null ? DEFAULT_WINGS[variant] : w === '0' || w === '2' || w === '4' ? (Number(w) as 0 | 2 | 4) : null;
    if (wings === null) return { kind: 'unknown', src, reason: `wings must be 0, 2 or 4 (got "${w}")` };
    return { kind: 'insect', variant, wings, color, scale };
  }
  if (kind === 'spider') return { kind: 'spider', color, scale };
  if (kind === 'bean') {
    const st = q.get('stage') ?? 'seed';
    if (!BEAN_STAGES.includes(st as BeanStage)) return { kind: 'unknown', src, reason: `unknown bean stage "${st}"` };
    return { kind: 'bean', stage: st as BeanStage, color, scale };
  }
  if (kind === 'fish' || kind === 'bird') return { kind, color, scale };
  return { kind: 'unknown', src, reason: `unknown procedural specimen "${kind}"` };
}

/** Every `node:<name>` anchor a procedural specimen provides (the content contract). */
export function specimenAnchors(spec: SpecimenSpec): string[] {
  if (spec.kind === 'insect') {
    const legs = ['l1', 'l2', 'l3', 'r1', 'r2', 'r3'].map((s) => `leg-${s}`);
    const wings = spec.wings === 0 ? [] : ['wings', 'wing-fl', 'wing-fr', ...(spec.wings === 4 ? ['wing-hl', 'wing-hr'] : [])];
    return ['head', 'thorax', 'abdomen', 'antennae', 'antenna-l', 'antenna-r', 'eyes', 'legs', ...legs, ...wings].map((n) => `node:${n}`);
  }
  if (spec.kind === 'spider') {
    const legs = ['l1', 'l2', 'l3', 'l4', 'r1', 'r2', 'r3', 'r4'].map((s) => `leg-${s}`);
    return ['cephalothorax', 'abdomen', 'legs', ...legs, 'eyes', 'pedipalps', 'spinnerets'].map((n) => `node:${n}`);
  }
  if (spec.kind === 'bean') return BEAN_ANCHORS[spec.stage].map((n) => `node:${n}`);
  if (spec.kind === 'fish')
    return ['head', 'eyes', 'mouth', 'gills', 'body', 'scales', 'fins', 'fin-dorsal', 'fin-pectoral', 'fin-pelvic', 'fin-anal', 'fin-tail'].map((n) => `node:${n}`);
  if (spec.kind === 'bird')
    return ['head', 'eyes', 'beak', 'body', 'feathers', 'wings', 'wing-l', 'wing-r', 'tail', 'legs', 'leg-l', 'leg-r', 'feet'].map((n) => `node:${n}`);
  return [];
}

const BEAN_ANCHORS: Readonly<Record<BeanStage, readonly string[]>> = {
  seed: ['seed', 'seed-coat', 'hilum'],
  germinating: ['seed-coat', 'root', 'soil'],
  sprout: ['seed-coat', 'root', 'cotyledons', 'stem', 'soil'],
  seedling: ['root', 'stem', 'cotyledons', 'leaves', 'soil'],
  flowering: ['root', 'stem', 'leaves', 'flowers', 'soil'],
  fruiting: ['root', 'stem', 'leaves', 'pods', 'seeds', 'soil'],
};

/** Scene backdrop for a specimen: the fish floats in water (no floor, grid or shadow). */
export type SpecimenBackdrop = 'floor' | 'water';
export function specimenBackdrop(spec: SpecimenSpec): SpecimenBackdrop {
  return spec.kind === 'fish' ? 'water' : 'floor';
}

/** `node:<name>` → name; null for other anchor forms. */
export function anchorNode(anchor: string): string | null {
  return anchor.startsWith('node:') && anchor.length > 5 ? anchor.slice(5) : null;
}
