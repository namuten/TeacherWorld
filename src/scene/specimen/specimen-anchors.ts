import { Box3, Color, Mesh, MeshStandardMaterial, Sphere, Vector3, type Camera, type Object3D } from 'three';
import { anchorNode, type SpecimenBackdrop } from './specimen-src';

/** Minimum focus radius (U) on a specimen: a single eye is not framed at absurdly close zoom. */
export const SPECIMEN_MIN_RADIUS = 1.2;
const HIGHLIGHT = new Color('#ffb300');
const NONE = new Color('#000000');

/** The Object3D named by a `node:<name>` anchor, or null. */
export function anchorObject(root: Object3D, anchor: string): Object3D | null {
  const name = anchorNode(anchor);
  return name ? (root.getObjectByName(name) ?? null) : null;
}

/** Anchors (from the list) the specimen does not provide. */
export function missingAnchors(root: Object3D, anchors: readonly string[]): string[] {
  return [...new Set(anchors)].filter((a) => !anchorObject(root, a));
}

/** World-space bounds of the named anchors (or the whole root). */
export function anchorBounds(root: Object3D, anchors?: readonly string[]): Box3 {
  root.updateWorldMatrix(true, true);
  const box = new Box3();
  const objs = anchors ? anchors.map((a) => anchorObject(root, a)).filter((o): o is Object3D => !!o) : [root];
  for (const o of objs) box.expandByObject(o);
  return box;
}

/** Bounding sphere for camera framing, at least `minRadius`. */
export function anchorSphere(root: Object3D, anchors?: readonly string[], minRadius = SPECIMEN_MIN_RADIUS): Sphere | null {
  const box = anchorBounds(root, anchors);
  if (box.isEmpty()) return null;
  const s = box.getBoundingSphere(new Sphere());
  s.radius = Math.max(minRadius, s.radius);
  return s;
}

/** Label point of an anchor: the centre of its world bounds. */
export function anchorCentre(root: Object3D, anchor: string, out = new Vector3()): Vector3 | null {
  const o = anchorObject(root, anchor);
  if (!o) return null;
  return new Box3().setFromObject(o).getCenter(out);
}

/** userData key: the child object whose point labels this node (e.g. a limb's first tube). */
export const LABEL_PART = 'labelPart';
/** userData key: children eligible as the label point of a group (default: all children). */
export const LABEL_CANDIDATES = 'labelCandidates';

const _box = new Box3();
const _c = new Vector3();

/**
 * Screen-label point of an anchor, **on the geometry** (lead QA): a group's centroid can be empty
 * air (between two antennae), so groups descend to one representative part — the candidate child
 * nearer the camera (`eye`, world space) — until a mesh, whose centre is used. Procedural specimens
 * tag the parts (LABEL_PART / LABEL_CANDIDATES: limb → first tube, legs → the middle pair, wings →
 * forewings, abdomen → gaster); a GLB descends by nearest-to-camera child. Focus and highlight
 * still use the whole node (anchorBounds).
 */
export function anchorLabelPoint(root: Object3D, anchor: string, eye: Vector3, out = new Vector3()): Vector3 | null {
  let o: Object3D | null = anchorObject(root, anchor);
  if (!o) return null;
  for (let depth = 0; depth < 16 && o; depth++) {
    if (o instanceof Mesh) return _box.setFromObject(o).getCenter(out);
    const part = o.userData[LABEL_PART] as Object3D | undefined;
    if (part) {
      o = part;
      continue;
    }
    const cands: Object3D[] = ((o.userData[LABEL_CANDIDATES] as Object3D[] | undefined) ?? o.children).filter((c) => hasMesh(c));
    if (!cands.length) break;
    let best: Object3D = cands[0]!;
    let bestD = Infinity;
    for (const c of cands) {
      const d = _box.setFromObject(c).getCenter(_c).distanceToSquared(eye);
      if (d < bestD - 1e-9) {
        bestD = d;
        best = c;
      }
    }
    o = best;
  }
  return o ? _box.setFromObject(o).getCenter(out) : null;
}

