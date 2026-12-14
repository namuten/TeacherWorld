import type { CameraControls } from '@react-three/drei';
import { useGLTF } from '@react-three/drei';
import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber';
import { Component, forwardRef, Suspense, useCallback, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box3, Sphere, Vector3, type Group, type Object3D } from 'three';
import { createCameraApi, type LastView } from '../camera-api';
import { CAMERA_PRESETS } from '../camera-presets';
import { createResizeRefit } from '../camera-utils';
import { qualityProfile, type ResolvedQuality } from '../quality';
import { QualityGovernor } from '../QualityGovernor';
import { cameraKeyBindings } from '../scene-keys';
import { watchContextLoss } from '../context-loss';
import { hasWebGL } from '../webgl';
import { WorkspaceApiContext, type AnchorScreen } from '../workspace-context';
import { WorkspaceScene } from '../WorkspaceScene';
import { anchorBounds, anchorLabelPoint, applyHighlights, projectBoxRect, insetViewOffset, missingAnchors, specimenBoxFit, specimenFocusSphere, specimenRestOffset, type ViewInsets } from './specimen-anchors';
import { buildSpecimen } from './specimen-geometry';
import { parseSpecimenSrc, specimenBackdrop } from './specimen-src';
import type { SpecimenApi, SpecimenEvent, SpecimenWorkspaceProps } from './types';

const FOV = 40;
/**
 * Default framing for both specimens: the profile shows the legs on the thorax (A03 option a).
 * In the workspace the head faces +Z (the `front` preset is head-on; `top` shows the body parts).
 */
const DEFAULT_PRESET = 'side-left';

/** GLB path (future licensed models): loaded with drei, node names = anchors. */
function GlbModel({ src, onObject }: { readonly src: string; readonly onObject: (o: Object3D) => void }) {
  const gltf = useGLTF(src);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf]);
  useEffect(() => onObject(scene), [scene, onObject]);
  return <primitive object={scene} />;
}

