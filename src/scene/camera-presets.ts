import type { CameraPresetId } from '@/contracts';

type V3 = readonly [number, number, number];
export interface CameraPose {
  readonly position: V3;
  readonly target: V3;
}

const DEG = Math.PI / 180;
const TARGET: V3 = [0, 0.5, 0];
const DISTANCE = 24;

/** Orbit pose around TARGET: azimuth 0 = from +Z (front), 90 = from +X (right); elevation above the work plane. */
function orbit(azimuthDeg: number, elevationDeg: number): CameraPose {
  const az = azimuthDeg * DEG;
  const el = elevationDeg * DEG;
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return {
    position: [
      r(TARGET[0] + DISTANCE * Math.cos(el) * Math.sin(az)),
      r(TARGET[1] + DISTANCE * Math.sin(el)),
      r(TARGET[2] + DISTANCE * Math.cos(el) * Math.cos(az)),
    ],
    target: TARGET,
  };
}

const OVERVIEW = orbit(45, 35);

/** Every CameraPresetId from @/contracts (CR-4). `iso` is an alias of `overview`. */
export const CAMERA_PRESETS: Readonly<Record<CameraPresetId, CameraPose>> = {
  overview: OVERVIEW,
  iso: OVERVIEW,
  front: orbit(0, 15),
  back: orbit(180, 15),
  'side-left': orbit(-90, 15),
  'side-right': orbit(90, 15),
  top: orbit(0, 70),
};

export const CAMERA_LIMITS = {
  minPolarAngle: 0,
  maxPolarAngle: 85 * DEG,
  minDistance: 4,
  maxDistance: 60,
} as const;
