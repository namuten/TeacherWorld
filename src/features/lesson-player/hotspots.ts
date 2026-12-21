import type { LessonStep, ObserveStep } from '@/contracts';
import { usePlayer } from './player-context';
import { useSessionStore } from './session-store';
import { usePlayerUi } from './ui-store';

/** One hotspot of a model subject (derived: contracts export the schema, not a named type). */
export type Hotspot = NonNullable<Extract<ObserveStep['subject'], { type: 'model' }>['hotspots']>[number];

/** Session key for a revealed hotspot label (survives F5 like quiz reveals). */
export const hotspotKey = (stepId: string, id: string) => `${stepId}:hs:${id}`;

/** Procedural specimens (A01-11) and GLB models render in 3D; anything else stays a media card. */
export function isSpecimenModel(model: { kind: string; src: string }): boolean {
  return model.kind === 'model' && (model.src.startsWith('procedural:') || /\.(glb|gltf)$/i.test(model.src));
}

/** Interactive 3D cooking scenes (`cooking:<dish>?stage=...`). */
export function isCookingModel(model: { kind: string; src: string }): boolean {
  return model.kind === 'model' && model.src.startsWith('cooking:');
}

/** The 3D model of an observe step, when it is a specimen the scene can render. */
export function stepSpecimen(step: LessonStep) {
  return step.kind === 'observe' && step.subject.type === 'model' && isSpecimenModel(step.subject.model) ? step.subject.model : null;
}

/** The interactive 3D cooking scene of an observe step, when present. */
export function stepCookingModel(step: LessonStep) {
  return step.kind === 'observe' && step.subject.type === 'model' && isCookingModel(step.subject.model) ? step.subject.model : null;
}

/** Hotspots of an observe step with a model subject; empty otherwise. */
export function stepHotspots(step: LessonStep): readonly Hotspot[] {
  return step.kind === 'observe' && step.subject.type === 'model' ? (step.subject.hotspots ?? []) : [];
}

/**
 * Camera + highlight hooks for the specimen (A01 SpecimenApi). Set by the specimen host when the 3D
 * view is ready; null otherwise (reveal still works, it just doesn't move the camera).
 */
export interface SpecimenControls {
  focus: (anchors: readonly string[]) => void;
  highlight: (anchors: readonly string[]) => void;
  clearHighlights: () => void;
}
export const specimenBridge: { current: SpecimenControls | null } = { current: null };