class LoadBoundary extends Component<{ readonly onError: (e: unknown) => void; readonly children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(e: unknown) {
    this.props.onError(e);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Neutral placeholder shown for an unknown / failed specimen. */
function Placeholder() {
  return (
    <mesh name="specimen-placeholder" position={[0, 0.75, 0]}>
      <boxGeometry args={[1.5, 1.5, 1.5]} />
      <meshStandardMaterial color="#c5ccd6" />
    </mesh>
  );
}

const _v = new Vector3();
const _eye = new Vector3();

/** Shifts the projection centre into the canvas area not covered by UI (`viewInsets`). */
function ViewOffset({ insets }: { readonly insets: ViewInsets | undefined }) {
  const { camera, size, invalidate } = useThree();
  const key = `${insets?.top ?? 0},${insets?.right ?? 0},${insets?.bottom ?? 0},${insets?.left ?? 0}`;
  useEffect(() => {
    if (!('setViewOffset' in camera)) return;
    const { x, y } = insetViewOffset(insets);
    if (x === 0 && y === 0) camera.clearViewOffset();
    else camera.setViewOffset(size.width, size.height, x, y, size.width, size.height);
    camera.updateProjectionMatrix();
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the inset values
  }, [camera, size.width, size.height, key, invalidate]);
  return null;
}

/** Projects requested `node:` anchors to screen space for DOM hotspot labels. */
function SpecimenAnchorProjector({ object }: { readonly object: () => Object3D | null }) {
  const store = useContext(WorkspaceApiContext)?.anchors;
  const { camera, size } = useThree();
  useFrame(() => {
    const root = object();
    if (!store || !root) return;
    const { requested, positions, rectRequested, specimenRect } = store.getState();
    if (rectRequested > 0) {
      const r = projectBoxRect(anchorBounds(root), camera, size.width, size.height);
      const o = specimenRect;
      if (!r !== !o || (r && o && (r.left !== o.left || r.top !== o.top || r.right !== o.right || r.bottom !== o.bottom))) store.setState({ specimenRect: r });
    }
    const ids = Object.keys(requested);
    if (!ids.length) return;
    const next: Record<string, AnchorScreen> = {};
    let changed = false;
    for (const id of ids) {
      if (!anchorLabelPoint(root, id, camera.getWorldPosition(_eye), _v)) continue;
      _v.project(camera);
      const s = { x: Math.round(((_v.x + 1) / 2) * size.width), y: Math.round(((1 - _v.y) / 2) * size.height), visible: _v.z < 1 && Math.abs(_v.x) <= 1 && Math.abs(_v.y) <= 1 };
      next[id] = s;
      const old = positions[id];
      if (!old || old.x !== s.x || old.y !== s.y || old.visible !== s.visible) changed = true;
    }
    if (changed || Object.keys(next).length !== Object.keys(positions).length) store.setState({ positions: next });
  });
  return null;
}

/**
 * Specimen observe workspace (A01-11, capability `specimenObserve`). Renders a procedural specimen
 * (`procedural:insect?variant=ant`, `procedural:spider`) or a GLB, with `node:<name>` hotspot
 * anchors, camera presets / focus-on-hotspot and the Stage 4 quality profile. Loads no assembly
 * engine, interaction layer or gsap. Lazy chunk.
 */
const SpecimenWorkspace = forwardRef<SpecimenApi, SpecimenWorkspaceProps>(function SpecimenWorkspace(
  { model, anchors, highlights, viewInsets, quality = 'auto', reducedMotion = false, contrast = 'normal', onEvent, registerKeys, className },
  ref,
) {
  const [webgl] = useState(() => hasWebGL());
  const controls = useRef<CameraControls>(null);
  const root = useRef<RootState | null>(null);
  const holder = useRef<Group>(null);
  const onEventRef = useRef(onEvent);
  const lastView = useRef<LastView>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const insetsRef = useRef<ViewInsets | undefined>(viewInsets);
  const [loaded, setLoaded] = useState<Object3D | null>(null);
  const [failed, setFailed] = useState(false);
  const [autoDrop, setAutoDrop] = useState<{ quality: ResolvedQuality; fps: number } | null>(null);
  const resolved: ResolvedQuality = quality === 'auto' ? (autoDrop?.quality ?? 'high') : quality;
  const profile = qualityProfile(resolved);
  const animate = !reducedMotion;

  useEffect(() => {
    onEventRef.current = onEvent;
    insetsRef.current = viewInsets;
  }, [onEvent, viewInsets]);
  const emit = useCallback((e: SpecimenEvent) => onEventRef.current?.(e), []);
  const invalidate = useCallback(() => root.current?.invalidate(), []);

  const spec = useMemo(() => parseSpecimenSrc(model.src), [model.src]);
  // Fish float in water (no floor, grid or shadow); every other specimen rests on the work plane.
  const backdrop = specimenBackdrop(spec);
  const procedural = useMemo(() => buildSpecimen(spec), [spec]);
  const object = useCallback(() => procedural ?? loaded, [procedural, loaded]);

  useEffect(() => {
    if (!webgl) emit({ type: 'webglUnavailable' });
  }, [webgl, emit]);
  // Context loss (A01-12): overlay events, redraw on restore, fallback if never restored.
  useEffect(() => {
    const canvas = root.current?.gl.domElement;
    if (!ready || !canvas) return;
    return watchContextLoss(canvas, {
      onLost: () => emit({ type: 'webglContextLost' }),
      onRestored: () => emit({ type: 'webglContextRestored' }),
      onGiveUp: () => emit({ type: 'webglUnavailable' }),
      invalidate: () => root.current?.invalidate(),
    });
  }, [ready, emit]);
  useEffect(() => {
    if (spec.kind === 'unknown') emit({ type: 'loadError', message: spec.reason });
  }, [spec, emit]);
  useEffect(() => {
    emit({ type: 'qualityResolved', setting: quality, quality: resolved, ...(autoDrop ? { fps: autoDrop.fps } : {}) });
  }, [emit, quality, resolved, autoDrop]);

  // Rest the specimen on the floor (lowest point at y = 0), or float it (water), centred in X/Z.
  useEffect(() => {
    const g = holder.current;
    const o = object();
    if (!g || !o) return;
    g.position.set(0, 0, 0);
    g.updateWorldMatrix(true, true);
    specimenRestOffset(new Box3().setFromObject(o), backdrop, g.position);
    invalidate();
  }, [object, ready, invalidate, backdrop]);

  // Content check: hotspot anchors the specimen does not provide.
  const anchorKey = (anchors ?? []).join('|');
  useEffect(() => {
    const o = object();
    if (!o || !anchors?.length) return;
    const missing = missingAnchors(o, anchors);
    if (missing.length) emit({ type: 'anchorsMissing', anchors: missing });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the anchor list contents
  }, [object, anchorKey, emit]);

  const api = useMemo<SpecimenApi>(() => {
    // Whole specimen always in frame, biased toward the focused part, fitted to the free area.
    const sphereOf = (ids?: readonly string[]) => {
      const o = object();
      const size = root.current?.size ?? { width: 1, height: 1 };
      return (o && specimenFocusSphere(o, ids, { width: size.width, height: size.height, insets: insetsRef.current })) ?? new Sphere(new Vector3(0, 1, 0), 3);
    };
    return {
      // The accessors below read refs lazily, only when a camera call runs (handlers / effects).
      // eslint-disable-next-line react-hooks/refs
      camera: createCameraApi({
        controls: () => controls.current,
        invalidate,
        animate,
        fovDeg: FOV,
        aspect: () => {
          const s = root.current?.size;
          return s && s.height > 0 ? s.width / s.height : 1;
        },
        sphereOf,
        // Exact box fit along the view direction: 55–70% of the free area (lead follow-up).
        fitView: (ids, back) => {
          const o = object();
          const size = root.current?.size;
          if (!o || !size) return null;
          return specimenBoxFit(o, ids, back, { width: size.width, height: size.height, insets: insetsRef.current }, FOV);
        },
        // A single anchor or a list; only anchors the specimen provides are framed.
        focusSet: (target) => {
          const o = object();
          const list = typeof target === 'string' ? [target] : [...target];
          return o ? list.filter((a) => !missingAnchors(o, [a]).length) : [];
        },
        stepPreset: () => DEFAULT_PRESET,
        setLastView: (v) => {
          lastView.current = v;
        },
      }),
      highlight(list) {
        const o = object();
        if (o) applyHighlights(o, list);
        invalidate();
      },
      clearHighlights() {
        const o = object();
        if (o) applyHighlights(o, []);
        invalidate();
      },
      screenshot() {
        const s = root.current;
        if (!s) return Promise.reject(new Error('workspace not ready'));
        s.gl.render(s.scene, s.camera);
        return new Promise<Blob>((resolve, reject) => s.gl.domElement.toBlob((b) => (b ? resolve(b) : reject(new Error('screenshot failed'))), 'image/png'));
      },
    };
  }, [animate, invalidate, object]);

  useImperativeHandle(ref, () => api, [api]);

  useEffect(() => {
    if (!registerKeys) return;
    return registerKeys(cameraKeyBindings(api.camera));
  }, [registerKeys, api]);

  const hasObject = !!object();
  useEffect(() => {
    if (ready && hasObject) api.camera.setPreset(DEFAULT_PRESET);
  }, [ready, hasObject, api]);

  const highlightKey = (highlights ?? []).join('|');
  useEffect(() => {
    if (!ready || !hasObject) return;
    if (highlights?.length) api.highlight(highlights);
    else api.clearHighlights();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the highlight list contents
  }, [ready, hasObject, highlightKey, api]);

  // Resize refit, as in the assembly workspace (A01-10).
  useEffect(() => {
    const el = containerRef.current;
    if (!ready || !el || typeof ResizeObserver === 'undefined') return;
    let orbiting = false;
    const cc = controls.current;
    const start = () => {
      orbiting = true;
      lastView.current = null;
    };
    const end = () => {
      orbiting = false;
    };
    cc?.addEventListener('controlstart', start);
    cc?.addEventListener('controlend', end);
    const refit = createResizeRefit(
      () => {
        const v = lastView.current;
        if (!v) return;
        if ('preset' in v) api.camera.setPreset(v.preset);
        else api.camera.focus(v.focus);
      },
      () => orbiting,
    );
    const ro = new ResizeObserver(() => refit.resized());
    ro.observe(el);
    return () => {
      ro.disconnect();
      refit.dispose();
      cc?.removeEventListener('controlstart', start);
      cc?.removeEventListener('controlend', end);
    };
  }, [ready, api]);

  const isAnimating = useCallback(() => !!controls.current?.active, []);
  const onAutoResolve = useCallback((q: ResolvedQuality, fps: number) => setAutoDrop({ quality: q, fps }), [setAutoDrop]);
  const onGlb = useCallback((o: Object3D) => setLoaded(o), [setLoaded]);
  const onGlbError = useCallback(
    (e: unknown) => {
      setFailed(true);
      emit({ type: 'loadError', message: e instanceof Error ? e.message : String(e) });
    },
    [emit, setFailed],
  );

  if (!webgl) return <div className={className} data-testid="specimen-workspace" data-webgl="unavailable" />;

  return (
    <div ref={containerRef} className={className} data-testid="specimen-workspace" data-specimen={spec.kind} data-backdrop={backdrop} style={{ touchAction: 'none' }}>
      <Canvas
        frameloop="demand"
        dpr={profile.dpr as number | [number, number]}
        shadows={profile.shadows}
        camera={{ fov: FOV, near: 0.05, far: 200, position: [...CAMERA_PRESETS[DEFAULT_PRESET].position] }}
        gl={{ antialias: profile.antialias, preserveDrawingBuffer: false }}
        onCreated={(state) => {
          root.current = state;
          setReady(true);
          emit({ type: 'ready' });
        }}
      >
        <WorkspaceScene controlsRef={controls} contrast={contrast} backdrop={backdrop} shadows={profile.shadows} shadowMapSize={profile.shadowMapSize} />
        {quality === 'auto' && !autoDrop && <QualityGovernor onResolve={onAutoResolve} isAnimating={isAnimating} />}
        <group ref={holder} name="specimen-holder">
          {/* Specimens are built head toward +X; turn them to face the `front` camera (+Z) so the
              side-left / side-right presets show the profile (legs on the thorax). */}
          <group rotation={[0, -Math.PI / 2, 0]}>{procedural && <primitive object={procedural} />}</group>
          {spec.kind === 'glb' && !failed && (
            <LoadBoundary onError={onGlbError}>
              <Suspense fallback={null}>
                <GlbModel src={spec.src} onObject={onGlb} />
              </Suspense>
            </LoadBoundary>
          )}
          {(spec.kind === 'unknown' || failed) && <Placeholder />}
        </group>
        <SpecimenAnchorProjector object={object} />
        <ViewOffset insets={viewInsets} />
      </Canvas>
    </div>
  );
});

export default SpecimenWorkspace;
