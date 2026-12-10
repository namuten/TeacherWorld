import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import type { Group, Object3D } from 'three';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { useStore } from 'zustand';
import type { EngineCommand, InstanceId, Pose, PortRef, SnapResult } from '@/contracts';
import { SNAP_RADIUS_MOUSE, SNAP_RADIUS_TOUCH, type AssemblyEngine } from '@/engine';
import type { SceneStore } from './scene-store';
import type { WorkspaceEvent } from './types';

import { attachMarkers, clusterPoses } from './interaction-utils';

const DRAG_THRESHOLD_PX = 6;

/** A press / drag of a placed part (its rigid cluster), owned by one pointer. */
interface PartDrag {
  readonly pointerId: number;
  readonly id: InstanceId;
  readonly ids: InstanceId[];
  readonly startX: number;
  readonly startY: number;
  readonly grabY: number;
  readonly offset: Vector3;
  moved: boolean;
  pose: Pose | null;
}

export interface InteractionProps {
  readonly engine: AssemblyEngine;
  readonly sceneStore: SceneStore;
  readonly objects: Map<InstanceId, Object3D>;
  readonly rootRef: RefObject<Group | null>;
  readonly enabled: boolean;
  /**
   * Suspends single-pointer orbit while a part is pressed or dragged. The camera stays enabled, so it
   * still tracks every pointer and a second finger turns the gesture into a pinch (QA S6 #6).
   */
  readonly setOrbitSuspended: (on: boolean) => void;
  readonly emit: (e: WorkspaceEvent) => void;
}

/**
 * Pointer-event interaction (mouse = touch): tray placement with snap ghost and tap-to-attach
 * markers, drag of placed clusters on a horizontal plane, selection. Window-level listeners so a
 * drag that starts on the DOM tray continues over the canvas.
 */
