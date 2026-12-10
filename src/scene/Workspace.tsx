import type { CameraControls } from '@react-three/drei';
import { Canvas, type RootState } from '@react-three/fiber';
import { forwardRef, useCallback, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { Group, Object3D} from 'three';
import { Sphere, Vector3 } from 'three';
import type { InstanceId, PartId } from '@/contracts';
import { assemblyBounds } from '@/engine';
import { SimVisuals } from './SimVisuals';
import { Assembly, type TweenMap } from './Assembly';
import { CAMERA_PRESETS } from './camera-presets';
import { createCameraApi, type LastView } from './camera-api';
import { createResizeRefit, FOCUS_MIN_RADIUS, focusIds } from './camera-utils';
import { qualityProfile, type ResolvedQuality } from './quality';
import { QualityGovernor } from './QualityGovernor';
import { Interaction } from './Interaction';
import { AnchorProjector } from './anchors';
import { sceneKeyBindings } from './scene-keys';
import { createSceneStore } from './scene-store';
import { playScript } from './script-player';
import type { PlacementOptions, ScriptPlayback, WorkspaceApi, WorkspaceEvent, WorkspaceProps } from './types';
import { watchContextLoss } from './context-loss';
import { hasWebGL } from './webgl';

/** camera-controls `ACTION.NONE` (transitive dependency; the value is part of its public API). */
const ACTION_NONE = 0;
import { WorkspaceApiContext } from './workspace-context';
import { WorkspaceScene } from './WorkspaceScene';

const DONE_PLAYBACK: ScriptPlayback = { done: Promise.resolve(), pause() {}, resume() {}, skipToEnd() {}, cancel() {} };
const FOV = 40;

/** Quarter turn about a world axis, composed onto a quaternion tuple. */
function quarter(rotation: readonly [number, number, number, number] | readonly number[], axis: 'x' | 'y', dir: 1 | -1) {
  const h = (dir * Math.PI) / 4;
  const q: [number, number, number, number] = axis === 'x' ? [Math.sin(h), 0, 0, Math.cos(h)] : [0, Math.sin(h), 0, Math.cos(h)];
  const [ax, ay, az, aw] = q;
  const [bx, by, bz, bw] = rotation as [number, number, number, number];
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz] as const;
}

/**
 * 3D workspace (architecture §5). Lazy chunk. Renders the engine's assembly, pointer interaction
 * (mouse = touch), snap ghost, solution playback (GSAP), simulation animation, camera presets.
 */