function hasMesh(o: Object3D): boolean {
  let found = false;
  o.traverse((x) => {
    if (x instanceof Mesh) found = true;
  });
  return found;
}

/** Tints every mesh under the highlighted anchors (emissive); clears the rest. */
export function applyHighlights(root: Object3D, anchors: readonly string[]): void {
  const lit = new Set<Object3D>();
  for (const a of anchors) anchorObject(root, a)?.traverse((o) => lit.add(o));
  root.traverse((o) => {
    if (!(o instanceof Mesh) || !(o.material instanceof MeshStandardMaterial)) return;
    const on = lit.has(o);
    o.material.emissive.copy(on ? HIGHLIGHT : NONE);
    o.material.emissiveIntensity = on ? 0.45 : 1;
  });
}

/**
 * Holder offset that places a specimen in the workspace, centred on the origin in X/Z: `floor` rests
 * its lowest point on y = 0 (the work plane); `water` (fish) floats it clear of where the floor
 * was, by half its height (at least 0.5 U). Framing is unaffected (box fits are translation-free).
 */
export function specimenRestOffset(box: Box3, backdrop: SpecimenBackdrop, out = new Vector3()): Vector3 {
  if (box.isEmpty()) return out.set(0, 0, 0);
  const lift = backdrop === 'water' ? Math.max(0.5, (box.max.y - box.min.y) * 0.5) : 0;
  return out.set(-(box.min.x + box.max.x) / 2, -box.min.y + lift, -(box.min.z + box.max.z) / 2);
}

/** CSS-px insets of the canvas covered by UI (presentation hotspot rail, caption, dock). */
export interface ViewInsets {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
}

/** How far toward the focused part the framing centre moves (0 = specimen centre, 1 = part). */
export const FOCUS_BIAS = 0.35;
/** Breathing room around the specimen. */
export const FRAME_MARGIN = 1.08;

/**
 * Framing sphere for a specimen (QA follow-up to A01-11): it always contains the **whole** specimen
 * — counting 6 legs / 3 body parts is the lesson — with its centre biased toward the focused parts.
 * When UI covers part of the canvas (`insets`, CSS px of a `width`×`height` canvas) the radius grows
 * so the specimen fits the free area; the scene layer shifts the projection centre there.
 */
export function specimenFocusSphere(
  root: Object3D,
  anchors: readonly string[] | undefined,
  view: { readonly width: number; readonly height: number; readonly insets?: ViewInsets } = { width: 1, height: 1 },
): Sphere | null {
  const whole = anchorSphere(root, undefined, 0);
  if (!whole) return null;
  const centre = whole.center.clone();
  const part = anchors?.length ? anchorBounds(root, anchors) : null;
  if (part && !part.isEmpty()) centre.lerp(part.getCenter(new Vector3()), FOCUS_BIAS);
  let radius = whole.radius + centre.distanceTo(whole.center);
  const i = view.insets ?? {};
  const freeW = Math.max(1, view.width - (i.left ?? 0) - (i.right ?? 0));
  const freeH = Math.max(1, view.height - (i.top ?? 0) - (i.bottom ?? 0));
  radius *= Math.max(view.width / freeW, view.height / freeH) * FRAME_MARGIN;
  return new Sphere(centre, radius);
}

/** Projection shift (CSS px) that centres the free area: pass to camera.setViewOffset(w, h, x, y, w, h). */
export function insetViewOffset(insets: ViewInsets | undefined): { x: number; y: number } {
  const i = insets ?? {};
  return { x: -((i.left ?? 0) - (i.right ?? 0)) / 2, y: -((i.top ?? 0) - (i.bottom ?? 0)) / 2 };
}

/** Target share of the binding free-area dimension the specimen fills (≈ 0.70 / 1.08 margin). */
export const BOX_FILL = 0.65;
/** The focus bias is reduced (to 0 if needed) to keep the specimen at least this large. */
export const MIN_FILL = 0.55;

