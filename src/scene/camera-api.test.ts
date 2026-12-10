import { Sphere, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createCameraApi, type CameraControlsLike, type LastView } from './camera-api';

function setup(animate: boolean) {
  const controls = {
    distance: 20,
    setLookAt: vi.fn(() => Promise.resolve()),
    rotate: vi.fn(() => Promise.resolve()),
    dolly: vi.fn(() => Promise.resolve()),
    fitToSphere: vi.fn(() => Promise.resolve()),
    getPosition: (v: Vector3) => v.set(0, 0, 10),
    getTarget: (v: Vector3) => v.set(0, 0, 0),
  };
  const invalidate = vi.fn();
  const views: LastView[] = [];
  const api = createCameraApi({
    controls: () => controls as unknown as CameraControlsLike,
    invalidate,
    animate,
    fovDeg: 40,
    sphereOf: () => new Sphere(new Vector3(0, 1, 0), 4),
    focusSet: (t) => (t === 'none' ? [] : ['a', 'b']),
    stepPreset: () => 'front',
    setLastView: (v) => views.push(v),
  });
  return { api, controls, invalidate, views };
}

describe('camera API (QA S4 #2: repaint under frameloop="demand")', () => {
  it('requests a frame after every operation, with reduced motion passing animate = false', () => {
    const { api, controls, invalidate } = setup(false);
    api.rotateBy(Math.PI / 4);
    api.zoomBy(1.2);
    api.setPreset('top');
    api.reset();
    api.focus('a');
    expect(invalidate).toHaveBeenCalledTimes(5);
    for (const fn of [controls.rotate, controls.dolly, controls.setLookAt, controls.fitToSphere]) {
      expect(fn).toHaveBeenCalled();
      expect(fn.mock.calls.every((c: unknown[]) => c[c.length - 1] === false)).toBe(true);
    }
  });

  it('animates when motion is allowed; reset uses the step preset; focus on nothing is a no-op', () => {
    const { api, controls, invalidate, views } = setup(true);
    api.reset();
    expect(views).toEqual([{ preset: 'front' }]);
    expect(controls.setLookAt.mock.calls[0]!.at(-1)).toBe(true);
    api.focus('none');
    expect(controls.fitToSphere).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledTimes(1);
    api.rotateBy(1);
    expect(views.at(-1)).toBeNull(); // user orbit clears the refit view
  });
});

describe('camera API with an exact view fit (specimen)', () => {
  it('presets and focus look along the preset / current direction at the fitted distance', () => {
    const setLookAt = vi.fn(() => Promise.resolve());
    const fitView = vi.fn((_ids: readonly string[] | undefined, _back: Vector3) => ({ target: new Vector3(1, 2, 3), distance: 5 }));
    const api = createCameraApi({
      controls: () =>
        ({ setLookAt, getPosition: (v: Vector3) => v.set(0, 0, 10), getTarget: (v: Vector3) => v.set(0, 0, 0), fitToSphere: vi.fn() }) as unknown as CameraControlsLike,
      invalidate: vi.fn(),
      animate: false,
      fovDeg: 40,
      sphereOf: () => new Sphere(new Vector3(), 1),
      focusSet: () => ['node:thorax'],
      stepPreset: () => undefined,
      setLastView: () => {},
      fitView,
    });
    api.focus(['node:thorax']);
    expect(fitView.mock.calls[0]![0]).toEqual(['node:thorax']);
    expect(fitView.mock.calls[0]![1].toArray()).toEqual([0, 0, 1]); // current direction kept
    expect(setLookAt.mock.calls[0]).toEqual([1, 2, 8, 1, 2, 3, false]);
    api.setPreset('top');
    expect(fitView.mock.calls[1]![0]).toBeUndefined();
    expect(fitView.mock.calls[1]![1].y).toBeGreaterThan(0.9); // top preset looks down
  });
});
