// @vitest-environment jsdom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { useThree } from '@react-three/fiber';
import { createRef } from 'react';
import { BoxGeometry, Mesh, type Group, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { InstanceId, PartCatalog } from '@/contracts';
import { createAssemblyEngine } from '@/engine';
import catalogJson from '@content/catalogs/making-parts.json';
import { Interaction } from './Interaction';
import { createSceneStore } from './scene-store';

const MAKING = catalogJson as unknown as PartCatalog;

function pointer(type: string, target: EventTarget, pointerId: number, x = 50, y = 50, pointerType: 'touch' | 'mouse' = 'touch') {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.defineProperties(e, { pointerId: { value: pointerId }, pointerType: { value: pointerType } });
  target.dispatchEvent(e);
}

async function setup() {
  const engine = createAssemblyEngine({ catalog: MAKING });
  const sceneStore = createSceneStore();
  const emit = vi.fn();
  let canvas!: HTMLElement;
  function Grab() {
    canvas = useThree((s) => s.gl.domElement);
    return null;
  }
  const renderer = await ReactThreeTestRenderer.create(
    <>
      <Grab />
      <Interaction engine={engine} sceneStore={sceneStore} objects={new Map<string, Object3D>()} rootRef={createRef<Group>()} enabled setOrbitSuspended={() => {}} emit={emit} />
    </>,
  );
  if (!canvas.isConnected) document.body.appendChild(canvas); // window listeners need bubbling
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });
  return { engine, sceneStore, emit, renderer, canvas };
}

describe('Interaction placement (QA S2: tray tap must not drop the part at once)', () => {
  it('tap-to-place ignores the tray tap pointerup and places on the next canvas tap', async () => {
    const { engine, sceneStore, renderer, canvas } = await setup();
    const tray = document.createElement('div');
    document.body.appendChild(tray);
    // The tray's pointerdown begins placement; the same tap's pointerup lands inside the canvas rect.
    sceneStore.setState({ placement: { partId: 'beam-7', rotation: [0, 0, 0, 1] } });
    pointer('pointerup', tray, 1, 50, 10);
    expect(engine.store.getState().assembly.order).toHaveLength(0);
    expect(sceneStore.getState().placement).not.toBeNull();
    // Second tap on the canvas places it.
    pointer('pointerdown', canvas, 2, 50, 10);
    pointer('pointerup', canvas, 2, 50, 10);
    expect(engine.store.getState().assembly.order).toHaveLength(1);
    expect(sceneStore.getState().placement).toBeNull();
    await renderer.unmount();
  });

  it('drag hand-off follows its pointer, ignores others, and cancels when released off the canvas', async () => {
    const { engine, sceneStore, renderer, canvas } = await setup();
    sceneStore.setState({ placement: { partId: 'pin', rotation: [0, 0, 0, 1], pointerId: 7 } });
    pointer('pointerup', canvas, 3, 50, 10); // another finger
    expect(sceneStore.getState().placement).not.toBeNull();
    pointer('pointermove', canvas, 7, 50, 10);
    expect(sceneStore.getState().preview?.parts[0]?.partId).toBe('pin');
    pointer('pointerup', document.body, 7, 500, 500); // released over the tray / outside
    expect(sceneStore.getState().placement).toBeNull();
    expect(engine.store.getState().assembly.order).toHaveLength(0);

    sceneStore.setState({ placement: { partId: 'pin', rotation: [0, 0, 0, 1], pointerId: 8 } });
    pointer('pointerup', canvas, 8, 50, 10); // dropped on the canvas
    expect(engine.store.getState().assembly.order).toHaveLength(1);
    await renderer.unmount();
  });
});

async function withPart() {
  const engine = createAssemblyEngine({ catalog: MAKING });
  const r = engine.dispatch({ type: 'addPart', partId: 'beam-7', pose: { position: [0, 0, 0], rotation: [0, 0, 0, 1] } }, { source: 'user' });
  if (!r.ok) throw new Error(r.reason);
  const id: InstanceId = r.created![0]!;
  const mesh = new Mesh(new BoxGeometry(3, 3, 3));
  mesh.userData['instanceId'] = id;
  mesh.updateMatrixWorld();
  const sceneStore = createSceneStore();
  const emit = vi.fn();
  const orbit = vi.fn();
  let canvas!: HTMLElement;
  function Grab() {
    canvas = useThree((s) => s.gl.domElement);
    // Look down at the table so the horizontal drag plane is hit (not edge-on).
    const cam = useThree((s) => s.camera);
    cam.position.set(0, 6, 6);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    return null;
  }
  const renderer = await ReactThreeTestRenderer.create(
    <>
      <Grab />
      <Interaction engine={engine} sceneStore={sceneStore} objects={new Map<string, Object3D>([[id, mesh]])} rootRef={createRef<Group>()} enabled setOrbitSuspended={orbit} emit={emit} />
    </>,
  );
  if (!canvas.isConnected) document.body.appendChild(canvas);
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });
  const pose = () => JSON.stringify(engine.store.getState().assembly.instances[id]!.pose);
  return { engine, sceneStore, emit, orbit, renderer, canvas, id, pose };
}