export interface ViewFit {
  /** Look-at point. */
  readonly target: Vector3;
  /** Camera distance from `target` along the view direction. */
  readonly distance: number;
  /** Share of the binding free-area dimension the specimen spans. */
  readonly fill: number;
}

/**
 * Box fit along a view direction (lead follow-up): the camera at `target + back · distance` sees the
 * whole specimen's bounds filling BOX_FILL of the free area's binding dimension (exact perspective,
 * all 8 box corners). The look-at point leans FOCUS_BIAS toward the focused parts while the
 * specimen still spans ≥ MIN_FILL; otherwise the bias steps down to 0 (centred). Assumes the
 * projection centre is shifted into the free area (insetViewOffset).
 */
export function specimenBoxFit(
  root: Object3D,
  anchors: readonly string[] | undefined,
  back: Vector3,
  view: { readonly width: number; readonly height: number; readonly insets?: ViewInsets },
  fovDeg: number,
): ViewFit | null {
  const box = anchorBounds(root);
  if (box.isEmpty()) return null;
  const b = back.clone().normalize();
  let right = new Vector3(0, 1, 0).cross(b);
  if (right.lengthSq() < 1e-6) right = new Vector3(1, 0, 0);
  right.normalize();
  const up = b.clone().cross(right).normalize();
  const i = view.insets ?? {};
  const freeW = Math.max(1, view.width - (i.left ?? 0) - (i.right ?? 0));
  const freeH = Math.max(1, view.height - (i.top ?? 0) - (i.bottom ?? 0));
  const tanV = Math.tan((fovDeg * Math.PI) / 360);
  // Half-extent of the free area in tan units (px → tan: tanV per height/2 px).
  const tx = (freeW / view.height) * tanV;
  const ty = (freeH / view.height) * tanV;
  const corners: Vector3[] = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new Vector3(x, y, z));
  const centre = box.getCenter(new Vector3());
  const part = anchors?.length ? anchorBounds(root, anchors) : null;
  const partCentre = part && !part.isEmpty() ? part.getCenter(new Vector3()) : null;

  const solve = (bias: number): ViewFit => {
    const target = partCentre ? centre.clone().lerp(partCentre, bias) : centre.clone();
    let d = 0;
    const rel = corners.map((c) => c.clone().sub(target));
    for (const r of rel) {
      const z = r.dot(b);
      d = Math.max(d, z + Math.abs(r.dot(right)) / (tx * BOX_FILL), z + Math.abs(r.dot(up)) / (ty * BOX_FILL));
    }
    // Achieved span (tan units at distance d) vs the free area, binding dimension.
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const r of rel) {
      const depth = d - r.dot(b);
      const px = r.dot(right) / depth;
      const py = r.dot(up) / depth;
      minX = Math.min(minX, px); maxX = Math.max(maxX, px);
      minY = Math.min(minY, py); maxY = Math.max(maxY, py);
    }
    const fill = Math.max((maxX - minX) / (2 * tx), (maxY - minY) / (2 * ty));
    return { target, distance: d, fill };
  };
  for (const bias of [FOCUS_BIAS, 0.2, 0.1]) {
    const f = solve(bias);
    if (!partCentre || f.fill >= MIN_FILL) return f;
  }
  return solve(0);
}

/**
 * Projects a world-space box (all 8 corners) to a canvas rectangle in CSS px, rounded. Corners
 * behind the camera are skipped; null if none is in front.
 */
export function projectBoxRect(
  box: Box3,
  camera: Camera,
  width: number,
  height: number,
): { left: number; top: number; right: number; bottom: number } | null {
  if (box.isEmpty()) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  const p = new Vector3();
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) {
        p.set(x, y, z).project(camera);
        if (p.z > 1) continue;
        const sx = ((p.x + 1) / 2) * width;
        const sy = ((1 - p.y) / 2) * height;
        left = Math.min(left, sx); right = Math.max(right, sx);
        top = Math.min(top, sy); bottom = Math.max(bottom, sy);
      }
  if (left === Infinity) return null;
  return { left: Math.round(left), top: Math.round(top), right: Math.round(right), bottom: Math.round(bottom) };
}