const Workspace = forwardRef<WorkspaceApi, WorkspaceProps>(function Workspace(
  { engine, simulation, step, interaction, quality = 'auto', reducedMotion = false, contrast = 'normal', onEvent, registerKeys, className },
  ref,
) {
  const [webgl] = useState(() => hasWebGL());
  const controls = useRef<CameraControls>(null);
  /** Last programmatic framing (preset / focus): re-applied after a resize; cleared by user orbit / zoom. */
  const lastView = useRef<LastView>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const root = useRef<RootState | null>(null);
  const rootGroup = useRef<Group>(null);
  const onEventRef = useRef(onEvent);
  const slot = useContext(WorkspaceApiContext);
  const animate = !reducedMotion;
  const [sceneStore] = useState(createSceneStore);
  const [objects] = useState(() => new Map<InstanceId, Object3D>());
  const [tweens] = useState<TweenMap>(() => new Map());
  const stepRef = useRef(step);
  const [ready, setReady] = useState(false);
  // Auto quality: high until measured too slow; never steps back up in a session.
  const [autoDrop, setAutoDrop] = useState<{ quality: ResolvedQuality; fps: number } | null>(null);
  const resolved: ResolvedQuality = quality === 'auto' ? (autoDrop?.quality ?? 'high') : quality;
  const profile = qualityProfile(resolved);

  useEffect(() => {
    onEventRef.current = onEvent;
    stepRef.current = step;
  }, [onEvent, step]);

  const emit = useCallback((e: WorkspaceEvent) => onEventRef.current?.(e), []);
  const invalidate = useCallback(() => root.current?.invalidate(), []);
  // Part press / drag: suspend single-pointer orbit only (not `enabled = false`, which makes the
  // controls ignore pointers, so a second finger could never pinch — QA S6 #6).
  const orbitSaved = useRef<{ left: number; one: number } | null>(null);
  const setOrbitSuspended = useCallback((on: boolean) => {
    const cc = controls.current;
    if (!cc) return;
    if (on) {
      orbitSaved.current ??= { left: cc.mouseButtons.left, one: cc.touches.one };
      cc.mouseButtons.left = ACTION_NONE;
      cc.touches.one = ACTION_NONE;
    } else if (orbitSaved.current) {
      cc.mouseButtons.left = orbitSaved.current.left as typeof cc.mouseButtons.left;
      cc.touches.one = orbitSaved.current.one as typeof cc.touches.one;
      orbitSaved.current = null;
    }
  }, []);

  // Known animation (sim running, solution tween, camera transition / drag): long frame gaps = slow.
  const isAnimating = useCallback(
    () => simulation?.status === 'running' || [...tweens.values()].some((tw) => tw.progress.p < 1) || !!controls.current?.active,
    [simulation, tweens],
  );
  const onAutoResolve = useCallback((q: ResolvedQuality, fps: number) => setAutoDrop({ quality: q, fps }), []);
  useEffect(() => {
    emit({ type: 'qualityResolved', setting: quality, quality: resolved, ...(autoDrop ? { fps: autoDrop.fps } : {}) });
  }, [emit, quality, resolved, autoDrop]);

  useEffect(() => {
    if (!webgl) emit({ type: 'webglUnavailable' });
  }, [webgl, emit]);

  // Keep the assembly resting on the table (lowest point at y = 0). Applied on mount, when the
  // root group attaches (the R3F tree mounts after this component's effects) and on every change.
  const liftRoot = useCallback(() => {
    const g = rootGroup.current;
    if (!g || sceneStore.getState().dragging) return;
    const b = assemblyBounds(engine.store.getState().assembly, engine.catalog);
    g.position.y = b ? Math.max(0, -b.min[1]) : 0;
    // The assembly root adds the simulation's rootOffset[1] on top of this each frame.
    g.userData['floorLift'] = g.position.y;
    invalidate();
  }, [engine, sceneStore, invalidate]);
  const rootGroupRef = useCallback(
    (g: Group | null) => {
      rootGroup.current = g;
      liftRoot();
    },
    [liftRoot],
  );

  // Engine → workspace events.
  useEffect(() => {
    liftRoot();
    const offs = [
      engine.on('connected', (e) => emit({ type: 'connectionMade', connectionId: e.connection.id })),
      engine.store.subscribe((s, prev) => {
        if (s.assembly === prev.assembly) return;
        liftRoot();
        const sel = sceneStore.getState().selection;
        if (sel && !s.assembly.instances[sel]) {
          sceneStore.setState({ selection: null });
          emit({ type: 'selectionChanged', instanceId: null });
        }
        invalidate();
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [engine, emit, invalidate, sceneStore, liftRoot]);

  useEffect(() => {
    if (!simulation) return;
    return simulation.on('status', (state) => {
      emit({ type: 'simState', state });
      invalidate();
    });
  }, [simulation, emit, invalidate]);

  const api = useMemo<WorkspaceApi>(() => {
    const bounds = (ids?: readonly InstanceId[]) => assemblyBounds(engine.store.getState().assembly, engine.catalog, ids);
    const lift = () => rootGroup.current?.position.y ?? 0;
    const sphereOf = (ids?: readonly InstanceId[]) => {
      const b = bounds(ids);
      if (!b) return new Sphere(new Vector3(0, 0.5, 0), 6);
      const min = new Vector3(...b.min);
      const max = new Vector3(...b.max);
      const s = new Sphere(min.clone().add(max).multiplyScalar(0.5), Math.max(FOCUS_MIN_RADIUS, min.distanceTo(max) / 2));
      s.center.y += lift();
      return s;
    };
    const anchorIds = (anchors: readonly string[]) => [...new Set(anchors.map((a) => a.split('.')[0]!))].filter((id) => engine.store.getState().assembly.instances[id]);
    const select = (id: InstanceId | null) => {
      sceneStore.setState({ selection: id });
      emit({ type: 'selectionChanged', instanceId: id });
      invalidate();
    };
    const userDispatch = (cmd: Parameters<typeof engine.dispatch>[0]) => {
      const r = engine.dispatch(cmd, { source: 'user' });
      if (!r.ok) emit({ type: 'invalidAction', reason: r.reason });
      return r;
    };
    return {
      resetToStepStart() {
        const start = stepRef.current?.start;
        if (start) engine.dispatch({ type: 'loadAssembly', assembly: start }, { source: 'teacher' });
      },
      playSolution(opts) {
        const s = stepRef.current;
        if (!s?.solution?.length) return DONE_PLAYBACK;
        return playScript({ engine, ...(s.start ? { start: s.start } : {}), solution: s.solution, tweens, invalidate, speed: opts?.speed ?? 1, reducedMotion: !animate });
      },
      showGhost(on) {
        sceneStore.setState({ showTarget: on });
        invalidate();
      },
      beginPlacement(partId: PartId, opts?: PlacementOptions) {
        if (interaction !== 'full') return;
        if (opts?.clientX !== undefined && opts.clientY !== undefined) {
          sceneStore.setState({ pointerHint: { x: opts.clientX, y: opts.clientY, touch: opts.pointerType === 'touch' } });
        }
        const hadSelection = sceneStore.getState().selection !== null;
        sceneStore.setState({
          placement: { partId, rotation: [0, 0, 0, 1], ...(opts?.pointerId !== undefined ? { pointerId: opts.pointerId } : {}) },
          selection: null,
        });
        // QA S2 final: the part toolbar must hide when placement clears the selection.
        if (hadSelection) emit({ type: 'selectionChanged', instanceId: null });
        emit({ type: 'placementChanged', partId });
      },
      cancelPlacement() {
        if (!sceneStore.getState().placement) return;
        sceneStore.setState({ placement: null, preview: null });
        emit({ type: 'placementChanged', partId: null });
        invalidate();
      },
      rotateSelection(axis, dir) {
        const s = sceneStore.getState();
        if (s.placement) {
          sceneStore.setState({ placement: { ...s.placement, rotation: quarter(s.placement.rotation, axis, dir) } });
        } else if (s.selection) userDispatch({ type: 'rotatePart', instanceId: s.selection, axis, quarterTurns: dir });
      },
      detachSelection() {
        const id = sceneStore.getState().selection;
        if (id) userDispatch({ type: 'detachPart', instanceId: id });
      },
      deleteSelection() {
        const id = sceneStore.getState().selection;
        if (id) userDispatch({ type: 'removePart', instanceId: id });
      },
      select,
      camera: createCameraApi({
        controls: () => controls.current,
        invalidate,
        animate,
        fovDeg: FOV,
        sphereOf,
        // An instance id → that part + its one-hop neighbours; anchors → the parts named.
        focusSet: (target) => (typeof target === 'string' ? focusIds(engine.store.getState().assembly, [target]) : anchorIds(target)),
        stepPreset: () => stepRef.current?.cameraPreset,
        setLastView: (v) => {
          lastView.current = v;
        },
      }),
      highlight(anchors, style = 'pulse') {
        sceneStore.setState({ highlights: anchorIds(anchors), highlightStyle: style });
        invalidate();
      },
      clearHighlights() {
        sceneStore.setState({ highlights: [] });
        invalidate();
      },
      screenshot() {
        const s = root.current;
        if (!s) return Promise.reject(new Error('workspace not ready'));
        s.gl.render(s.scene, s.camera);
        return new Promise<Blob>((resolve, reject) => {
          s.gl.domElement.toBlob((b) => (b ? resolve(b) : reject(new Error('screenshot failed'))), 'image/png');
        });
      },
    };
  }, [animate, engine, emit, interaction, invalidate, sceneStore, tweens]);

  useImperativeHandle(ref, () => api, [api]);

  const setSlotApi = slot?.setApi;
  useEffect(() => {
    if (!ready || !setSlotApi) return;
    setSlotApi(api);
    return () => setSlotApi(null);
  }, [ready, api, setSlotApi]);

  useEffect(() => {
    if (!registerKeys || interaction === 'locked') return;
    return registerKeys(sceneKeyBindings(engine, api, interaction));
  }, [registerKeys, interaction, engine, api]);

  useEffect(() => {
    if (interaction !== 'full') api.cancelPlacement();
  }, [interaction, api]);

  // Full-bleed resize (A01-10): R3F keeps the aspect (no stretching); after the size settles
  // (debounced) the last preset / focus framing is re-fitted (animated unless reduced motion), unless the user has
  // orbited or zoomed since (their view wins) or is orbiting right now.
  useEffect(() => {
    const el = containerRef.current;
    if (!ready || !el || typeof ResizeObserver === 'undefined') return;
    let orbiting = false;
    const cc = controls.current;
    const start = () => {
      // A part press also starts a (suspended, no-op) control gesture: not a user orbit.
      if (orbitSaved.current) return;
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

  const preset = step?.cameraPreset;
  useEffect(() => {
    if (ready) api.camera.setPreset(preset ?? 'overview');
  }, [ready, preset, api]);

  const highlights = step?.highlights;
  useEffect(() => {
    if (!ready) return;
    if (highlights?.length) api.highlight(highlights);
    else api.clearHighlights();
  }, [ready, highlights, api]);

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

  if (!webgl) return <div className={className} data-testid="workspace" data-webgl="unavailable" />;

  return (
    <div ref={containerRef} className={className} data-testid="workspace" data-interaction={interaction} style={{ touchAction: 'none' }}>
      <Canvas
        frameloop="demand"
        dpr={profile.dpr as number | [number, number]}
        shadows={profile.shadows}
        camera={{ fov: FOV, near: 0.1, far: 300, position: [...CAMERA_PRESETS.overview.position] }}
        gl={{ antialias: profile.antialias, preserveDrawingBuffer: false }}
        onCreated={(state) => {
          root.current = state;
          setReady(true);
          emit({ type: 'ready' });
        }}
      >
        <WorkspaceScene controlsRef={controls} controlsEnabled={interaction !== 'locked'} contrast={contrast} shadows={profile.shadows} shadowMapSize={profile.shadowMapSize} />
        {quality === 'auto' && !autoDrop && <QualityGovernor onResolve={onAutoResolve} isAnimating={isAnimating} />}
        <group ref={rootGroupRef} name="assembly-root">
          <Assembly
            engine={engine}
            {...(simulation ? { simulation } : {})}
            sceneStore={sceneStore}
            tweens={tweens}
            objects={objects}
            rootRef={rootGroup}
            {...(step?.end ? { target: step.end } : {})}
          />
          <SimVisuals {...(simulation ? { simulation } : {})} />
          <Interaction
            engine={engine}
            sceneStore={sceneStore}
            objects={objects}
            rootRef={rootGroup}
            enabled={interaction === 'full'}
            setOrbitSuspended={setOrbitSuspended}
            emit={emit}
          />
        </group>
        <AnchorProjector engine={engine} rootRef={rootGroup} />
      </Canvas>
    </div>
  );
});

export default Workspace;
