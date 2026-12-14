import { Box3, Group, Mesh, PerspectiveCamera, Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_PRESETS } from '../camera-presets';
import { anchorBounds, anchorCentre, anchorLabelPoint, insetViewOffset, projectBoxRect, specimenBoxFit, type ViewInsets } from './specimen-anchors';
import { buildSpecimen } from './specimen-geometry';
import { BEAN_STAGES, parseSpecimenSrc, specimenAnchors } from './specimen-src';

const FOV = 40;
/** Plant / animal specimens (plant + animal labs): same framing and label rules as the insects. */
const NEW_SPECIMENS = [...BEAN_STAGES.map((st) => `procedural:bean?stage=${st}`), 'procedural:fish', 'procedural:bird'];

/** The specimen as the workspace places it (turned to face +Z). */
function placed(src: string) {
  const spec = parseSpecimenSrc(src);
  const holder = new Group();
  const turn = new Group();
  turn.rotation.y = -Math.PI / 2;
  turn.add(buildSpecimen(spec)!);
  holder.add(turn);
  holder.updateWorldMatrix(true, true);
  return { spec, root: holder };
}

/**
 * Emulates camera-controls: fitToSphere / setLookAt along a preset direction at the fit distance,
 * with the projection shifted into the free area. Returns the specimen's projected bounds in CSS px.
 */
function project(root: Group, anchors: string[] | undefined, presetDir: Vector3, w: number, h: number, insets?: ViewInsets) {
  const f = specimenBoxFit(root, anchors, presetDir, { width: w, height: h, ...(insets ? { insets } : {}) }, FOV)!;
  const cam = new PerspectiveCamera(FOV, w / h, 0.05, 500);
  cam.position.copy(f.target).addScaledVector(presetDir, f.distance);
  cam.lookAt(f.target);
  const off = insetViewOffset(insets);
  if (off.x || off.y) cam.setViewOffset(w, h, off.x, off.y, w, h);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  const box = new Box3().setFromObject(root);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const cx of [box.min.x, box.max.x])
    for (const cy of [box.min.y, box.max.y])
      for (const cz of [box.min.z, box.max.z]) {
        const p = new Vector3(cx, cy, cz).project(cam);
        xs.push(((p.x + 1) / 2) * w);
        ys.push(((1 - p.y) / 2) * h);
      }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

const DIRS = (['side-left', 'side-right', 'top', 'front', 'overview'] as const).map((id) => {
  const p = CAMERA_PRESETS[id];
  return [id, new Vector3(...p.position).sub(new Vector3(...p.target)).normalize()] as const;
});

/** Share of the binding free-area dimension the projected specimen spans. */
const fillOf = (b: ReturnType<typeof project>, w: number, h: number, insets: ViewInsets = {}) =>
  Math.max((b.right - b.left) / (w - (insets.left ?? 0) - (insets.right ?? 0)), (b.bottom - b.top) / (h - (insets.top ?? 0) - (insets.bottom ?? 0)));

describe('specimen focus: box fit keeps the whole specimen in frame at 50–72% of the free area', () => {
  const LAYOUTS = [
    ['plain 1920×1080', 1920, 1080, {}],
    ['presentation 1920×1080 (rail 300, caption+dock 250)', 1920, 1080, { left: 300, bottom: 250 }],
    ['presentation at 150% (1280×720 CSS, 450 / 375)', 1280, 720, { left: 450, bottom: 375 }],
  ] as const;
  for (const src of ['procedural:insect?variant=ant', 'procedural:spider', ...NEW_SPECIMENS]) {
    const { spec, root } = placed(src);
    const anchors = specimenAnchors(spec);
    for (const [label, w, h, insets] of LAYOUTS)
      it(`${src} — ${label}: every anchor × every preset direction`, () => {
        for (const [, dir] of DIRS)
          for (const a of [undefined, ...anchors.map((x) => [x])]) {
            const b = project(root, a, dir, w, h, insets);
            const i: ViewInsets = insets;
            expect(b.left).toBeGreaterThanOrEqual((i.left ?? 0) - 0.5);
            expect(b.right).toBeLessThanOrEqual(w - (i.right ?? 0) + 0.5);
            expect(b.top).toBeGreaterThanOrEqual((i.top ?? 0) - 0.5);
            expect(b.bottom).toBeLessThanOrEqual(h - (i.bottom ?? 0) + 0.5);
            const fill = fillOf(b, w, h, i);
            expect(fill).toBeGreaterThanOrEqual(0.5);
            expect(fill).toBeLessThanOrEqual(0.72);
          }
      });
  }
});

