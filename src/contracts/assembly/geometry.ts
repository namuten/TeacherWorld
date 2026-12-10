import { z } from 'zod';

/** Units and coordinates — docs/simulation-contract.md §2. 1 U = one hole pitch, +Y up. */
export const Vec3 = z.tuple([z.number(), z.number(), z.number()]).readonly();
export const Quat = z.tuple([z.number(), z.number(), z.number(), z.number()]).readonly(); // x, y, z, w
export const Pose = z.object({ position: Vec3, rotation: Quat }).readonly();
/** Quarter turns about local axes, used by content instead of float angles. */
export const QuarterTurns = z
  .object({ x: z.int().min(-3).max(3).optional(), y: z.int().min(-3).max(3).optional(), z: z.int().min(-3).max(3).optional() })
  .readonly();

/** Camera presets every scene must implement (CR-4). `iso` is an alias of `overview`. */
export const CameraPresetId = z.enum(['overview', 'front', 'top', 'side-left', 'side-right', 'back', 'iso']);

export type Vec3 = z.infer<typeof Vec3>;
export type CameraPresetId = z.infer<typeof CameraPresetId>;
export type Quat = z.infer<typeof Quat>;
export type Pose = z.infer<typeof Pose>;
export type QuarterTurns = z.infer<typeof QuarterTurns>;