describe('Interaction: a second finger during a part press / drag becomes a camera pinch (QA S6 #6)', () => {
  it('cancels the part drag (pose restored, nothing dispatched) and resumes orbit so the pinch zooms', async () => {
    const { engine, sceneStore, emit, orbit, renderer, canvas, pose } = await withPart();
    const before = pose();
    const revision = engine.store.getState().revision;
    pointer('pointerdown', canvas, 1, 50, 50); // first finger on the part
    expect(orbit).toHaveBeenLastCalledWith(true); // single-pointer orbit suspended, camera still tracks pointers
    pointer('pointermove', canvas, 1, 70, 55);
    expect(sceneStore.getState().dragging).toBe(true);
    expect(sceneStore.getState().preview).not.toBeNull();

    pointer('pointerdown', canvas, 2, 20, 20); // second finger: pinch
    expect(orbit).toHaveBeenLastCalledWith(false);
    expect(sceneStore.getState().preview).toBeNull();
    expect(sceneStore.getState().dragging).toBe(false);

    // The pinch continues and ends: no drag resumes, nothing is committed, selection untouched.
    pointer('pointermove', canvas, 1, 80, 60);
    pointer('pointermove', canvas, 2, 10, 10);
    pointer('pointerup', canvas, 2, 10, 10);
    pointer('pointerup', canvas, 1, 80, 60);
    expect(sceneStore.getState().preview).toBeNull();
    expect(pose()).toBe(before);
    expect(engine.store.getState().revision).toBe(revision);
    expect(sceneStore.getState().selection).toBeNull();
    expect(emit).not.toHaveBeenCalled();
    await renderer.unmount();
  });

  it('a press (no move) + second finger does not toggle selection; a plain tap still selects', async () => {
    const { sceneStore, emit, orbit, renderer, canvas, id } = await withPart();
    pointer('pointerdown', canvas, 1, 50, 50);
    pointer('pointerdown', canvas, 2, 20, 20);
    pointer('pointerup', canvas, 1, 50, 50);
    pointer('pointerup', canvas, 2, 20, 20);
    expect(sceneStore.getState().selection).toBeNull();
    expect(orbit).toHaveBeenLastCalledWith(false);

    pointer('pointerdown', canvas, 3, 50, 50);
    pointer('pointerup', canvas, 3, 50, 50);
    expect(sceneStore.getState().selection).toBe(id);
    expect(emit).toHaveBeenCalledWith({ type: 'selectionChanged', instanceId: id });
    expect(orbit).toHaveBeenLastCalledWith(false);
    await renderer.unmount();
  });
});