describe('projectBoxRect (useSpecimenScreenRect source)', () => {
  it('matches the projected specimen bounds after a fit and contains every anchor point', () => {
    const { spec, root } = placed('procedural:insect?variant=ant');
    const [w, h] = [1920, 1080];
    const insets = { left: 300, bottom: 250 };
    const dir = DIRS[0]![1];
    const f = specimenBoxFit(root, ['node:thorax'], dir, { width: w, height: h, insets }, FOV)!;
    const cam = new PerspectiveCamera(FOV, w / h, 0.05, 500);
    cam.position.copy(f.target).addScaledVector(dir, f.distance);
    cam.lookAt(f.target);
    const off = insetViewOffset(insets);
    cam.setViewOffset(w, h, off.x, off.y, w, h);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const r = projectBoxRect(anchorBounds(root), cam, w, h)!;
    const b = project(root, ['node:thorax'], dir, w, h, insets);
    expect(Math.abs(r.left - b.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.bottom - b.bottom)).toBeLessThanOrEqual(1);
    for (const a of specimenAnchors(spec)) {
      const p = anchorBounds(root, [a]).getCenter(new Vector3()).project(cam);
      const x = ((p.x + 1) / 2) * w;
      const y = ((1 - p.y) / 2) * h;
      expect(x).toBeGreaterThanOrEqual(r.left - 1);
      expect(x).toBeLessThanOrEqual(r.right + 1);
      expect(y).toBeGreaterThanOrEqual(r.top - 1);
      expect(y).toBeLessThanOrEqual(r.bottom + 1);
    }
  });

  it('is null for an empty box or a box entirely behind the camera', () => {
    const cam = new PerspectiveCamera(FOV, 1, 0.05, 500);
    cam.position.set(0, 0, 10);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    expect(projectBoxRect(new Box3(), cam, 100, 100)).toBeNull();
    expect(projectBoxRect(new Box3(new Vector3(-1, -1, 20), new Vector3(1, 1, 22)), cam, 100, 100)).toBeNull();
  });
});

describe('anchor label points lie on their own part (lead QA: no dots in empty air)', () => {
  /** Distance from p to the nearest surface interval of `node`'s meshes along the camera ray (0 = inside). */
  function offGeometry(node: Object3D, eye0: Vector3, p: Vector3): number {
    // Rays through a sphere pole / exactly along a triangle edge can miss: also try tiny eye jitters.
    let best = Infinity;
    for (const j of [[0, 0, 0], [1e-3, 2e-3, -1.5e-3], [-2e-3, 1e-3, 2.5e-3]] as const)
      best = Math.min(best, offGeometryFrom(node, eye0.clone().add(new Vector3(...j)), p));
    return best;
  }
  function offGeometryFrom(node: Object3D, eye: Vector3, p: Vector3): number {
    const meshes: Object3D[] = [];
    node.traverse((o) => {
      if ((o as Mesh).isMesh) meshes.push(o);
    });
    const dir = p.clone().sub(eye);
    const t = dir.length();
    dir.normalize();
    // Entry from the camera side, exit from a ray cast back from far beyond (front faces only).
    const far = eye.clone().addScaledVector(dir, t + 100);
    const fwd = new Raycaster(eye, dir);
    const back = new Raycaster(far, dir.clone().negate());
    let best = Infinity;
    for (const m of meshes) {
      const enter = fwd.intersectObject(m, false)[0]?.distance;
      const exitFromFar = back.intersectObject(m, false)[0]?.distance;
      if (enter === undefined || exitFromFar === undefined) continue;
      const exit = t + 100 - exitFromFar;
      best = Math.min(best, t < enter ? enter - t : t > exit ? t - exit : 0);
    }
    return best;
  }

  for (const src of ['procedural:insect?variant=ant', 'procedural:spider', 'procedural:insect?variant=bee', ...NEW_SPECIMENS]) {
    it(`${src}: every anchor, every preset direction`, () => {
      const { spec, root } = placed(src);
      for (const [id, dir] of DIRS) {
        const f = specimenBoxFit(root, undefined, dir, { width: 1920, height: 1080 }, FOV)!;
        const eye = f.target.clone().addScaledVector(dir, f.distance);
        for (const a of specimenAnchors(spec)) {
          const p = anchorLabelPoint(root, a, eye)!;
          const node = root.getObjectByName(a.slice('node:'.length))!;
          expect(offGeometry(node, eye, p), `${a} from ${id}`).toBeLessThanOrEqual(0.1);
        }
      }
    });
  }

  it('regression: the old group centroid for node:antennae is in empty air (the QA dot)', () => {
    const { root } = placed('procedural:insect?variant=ant');
    const dir = DIRS[0]![1];
    const f = specimenBoxFit(root, undefined, dir, { width: 1920, height: 1080 }, FOV)!;
    const eye = f.target.clone().addScaledVector(dir, f.distance);
    const node = root.getObjectByName('antennae')!;
    expect(offGeometry(node, eye, anchorCentre(root, 'node:antennae')!)).toBeGreaterThan(0.1);
    expect(offGeometry(node, eye, anchorLabelPoint(root, 'node:antennae', eye)!)).toBeLessThanOrEqual(0.1);
  });

  it('group anchors pick the representative part nearer the camera', () => {
    const { root } = placed('procedural:insect?variant=ant');
    const owner = (a: string, eye: Vector3) => {
      const p = anchorLabelPoint(root, a, eye)!;
      let best = '';
      let bestD = Infinity;
      root.getObjectByName(a.slice(5))!.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const d = new Box3().setFromObject(o).distanceToPoint(p);
        if (d < bestD) {
          bestD = d;
          let n: Object3D | null = o;
          while (n && !/^(antenna|leg)-/.test(n.name)) n = n.parent;
          best = n?.name ?? o.name;
        }
      });
      return best;
    };
    const l = root.getObjectByName('leg-l2')!;
    // Camera far out on the ant's left side (direction of the left middle leg from the body axis).
    const lc = new Box3().setFromObject(l).getCenter(new Vector3());
    const sideL = lc.clone().setY(1).multiplyScalar(10);
    expect(owner('node:legs', sideL)).toBe('leg-l2');
    expect(owner('node:antennae', sideL)).toBe('antenna-l');
    const sideR = sideL.clone().setX(-sideL.x).setZ(-sideL.z);
    expect(owner('node:legs', sideR)).toBe('leg-r2');
    expect(owner('node:antennae', sideR)).toBe('antenna-r');
  });
});
