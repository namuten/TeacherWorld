import type { CameraPresetId } from '@/contracts';

/**
 * Camera presets for ControlDock buttons (A01-10, D1: buttons only, no hotkeys). Pure (no three).
 * `iso` is an alias of `overview` and is left out. `labelKey` is the UI string key A02 provides
 * (Korean labels live in src/ui/strings).
 */
export const CAMERA_PRESET_IDS: readonly { readonly id: CameraPresetId; readonly labelKey: `camera.preset.${string}` }[] = [
  { id: 'overview', labelKey: 'camera.preset.overview' },
  { id: 'front', labelKey: 'camera.preset.front' },
  { id: 'side-left', labelKey: 'camera.preset.side-left' },
  { id: 'side-right', labelKey: 'camera.preset.side-right' },
  { id: 'back', labelKey: 'camera.preset.back' },
  { id: 'top', labelKey: 'camera.preset.top' },
];
