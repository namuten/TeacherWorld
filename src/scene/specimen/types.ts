import type { MediaRef } from '@/contracts';
import type { AnchorId, KeyRegistrar, WorkspaceCameraApi } from '../types';

export interface SpecimenWorkspaceProps {
  /** The observe subject's model: `procedural:insect?variant=ant`, `procedural:spider`, or a GLB path. */
  readonly model: MediaRef;
  /** The step's hotspot anchors (`node:<name>`): any the specimen lacks are reported via `anchorsMissing`. */
  readonly anchors?: readonly AnchorId[];
  /**
   * CSS px of the canvas covered by overlaid UI (presentation hotspot rail, caption, dock). Framing
   * fits the specimen into the remaining area and centres it there.
   */
  readonly viewInsets?: { readonly top?: number; readonly right?: number; readonly bottom?: number; readonly left?: number };
  /** Anchors to tint (revealed / selected hotspots). */
  readonly highlights?: readonly AnchorId[];
  readonly quality?: 'auto' | 'low' | 'high';
  readonly reducedMotion?: boolean;
  readonly contrast?: 'normal' | 'high';
  readonly onEvent?: (e: SpecimenEvent) => void;
  /** Camera keys (Q/E, +/-, 0/C) through the features dispatcher. */
  readonly registerKeys?: KeyRegistrar;
  readonly className?: string;
}

export interface SpecimenApi {
  /** Presets, reset (side-left), Q/E orbit, zoom; `focus('node:thorax')` frames a hotspot. */
  readonly camera: WorkspaceCameraApi;
  highlight(anchors: readonly AnchorId[]): void;
  clearHighlights(): void;
  screenshot(): Promise<Blob>;
}

export type SpecimenEvent =
  | { readonly type: 'ready' }
  /** No WebGL2 at mount, or a lost context not restored within CONTEXT_RESTORE_TIMEOUT_MS. */
  | { readonly type: 'webglUnavailable' }
  /** Context lost (tablet memory pressure, GPU reset): show a "restoring" overlay. */
  | { readonly type: 'webglContextLost' }
  /** Context back and redrawn: hide the overlay. */
  | { readonly type: 'webglContextRestored' }
  | { readonly type: 'loadError'; readonly message: string }
  | { readonly type: 'anchorsMissing'; readonly anchors: readonly AnchorId[] }
  | { readonly type: 'qualityResolved'; readonly setting: 'auto' | 'low' | 'high'; readonly quality: 'low' | 'high'; readonly fps?: number };
