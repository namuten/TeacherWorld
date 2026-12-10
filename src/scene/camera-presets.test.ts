import { describe, expect, it } from 'vitest';
import { CameraPresetId } from '@/contracts';
import { CAMERA_PRESETS } from './camera-presets';

const elevationDeg = (id: CameraPresetId) => {
  const { position: p, target: t } = CAMERA_PRESETS[id];
  const d = [p[0] - t[0], p[1] - t[1], p[2] - t[2]] as const;
  return (Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180) / Math.PI;
};

describe('camera presets', () => {
  it('implements every contract CameraPresetId', () => {
    for (const id of CameraPresetId.options) expect(CAMERA_PRESETS[id]).toBeDefined();
  });

  it('iso is an alias of overview; overview is a 35° three-quarter view; top ≈ 70°', () => {
    expect(CAMERA_PRESETS.iso).toBe(CAMERA_PRESETS.overview);
    expect(elevationDeg('overview')).toBeCloseTo(35, 1);
    const { position: p } = CAMERA_PRESETS.overview;
    expect(Math.abs(p[0])).toBeCloseTo(Math.abs(p[2]), 2);
    expect(elevationDeg('top')).toBeCloseTo(70, 1);
  });

  it('side-left looks from −X, side-right from +X, back from −Z', () => {
    expect(CAMERA_PRESETS['side-left'].position[0]).toBeLessThan(0);
    expect(CAMERA_PRESETS['side-right'].position[0]).toBeGreaterThan(0);
    expect(CAMERA_PRESETS.back.position[2]).toBeLessThan(0);
  });
});