export function Interaction({ engine, sceneStore, objects, rootRef, enabled, setOrbitSuspended, emit }: InteractionProps) {
  const { camera, gl, invalidate } = useThree();
  const placement = useStore(sceneStore, (s) => s.placement);
  const revision = useStore(engine.store, (s) => s.revision);
  const markersRef = useRef<Group>(null);
  const markers = useMemo(() => (placement ? attachMarkers(engine, placement.partId) : []), [placement, engine, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx = useRef({
    raycaster: new Raycaster(),
    ndc: new Vector2(),
    lastPointer: null as { x: number; y: number; touch: boolean } | null,
    /** Tap-to-place: pointer that went down on the canvas while placing (only its pointerup commits). */
    placeDown: null as number | null,
    snap: null as SnapResult | null,
    drag: null as PartDrag | null,
  });

  useEffect(() => {
    const el = gl.domElement;
    const c = ctx.current;
    const rootY = () => rootRef.current?.position.y ?? 0;
    const rootOff = () => rootRef.current?.position ?? new Vector3();

    const ray = (x: number, y: number): boolean => {
      const r = el.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
      c.ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      c.raycaster.setFromCamera(c.ndc, camera);
      return true;
    };
    const planeHit = (y: number) => {
      const p = new Vector3();
      return c.raycaster.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -(y + rootY())), p) ? p.sub(rootOff()) : null;
    };

    /** Candidate tray pose under the pointer: marker > part surface > table plane. */
    const placementPose = (): { pose: Pose; target?: PortRef } | null => {
      const s = sceneStore.getState();
      if (!s.placement) return null;
      const markerHits = markersRef.current ? c.raycaster.intersectObjects(markersRef.current.children, false) : [];
      let p: Vector3 | null;
      let target: PortRef | undefined;
      if (markerHits[0]) {
        p = markerHits[0].object.position.clone();
        target = markerHits[0].object.userData['port'] as PortRef | undefined;
      } else {
        const hit = c.raycaster.intersectObjects([...objects.values()], false)[0];
        if (hit?.face) p = hit.point.clone().add(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).multiplyScalar(0.6)).sub(rootOff());
        else p = planeHit(0.5);
      }
      if (!p) return null;
      const pose: Pose = { position: [p.x, p.y, p.z], rotation: s.placement.rotation };
      return target ? { pose, target } : { pose };
    };

    const updatePlacement = (touch: boolean) => {
      const s = sceneStore.getState();
      const picked = placementPose();
      if (!s.placement || !picked) {
        sceneStore.setState({ preview: null });
        c.snap = null;
        return;
      }
      const radius = touch || markersRef.current?.children.length ? SNAP_RADIUS_TOUCH : SNAP_RADIUS_MOUSE;
      const { pose, target } = picked;
      // A marker is an explicit choice: snap to that port regardless of distance (QA S2 final).
      const snap = engine.querySnap({ moving: { partId: s.placement.partId }, pose, radius, ...(target ? { target } : {}) });
      c.snap = snap;
      const status = snap ? 'snap' : engine.checkCollision({ moving: { partId: s.placement.partId }, pose }) ? 'blocked' : 'free';
      sceneStore.setState({ preview: { parts: [{ id: '__placement__', partId: s.placement.partId, pose: snap?.pose ?? pose }], status } });
      invalidate();
    };

    const updateDrag = (d: PartDrag, touch: boolean) => {
      const hit = planeHit(d.grabY);
      if (!hit) return;
      const inst = engine.store.getState().assembly.instances[d.id]!;
      const pose: Pose = { position: [hit.x + d.offset.x, d.grabY + d.offset.y, hit.z + d.offset.z], rotation: inst.pose.rotation };
      const q = { moving: { instanceIds: [d.id] }, pose, radius: touch ? SNAP_RADIUS_TOUCH : SNAP_RADIUS_MOUSE };
      const snap = engine.querySnap(q);
      c.snap = snap;
      d.pose = snap?.pose ?? pose;
      const status = snap ? 'snap' : engine.checkCollision(q) ? 'blocked' : 'free';
      sceneStore.setState({ preview: { parts: clusterPoses(engine, d.ids, d.id, d.pose), status }, dragging: true });
      invalidate();
    };

    const dispatch = (cmd: EngineCommand) => {
      const r = engine.dispatch(cmd, { source: 'user' });
      if (!r.ok) emit({ type: 'invalidAction', reason: r.reason });
      return r;
    };

    const commitPlacement = () => {
      const s = sceneStore.getState();
      if (!s.placement || !s.preview) return;
      const partId = s.placement.partId;
      const pose = s.preview.parts[0]!.pose;
      if (s.preview.status === 'blocked') {
        emit({ type: 'invalidAction', reason: 'collision' });
        return;
      }
      const r = c.snap ? dispatch({ type: 'placeAndConnect', partId, snap: c.snap }) : dispatch({ type: 'addPart', partId, pose });
      if (r.ok && r.created?.[0]) {
        emit({ type: 'partPlaced', partId, instanceId: r.created[0] });
        sceneStore.setState({ placement: null, preview: null, selection: r.created[0] });
        emit({ type: 'placementChanged', partId: null });
        emit({ type: 'selectionChanged', instanceId: r.created[0] });
      }
    };

    /** Commits a finished drag. Takes the record explicitly: `c.drag` is already cleared (QA S6 recheck). */
    const commitDrag = (d: PartDrag) => {
      const snap = c.snap;
      c.snap = null;
      const status = sceneStore.getState().preview?.status;
      // Clear `dragging` before dispatching so the workspace re-lifts the root on commit.
      sceneStore.setState({ preview: null, dragging: false });
      if (status === 'blocked' || !d.pose) emit({ type: 'invalidAction', reason: 'collision' });
      else {
        const ends = (e: PortRef | { tray: string }) => e as PortRef;
        const cmds: EngineCommand[] = [{ type: 'movePart', instanceId: d.id, pose: d.pose }];
        if (snap) for (const p of [snap.primary, ...snap.extra]) cmds.push({ type: 'connect', male: ends(p.male), female: ends(p.female), axialOffset: p.axialOffset });
        dispatch(cmds.length === 1 ? cmds[0]! : { type: 'transaction', label: 'move', commands: cmds });
      }
    };

    /** A drag hand-off placement only follows its own pointer. */
    const otherPointer = (e: PointerEvent) => {
      const id = sceneStore.getState().placement?.pointerId;
      return id !== undefined && e.pointerId !== id;
    };

    const onMove = (e: PointerEvent) => {
      if (otherPointer(e)) return;
      c.lastPointer = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
      if (sceneStore.getState().placement) {
        if (ray(e.clientX, e.clientY)) updatePlacement(e.pointerType === 'touch');
        else if (sceneStore.getState().preview) sceneStore.setState({ preview: null });
        return;
      }
      const d = c.drag;
      if (!d || e.pointerId !== d.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return;
      d.moved = true;
      if (ray(e.clientX, e.clientY)) updateDrag(d, e.pointerType === 'touch');
    };

    const onUp = (e: PointerEvent) => {
      const placing = sceneStore.getState().placement;
      if (placing) {
        if (otherPointer(e)) return;
        const handOff = placing.pointerId !== undefined;
        // Tap-to-place commits only on the release of a press that *started on the canvas* after
        // placement began — never on the tray tap's own pointerup (QA S2: part dropped at once).
        if (!handOff && c.placeDown !== e.pointerId) return;
        c.placeDown = null;
        // Drop / second tap: compute the preview at the release point, then commit (canvas only —
        // a release over DOM overlaid on the canvas, e.g. the tray, does not count).
        if (e.target === el && ray(e.clientX, e.clientY)) {
          updatePlacement(e.pointerType === 'touch');
          commitPlacement();
          // A blocked drop falls back to tap-to-place so the child can try another spot.
          const still = sceneStore.getState().placement;
          if (handOff && still) sceneStore.setState({ placement: { partId: still.partId, rotation: still.rotation } });
        } else if (handOff) {
          // Dragged back off the canvas (e.g. onto the tray): cancel.
          sceneStore.setState({ placement: null, preview: null });
          emit({ type: 'placementChanged', partId: null });
          invalidate();
        }
        return;
      }
      const d = c.drag;
      if (!d || e.pointerId !== d.pointerId) return;
      c.drag = null;
      setOrbitSuspended(false);
      if (d.moved) commitDrag(d);
      else {
        const cur = sceneStore.getState().selection;
        const next = cur === d.id ? null : d.id;
        sceneStore.setState({ selection: next });
        emit({ type: 'selectionChanged', instanceId: next });
      }
      invalidate();
    };

    const onDown = (e: PointerEvent) => {
      if (sceneStore.getState().placement) {
        if (sceneStore.getState().placement?.pointerId === undefined) c.placeDown = e.pointerId;
        return;
      }
      // A second finger during a part press / drag: the child wants to pinch-zoom. Cancel the part
      // gesture (nothing dispatched — the engine pose was never changed, only the preview) and give
      // the gesture back to the camera, which already tracks both pointers (QA S6 #6).
      if (c.drag && e.pointerId !== c.drag.pointerId) {
        cancelDrag();
        return;
      }
      if (!enabled || engine.store.getState().locked) return;
      if (!ray(e.clientX, e.clientY)) return;
      const hit = c.raycaster.intersectObjects([...objects.values()], false)[0];
      const id = hit?.object.userData['instanceId'] as InstanceId | undefined;
      if (!hit || !id) {
        if (sceneStore.getState().selection) {
          sceneStore.setState({ selection: null });
          emit({ type: 'selectionChanged', instanceId: null });
        }
        return;
      }
      const inst = engine.store.getState().assembly.instances[id]!;
      const grab = hit.point.clone().sub(rootOff());
      c.drag = {
        pointerId: e.pointerId,
        id,
        ids: engine.rigidCluster(id) as InstanceId[],
        startX: e.clientX,
        startY: e.clientY,
        grabY: grab.y,
        offset: new Vector3(...inst.pose.position).sub(grab),
        moved: false,
        pose: null,
      };
      setOrbitSuspended(true);
    };

    const cancelDrag = () => {
      c.drag = null;
      c.snap = null;
      if (sceneStore.getState().preview || sceneStore.getState().dragging) sceneStore.setState({ preview: null, dragging: false });
      setOrbitSuspended(false);
      invalidate();
    };

    /**
     * The OS cancelled a pointer (palm rejection, edge swipe, system gesture on iPad / Android): no
     * pointerup follows, so drop whatever that pointer owned — nothing is committed (QA S6 recheck2).
     */
    const onCancel = (e: PointerEvent) => {
      if (c.drag?.pointerId === e.pointerId) cancelDrag();
      if (c.placeDown === e.pointerId) c.placeDown = null;
      if (sceneStore.getState().placement?.pointerId === e.pointerId) {
        c.snap = null;
        sceneStore.setState({ placement: null, preview: null });
        emit({ type: 'placementChanged', partId: null });
        invalidate();
      }
    };

    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    const unsub = sceneStore.subscribe((s, prev) => {
      if (s.placement !== prev.placement) c.placeDown = null;
      if (s.pointerHint && s.pointerHint !== prev.pointerHint) c.lastPointer = { ...s.pointerHint };
      if (s.placement !== prev.placement && s.placement && c.lastPointer && ray(c.lastPointer.x, c.lastPointer.y)) updatePlacement(c.lastPointer.touch);
    });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      unsub();
      // Unmount / lock / effect re-run mid-drag: drop the gesture and its preview, restore orbit.
      if (c.drag) {
        c.drag = null;
        c.snap = null;
        if (sceneStore.getState().preview || sceneStore.getState().dragging) sceneStore.setState({ preview: null, dragging: false });
        setOrbitSuspended(false);
      }
    };
  }, [camera, gl, engine, sceneStore, objects, rootRef, enabled, setOrbitSuspended, emit, invalidate]);

  return (
    <group ref={markersRef}>
      {markers.map((m) => (
        <mesh key={m.key} position={m.position} name={`marker:${m.key}`} userData={{ port: m.port }}>
          <sphereGeometry args={[0.32, 12, 8]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} depthTest={false} />
        </mesh>
      ))}
    </group>
  );
}

