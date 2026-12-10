import type { AssemblyEngine } from '@/engine';
import type { SceneKeyBinding, WorkspaceApi, WorkspaceCameraApi, WorkspaceInteraction } from './types';

/** UI guide §4: Q/E orbit in 45° steps (no auto-repeat); +/- zoom (repeat allowed); 0/C reset. */
export const ORBIT_STEP = Math.PI / 4;
export const ZOOM_STEP = 1.2;

/** Scene keys (architecture §6, UI guide §4): camera Q/E, +/-, 0/C; [ ] rotate (Shift = about X); Delete/Backspace; undo/redo. */
export function sceneKeyBindings(engine: AssemblyEngine, api: WorkspaceApi, interaction: WorkspaceInteraction): SceneKeyBinding[] {
  const bindings = cameraKeyBindings(api.camera);
  if (interaction === 'full') {
    bindings.push(
      { key: 'z', mod: true, run: () => void engine.undo() },
      { key: 'z', mod: true, shift: true, run: () => void engine.redo() },
      { key: '[', run: () => api.rotateSelection('y', -1) },
      { key: ']', run: () => api.rotateSelection('y', 1) },
      { key: '[', shift: true, run: () => api.rotateSelection('x', -1) },
      { key: ']', shift: true, run: () => api.rotateSelection('x', 1) },
      { key: 'delete', run: () => api.deleteSelection() },
      { key: 'backspace', run: () => api.deleteSelection() },
    );
  }
  return bindings;
}

/** Camera keys only (Q/E, +/-, 0/C) — shared by the assembly workspace and the specimen view. */
export function cameraKeyBindings(camera: WorkspaceCameraApi): SceneKeyBinding[] {
  const zoomIn = () => camera.zoomBy(ZOOM_STEP);
  const zoomOut = () => camera.zoomBy(1 / ZOOM_STEP);
  const reset = () => camera.reset();
  return [
    { key: 'q', run: () => camera.rotateBy(-ORBIT_STEP) },
    { key: 'e', run: () => camera.rotateBy(ORBIT_STEP) },
    // '+' arrives with Shift on most layouts ('=' key) and without it on the numpad.
    { key: '+', repeat: true, run: zoomIn },
    { key: '+', shift: true, repeat: true, run: zoomIn },
    // The player's dispatcher normalises by KeyboardEvent.code: Equal / NumpadAdd → '=', Minus /
    // NumpadSubtract → '-', keeping shiftKey — so Shift+= ('+') arrives as '=' + shift (QA S4 #1).
    { key: '=', repeat: true, run: zoomIn },
    { key: '=', shift: true, repeat: true, run: zoomIn },
    { key: '-', repeat: true, run: zoomOut },
    { key: '-', shift: true, repeat: true, run: zoomOut },
    { key: '0', run: reset },
    { key: 'c', run: reset },
  ];
}
