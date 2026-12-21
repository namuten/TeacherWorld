/**
 * Scene public surface (A01). `Workspace` is lazy: three.js / R3F load in a separate chunk.
 * Render it inside <Suspense>. docs/architecture.md §5.
 */
import { lazy } from 'react';

export const Workspace = lazy(() => import('./Workspace'));
/** Dev-only demo + perf harness (`perfParts`); mount on a dev route. Lazy chunk. */
// Pure annotation: when the app does not render the dev demo (production), the bundler can drop
// this lazy() call together with its dynamic import, so no dead WorkspaceDemo chunk is emitted.
export const WorkspaceDemo = /* @__PURE__ */ lazy(() => import('./WorkspaceDemo'));
export type { WorkspaceDemoProps } from './WorkspaceDemo';
/** Stage 5 (A01-11): specimen observe workspace (no assembly engine). Lazy chunk. */
export const SpecimenWorkspace = lazy(() => import('./specimen/SpecimenWorkspace'));
export type { SpecimenApi, SpecimenEvent, SpecimenWorkspaceProps } from './specimen/types';
/** Interactive 3D cooking workspace (prep, assemble, bake/cool). Lazy chunk. */
export const CookingWorkspace = lazy(() => import('./cooking/CookingWorkspace'));
export type { CookingWorkspaceProps, MiniPizzaAction, MiniPizzaState } from './cooking/CookingWorkspace';
export type { EggSoupAction, EggSoupState } from './cooking/EggSoupScene';
export type { KoreanDishState } from './cooking/KoreanDishesScene';
export { parseCookingSrc, type CookingSceneSpec, type EggSoupStage, type KoreanDishId, type KoreanDishStage, type MiniPizzaStage } from './cooking/cooking-src';
export { WorkspaceProvider } from './WorkspaceProvider';
export { useWorkspaceApi } from './workspace-context';
export { useAnchorScreenPosition } from './use-anchor-screen-position';
/** Stage 5: projected specimen bounds (CSS px, canvas-relative) for placing callouts off the body. */
export { useSpecimenScreenRect } from './use-specimen-screen-rect';
export type { ScreenRect } from './workspace-context';
/** Pure (no gsap / three): the exact chunk order `playSolution` dispatches, for replay tests. */
export { chunkSolution } from './solution-chunks';
/** Pure: preset buttons for the ControlDock (A01-10). */
export { CAMERA_PRESET_IDS } from './camera-preset-ids';
export type {
  AnchorId,
  KeyRegistrar,
  PlacementOptions,
  SceneKeyBinding,
  ScriptPlayback,
  WorkspaceApi,
  WorkspaceCameraApi,
  WorkspaceEvent,
  WorkspaceInteraction,
  WorkspaceProps,
  WorkspaceStepView,
} from './types';
/** Re-exported for convenience; defined in @/contracts (CR-4). */
export type { CameraPresetId } from '@/contracts';