/** Reveal state and actions for the current step's hotspots (click, keys, teacher controls). */
export function useHotspots() {
  const { lesson, step } = usePlayer();
  const hotspots = stepHotspots(step);
  const revealedMap = useSessionStore((s) => s.lessons[lesson.id]?.revealed);
  const setReveals = useSessionStore((s) => s.setReveals);
  const selected = usePlayerUi((s) => s.hotspot);
  const setUi = usePlayerUi((s) => s.set);
  const isRevealed = (id: string) => !!revealedMap?.[hotspotKey(step.id, id)];
  const revealedCount = hotspots.filter((h) => isRevealed(h.id)).length;
  const allRevealed = hotspots.length > 0 && revealedCount === hotspots.length;

  /** Select a hotspot: its description shows, and the specimen highlights and frames it. */
  const select = (h: Hotspot) => {
    setUi({ hotspot: h.id });
    specimenBridge.current?.highlight([h.anchor]);
    specimenBridge.current?.focus([h.anchor]);
  };
  /** Back to the step's question: no hotspot selected (the camera stays where it is). */
  const deselect = () => setUi({ hotspot: null });
  /** Click / tap on a marker or list item: reveal + select it; tapping the selected one deselects it. */
  const activate = (h: Hotspot) => {
    if (selected === h.id && isRevealed(h.id)) {
      deselect();
      return;
    }
    if (!isRevealed(h.id)) setReveals(lesson.id, [hotspotKey(step.id, h.id)], true);
    select(h);
  };
  /** V: reveal the next hidden label in content order. */
  const revealNext = () => {
    const next = hotspots.find((h) => !isRevealed(h.id));
    if (next) activate(next);
  };
  const hideAll = () => {
    setReveals(
      lesson.id,
      hotspots.map((h) => hotspotKey(step.id, h.id)),
      false,
    );
    setUi({ hotspot: null });
    specimenBridge.current?.clearHighlights();
  };
  /** S / Enter / dock: reveal all, or hide all when everything is showing. */
  const toggleAll = () => {
    if (allRevealed) {
      hideAll();
      return;
    }
    setReveals(
      lesson.id,
      hotspots.map((h) => hotspotKey(step.id, h.id)),
      true,
    );
    specimenBridge.current?.highlight(hotspots.map((h) => h.anchor));
  };
  return { hotspots, isRevealed, revealedCount, allRevealed, selected: hotspots.find((h) => h.id === selected) ?? null, activate, select, deselect, revealNext, hideAll, toggleAll };
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CalloutInput {
  /** Anchor position (px, relative to the canvas). */
  ax: number;
  ay: number;
  /** Button width: marker circle + label pill when shown (px). */
  w: number;
}

export interface Callout {
  /** Centre of the numbered circle. */
  cx: number;
  cy: number;
  /** Which side of the circle the label pill extends to. */
  side: 'left' | 'right';
  /** Button box (for collision checks and tests). */
  box: Rect;
  /** Leader line from the circle's edge (x1, y1) to the anchor (x2, y2); null when the circle sits next to its dot. */
  leader: { x1: number; y1: number; x2: number; y2: number } | null;
  /** The box overlaps the specimen's projected area (`avoid`). */
  onSpecimen: boolean;
  /** Which slot was chosen: direction index and ring (for `prev` hysteresis). */
  slot: { dir: number; ring: number };
}

export interface CalloutOptions {
  /** Marker circle diameter (px). */
  m: number;
  /** Safe area every button box must stay inside (free of rail, chip, caption, detail, dock). */
  bounds: Rect;
  /** Specimen's projected area: placements outside it are preferred. */
  avoid: Rect | null;
  /** Anchor dot radius incl. ring (px): buttons never cover any dot. */
  dot?: number;
  gap?: number;
  /**
   * Previous layout (same items, same order). A button keeps its slot unless another is clearly
   * better, so markers don't flip between near-equal slots while the camera settles or orbits.
   */
  prev?: readonly (Callout | null)[];
}

/** Eight directions, starting east (pills read left→right) and sweeping around. */
const RAW_DIRS: readonly (readonly [number, number])[] = [
  [1, 0], [1, -1], [1, 1], [0, -1], [0, 1], [-1, -1], [-1, 1], [-1, 0],
];
const DIRS = RAW_DIRS.map(([x, y]) => [x / Math.hypot(x, y), y / Math.hypot(x, y)] as const);

const overlapArea = (a: Rect, b: Rect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const inflate = (r: Rect, d: number): Rect => ({ left: r.left - d, top: r.top - d, right: r.right + d, bottom: r.bottom + d });
type Seg = { x1: number; y1: number; x2: number; y2: number };
/** Distance from point (px, py) to a segment. */
const segDist = (s: Seg, px: number, py: number) => {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - s.x1) * dx + (py - s.y1) * dy) / len2));
  return Math.hypot(px - (s.x1 + t * dx), py - (s.y1 + t * dy));
};
/** Whether two segments properly intersect (shared or touching endpoints don't count). */
const intersects = (a: Seg, b: Seg) => {
  const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = o(b.x1, b.y1, b.x2, b.y2, a.x1, a.y1);
  const d2 = o(b.x1, b.y1, b.x2, b.y2, a.x2, a.y2);
  const d3 = o(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1);
  const d4 = o(a.x1, a.y1, a.x2, a.y2, b.x2, b.y2);
  return d1 * d2 < 0 && d3 * d4 < 0;
};
/** A leader passing this close to another part's dot reads as labelling that part. */
const NEAR_DOT = 30;
const NEIGHBOUR = 60;
/** Bonus (px of leader length) for keeping the previous slot. */
const HOLD = 60;
const COS_50 = Math.cos((50 * Math.PI) / 180);
/** Whether a segment passes through a rectangle (sampled; segments here are a few hundred px). */
const crosses = (s: Seg, r: Rect) => {
  for (let k = 1; k < 24; k++) {
    const x = s.x1 + ((s.x2 - s.x1) * k) / 24;
    const y = s.y1 + ((s.y2 - s.y1) * k) / 24;
    if (x > r.left && x < r.right && y > r.top && y < r.bottom) return true;
  }
  return false;
};