describe('Interaction: committing a placed-part drag (QA S6 recheck blocker)', () => {
  for (const kind of ['mouse', 'touch'] as const)
    it(`${kind}: a 1-pointer drag dispatches movePart, is undoable, and throws nothing`, async () => {
      const errors: unknown[] = [];
      const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message);
      window.addEventListener('error', onError);
      const { engine, sceneStore, emit, orbit, renderer, canvas, pose, id } = await withPart();
      const before = pose();
      const spy = vi.spyOn(engine, 'dispatch');
      pointer('pointerdown', canvas, 1, 50, 50, kind);
      pointer('pointermove', canvas, 1, 62, 50, kind);
      pointer('pointermove', canvas, 1, 75, 52, kind);
      expect(sceneStore.getState().preview?.status).not.toBe('blocked');
      pointer('pointerup', canvas, 1, 75, 52, kind);
      window.removeEventListener('error', onError);

      expect(errors).toEqual([]);
      const cmd = spy.mock.calls.at(-1)![0];
      const moved = cmd.type === 'transaction' ? cmd.commands[0]! : cmd;
      expect(moved).toMatchObject({ type: 'movePart', instanceId: id });
      expect(pose()).not.toBe(before);
      expect(sceneStore.getState()).toMatchObject({ preview: null, dragging: false });
      expect(orbit).toHaveBeenLastCalledWith(false);
      expect(emit).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'invalidAction' }));
      expect(engine.store.getState().history.canUndo).toBe(true);
      expect(engine.undo()).toBe(true);
      expect(pose()).toBe(before); // the undo step is the move
      await renderer.unmount();
    });

  it('a blocked drop emits invalidAction(collision) and does not move the part', async () => {
    const { engine, sceneStore, emit, renderer, canvas, pose } = await withPart();
    const before = pose();
    const revision = engine.store.getState().revision;
    vi.spyOn(engine, 'querySnap').mockReturnValue(null);
    vi.spyOn(engine, 'checkCollision').mockReturnValue(true);
    pointer('pointerdown', canvas, 1, 50, 50);
    pointer('pointermove', canvas, 1, 70, 52);
    expect(sceneStore.getState().preview?.status).toBe('blocked');
    pointer('pointerup', canvas, 1, 70, 52);
    expect(emit).toHaveBeenCalledWith({ type: 'invalidAction', reason: 'collision' });
    expect(pose()).toBe(before);
    expect(engine.store.getState().revision).toBe(revision);
    expect(sceneStore.getState()).toMatchObject({ preview: null, dragging: false });
    await renderer.unmount();
  });

  it('unmount mid-drag clears the preview and restores orbit', async () => {
    const { sceneStore, orbit, renderer, canvas } = await withPart();
    pointer('pointerdown', canvas, 1, 50, 50);
    pointer('pointermove', canvas, 1, 70, 52);
    expect(sceneStore.getState().dragging).toBe(true);
    await renderer.unmount();
    expect(sceneStore.getState()).toMatchObject({ preview: null, dragging: false });
    expect(orbit).toHaveBeenLastCalledWith(false);
  });
});

describe('Interaction: pointercancel (palm rejection / OS gesture) — QA S6 recheck2', () => {
  it('cancels a part drag on its own pointer: nothing committed, state and orbit restored', async () => {
    const { engine, sceneStore, emit, orbit, renderer, canvas, pose } = await withPart();
    const before = pose();
    const revision = engine.store.getState().revision;
    pointer('pointerdown', canvas, 1, 50, 50);
    pointer('pointermove', canvas, 1, 70, 52);
    expect(sceneStore.getState().dragging).toBe(true);
    pointer('pointercancel', canvas, 9, 70, 52); // another pointer: ignored
    expect(sceneStore.getState().dragging).toBe(true);
    pointer('pointercancel', canvas, 1, 70, 52);
    expect(sceneStore.getState()).toMatchObject({ preview: null, dragging: false, selection: null });
    expect(orbit).toHaveBeenLastCalledWith(false);
    // No pointerup ever comes; a later up of the same id does nothing.
    pointer('pointerup', canvas, 1, 70, 52);
    expect(pose()).toBe(before);
    expect(engine.store.getState().revision).toBe(revision);
    expect(emit).not.toHaveBeenCalled();
    // The next gesture works normally (tap selects).
    pointer('pointerdown', canvas, 2, 50, 50);
    pointer('pointerup', canvas, 2, 50, 50);
    expect(sceneStore.getState().selection).not.toBeNull();
    await renderer.unmount();
  });

  it('cancels a drag hand-off placement on that pointer; tap-to-place ignores a cancelled press', async () => {
    const { engine, sceneStore, emit, renderer, canvas } = await setup();
    sceneStore.setState({ placement: { partId: 'pin', rotation: [0, 0, 0, 1], pointerId: 7 } });
    pointer('pointermove', canvas, 7, 50, 10);
    expect(sceneStore.getState().preview).not.toBeNull();
    pointer('pointercancel', canvas, 7, 50, 10);
    expect(sceneStore.getState()).toMatchObject({ placement: null, preview: null });
    expect(emit).toHaveBeenCalledWith({ type: 'placementChanged', partId: null });
    expect(engine.store.getState().assembly.order).toHaveLength(0);

    // Tap-to-place: a press cancelled by the OS must not commit on a stray pointerup.
    sceneStore.setState({ placement: { partId: 'pin', rotation: [0, 0, 0, 1] } });
    pointer('pointerdown', canvas, 4, 50, 10);
    pointer('pointercancel', canvas, 4, 50, 10);
    pointer('pointerup', canvas, 4, 50, 10);
    expect(engine.store.getState().assembly.order).toHaveLength(0);
    expect(sceneStore.getState().placement).not.toBeNull(); // still placing: the child can tap again
    await renderer.unmount();
  });
});