/**
 * Callout layout for hotspot markers (pure). Each visible anchor keeps a dot at its exact position;
 * its numbered button goes to the best of 8 directions × increasing radii:
 * - hard: inside `bounds` and off its own dot; not over another button (with `gap`) or another dot;
 * - soft: off the specimen area (`avoid`); leaders not under another button nor within 30px of
 *   another part's dot, nor pointing at a neighbouring part, nor crossing an earlier leader; a
 *   leader over another part's dot costs more than sitting on the specimen; then nearest.
 * A button not right next to its dot gets a leader line ending at the anchor. Pills extend away from
 * the anchor (right for eastward directions, left for westward). With no legal slot the button takes
 * the least-bad in-bounds slot. `null` entries (hidden anchors) pass through.
 */
export function placeMarkers(items: readonly (CalloutInput | null)[], opts: CalloutOptions): (Callout | null)[] {
  const { m, bounds, avoid, prev } = opts;
  const dot = opts.dot ?? 10;
  const gap = opts.gap ?? 8;
  const half = m / 2;
  const rMin = half + dot + 4;
  const rStep = m * 0.6;
  const rMax = Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top);
  const dots: Rect[] = items.map((it) => (it ? { left: it.ax - dot, top: it.ay - dot, right: it.ax + dot, bottom: it.ay + dot } : { left: 0, top: 0, right: 0, bottom: 0 }));
  const placed: Rect[] = [];
  const lines: Seg[] = [];
  const boxAt = (cx: number, cy: number, w: number, side: 'left' | 'right'): Rect =>
    side === 'right' ? { left: cx - half, top: cy - half, right: cx - half + w, bottom: cy + half } : { left: cx + half - w, top: cy - half, right: cx + half, bottom: cy + half };
  return items.map((it, index) => {
    if (!it) return null;
    const held = prev?.[index]?.slot;
    const hold = held ? HOLD : 0;
    let best: { cx: number; cy: number; side: 'left' | 'right'; box: Rect; cost: number; r: number; dir: number; ring: number } | null = null;
    for (let ring = 0, r = rMin; r <= rMax && !(best && best.cost < r - hold); ring++, r += rStep) {
      for (const [dir, [dx, dy]] of DIRS.entries()) {
        const cx = it.ax + dx * r;
        const cy = it.ay + dy * r;
        const side = dx < -0.01 ? 'left' : 'right';
        const box = boxAt(cx, cy, it.w, side);
        if (box.left < bounds.left || box.right > bounds.right || box.top < bounds.top || box.bottom > bounds.bottom) continue;
        // Never over its own dot (Stage 6, Firefox 150%): that hides exactly what the button labels.
        if (overlapArea(dots[index]!, box) > 0) continue;
        const hitsButton = placed.some((q) => overlapArea(inflate(q, gap), box) > 0);
        const hitsDot = dots.some((d, j) => items[j] && overlapArea(d, box) > 0);
        const onSpecimen = avoid ? overlapArea(box, avoid) / ((box.right - box.left) * (box.bottom - box.top)) : 0;
        // Leaders must not run under another button, nor this button sit on an earlier leader.
        const line = { x1: cx, y1: cy, x2: it.ax, y2: it.ay };
        const tangled = placed.some((q) => crosses(line, q)) || lines.some((l) => crosses(l, box));
        // …nor graze another part's dot (e.g. the thorax leader running down the middle leg). Dots
        // right next to this anchor (head ↔ eyes) are inherently close and don't count.
        const grazes = items.some((o) => o && o !== it && Math.hypot(o.ax - it.ax, o.ay - it.ay) > NEAR_DOT * 0.8 && segDist(line, o.ax, o.ay) < NEAR_DOT);
        // …nor head toward a neighbouring part (≤ 60px away, within 50°): the thorax leader must not
        // run down along the leg whose dot sits just below it.
        // …nor cross an earlier leader (Stage 5 recheck minor) — order-stable, so still deterministic.
        const crossing = lines.some((l) => intersects(line, l));
        // …nor run over another part's dot, however close it sits (leg leader over the thorax dot when
        // a tall detail panel leaves no room below). Dots overlapping this one are hit from every
        // direction alike, so they don't bias the choice.
        const overDot = items.some((o) => o && o !== it && segDist(line, o.ax, o.ay) < dot + 2);
        const towardNeighbour = items.some((o) => {
          if (!o || o === it) return false;
          const d = Math.hypot(o.ax - it.ax, o.ay - it.ay);
          return d > 0 && d <= NEIGHBOUR && ((o.ax - it.ax) * dx + (o.ay - it.ay) * dy) / d > COS_50;
        });
        // Any overlap with the specimen costs more than a long leader; deeper overlap costs more still.
        const cost = r + (hitsButton ? 1e5 : 0) + (hitsDot ? 1e4 : 0) + (tangled ? 2500 : 0) + (grazes ? 1500 : 0) + (towardNeighbour ? 1500 : 0) + (crossing ? 5500 : 0) + (overDot ? 6000 : 0) + (onSpecimen > 0 ? 3000 + onSpecimen * 2000 : 0);
        const kept = held && held.dir === dir && held.ring === ring ? -HOLD : 0;
        if (!best || cost + kept < best.cost) best = { cx, cy, side, box, cost: cost + kept, r, dir, ring };
      }
    }
    // Nothing in bounds at all (tiny canvas): sit next to the dot, clamped.
    if (!best) {
      const cx = Math.min(Math.max(it.ax + rMin, bounds.left + half), bounds.right - half);
      const cy = Math.min(Math.max(it.ay, bounds.top + half), bounds.bottom - half);
      best = { cx, cy, side: 'right', box: boxAt(cx, cy, it.w, 'right'), cost: 0, r: Math.hypot(cx - it.ax, cy - it.ay), dir: -1, ring: -1 };
    }
    placed.push(best.box);
    lines.push({ x1: best.cx, y1: best.cy, x2: it.ax, y2: it.ay });
    const dist = Math.hypot(best.cx - it.ax, best.cy - it.ay);
    // Adjacent: circle edge within a few px of the dot ring → no line needed.
    const leader =
      dist > rMin + 2
        ? { x1: best.cx + ((it.ax - best.cx) / dist) * half, y1: best.cy + ((it.ay - best.cy) / dist) * half, x2: it.ax, y2: it.ay }
        : null;
    return { cx: best.cx, cy: best.cy, side: best.side, box: best.box, leader, onSpecimen: !!avoid && overlapArea(best.box, avoid) > 0, slot: { dir: best.dir, ring: best.ring } };
  });
}

/**
 * Projected specimen area, approximated from the visible anchors (centres of named parts): their
 * bounding box grown by a share of its width on each side, since parts reach past their centres
 * (abdomen tip, leg ends hang below the body). At least `minPad` on every side.
 * Fallback only: SpecimenHost uses A01's `useSpecimenScreenRect()` when it has a value.
 */
export function anchorArea(points: readonly ({ ax: number; ay: number } | null)[], minPad: number): Rect | null {
  const ps = points.filter((p): p is { ax: number; ay: number } => !!p);
  if (ps.length === 0) return null;
  const left = Math.min(...ps.map((p) => p.ax));
  const right = Math.max(...ps.map((p) => p.ax));
  const top = Math.min(...ps.map((p) => p.ay));
  const bottom = Math.max(...ps.map((p) => p.ay));
  const span = Math.max(right - left, bottom - top);
  const padX = Math.max(minPad, span * 0.22);
  const padY = Math.max(minPad, span * 0.35);
  return { left: left - padX, top: top - padY, right: right + padX, bottom: bottom + padY };
}
