// @vitest-environment jsdom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import type { DirectionalLight, Mesh } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { EngineCommand, PartCatalog } from '@/contracts';
import { createAssemblyEngine } from '@/engine';
import catalogJson from '@content/catalogs/making-parts.json';
import { CAMERA_PRESET_IDS } from './camera-preset-ids';
import { createResizeRefit, focusIds, RESIZE_REFIT_MS } from './camera-utils';
import { createFpsSampler, qualityProfile } from './quality';
import { QualityGovernor } from './QualityGovernor';
import { WorkspaceScene } from './WorkspaceScene';

const MAKING = catalogJson as unknown as PartCatalog;
const ORIGIN = { position: [0, 0, 0] as const, rotation: [0, 0, 0, 1] as const };
const add = (instanceId: string, partId: string): EngineCommand => ({ type: 'addPart', instanceId, partId, pose: ORIGIN });
const link = (m: string, mp: string, f: string, fp: string): EngineCommand => ({ type: 'connect', male: { instance: m, port: mp }, female: { instance: f, port: fp } });

describe('focusIds (camera.focus(instanceId) framing set)', () => {
  it('is the part plus its one-hop neighbours, in assembly order; unknown ids drop', () => {
    const engine = createAssemblyEngine({ catalog: MAKING });
    const cmds: EngineCommand[] = [
      add('beam', 'beam-7'),
      add('pin', 'pin'),
      link('pin', 'shaft', 'beam', 'hole-1'),
      add('beam2', 'beam-7'),
      link('pin', 'shaft', 'beam2', 'hole-1'),
      add('far', 'pin'),
      link('far', 'shaft', 'beam2', 'hole-7'),
      add('loose', 'gear-24t'),
    ];
    expect(engine.dispatch({ type: 'transaction', label: 't', commands: cmds }).ok).toBe(true);
    const s = engine.store.getState().assembly;
    expect(focusIds(s, ['beam'])).toEqual(['beam', 'pin']); // not beam2 (two hops)
    expect(focusIds(s, ['pin'])).toEqual(['beam', 'pin', 'beam2']);
    expect(focusIds(s, ['loose'])).toEqual(['loose']);
    expect(focusIds(s, ['nope'])).toEqual([]);
  });
});

describe('quality profile + auto sampler', () => {
  it('maps low/high to DPR, antialias and shadows', () => {
    expect(qualityProfile('low')).toMatchObject({ dpr: 1, antialias: false, shadows: false });
    expect(qualityProfile('high')).toMatchObject({ dpr: [1, 1.5], antialias: true, shadows: true, shadowMapSize: 2048 });
  });

  it('auto ignores isolated (idle demand) frames and decides only after 2 s of animating frames', () => {
    const idle = createFpsSampler();
    for (let i = 0; i < 100; i++) expect(idle.frame(i * 0.5)).toBeNull(); // one frame every 0.5 s: never animating

    const slow = createFpsSampler();
    let d = null;
    let t = 10;
    for (let i = 0; i < 200 && !d; i++) d = slow.frame((t += 1 / 30));
    expect(d).toBe('low');
    expect(slow.fps).toBeCloseTo(30, 0);
    expect(slow.frame(t + 0.01)).toBe('low'); // sticky

    const fast = createFpsSampler();
    d = null;
    t = 0;
    for (let i = 0; i < 400 && !d; i++) d = fast.frame((t += 1 / 60));
    expect(d).toBe('high');
  });

  it('a slow device (< 10 fps) is measured while an animation is known to run, not mistaken for idle (QA S4 #3)', () => {
    const idle = createFpsSampler();
    let t = 0;
    for (let i = 0; i < 100; i++) expect(idle.frame((t += 0.2))).toBeNull(); // 5 fps, no animation flag: idle
    const slow = createFpsSampler();
    let d = null;
    t = 0;
    for (let i = 0; i < 100 && !d; i++) d = slow.frame((t += 0.2), true); // 5 fps while the sim runs
    expect(d).toBe('low');
    expect(slow.fps).toBeCloseTo(5, 0);
  });

  it('QualityGovernor reports once from back-to-back frames', async () => {
    const onResolve = vi.fn();
    let now = 0;
    const spy = vi.spyOn(performance, 'now').mockImplementation(() => now);
    const r = await ReactThreeTestRenderer.create(<QualityGovernor onResolve={onResolve} />);
    for (let i = 0; i < 150; i++) {
      now += 1000 / 30;
      await ReactThreeTestRenderer.act(async () => {
        await r.advanceFrames(1, 1 / 30);
      });
    }
    expect(onResolve).toHaveBeenCalledTimes(1);
    expect(onResolve.mock.calls[0]![0]).toBe('low');
    spy.mockRestore();
    await r.unmount();
  });
});

describe('WorkspaceScene shadows (quality high)', () => {
  it('the key light casts shadows and a catcher plane exists only when shadows are on', async () => {
    const on = await ReactThreeTestRenderer.create(<WorkspaceScene withControls={false} shadows shadowMapSize={1024} />);
    const light = on.scene.children.find((c) => c.instance.name === 'key-light')!.instance as unknown as DirectionalLight;
    expect(light.castShadow).toBe(true);
    expect(light.shadow.mapSize.x).toBe(1024);
    expect((on.scene.children.find((c) => c.instance.name === 'shadow-catcher')!.instance as unknown as Mesh).receiveShadow).toBe(true);
    await on.unmount();
    const off = await ReactThreeTestRenderer.create(<WorkspaceScene withControls={false} />);
    expect((off.scene.children.find((c) => c.instance.name === 'key-light')!.instance as unknown as DirectionalLight).castShadow).toBe(false);
    expect(off.scene.children.some((c) => c.instance.name === 'shadow-catcher')).toBe(false);
    await off.unmount();
  });
});

describe('resize refit + preset ids', () => {
  it('debounces resizes, skips the initial callback and refits only when not orbiting', () => {
    vi.useFakeTimers();
    const refit = vi.fn();
    let orbiting = false;
    const r = createResizeRefit(refit, () => orbiting);
    r.resized(); // initial observer callback
    vi.advanceTimersByTime(RESIZE_REFIT_MS * 2);
    expect(refit).not.toHaveBeenCalled();
    r.resized();
    r.resized();
    vi.advanceTimersByTime(RESIZE_REFIT_MS - 1);
    expect(refit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refit).toHaveBeenCalledTimes(1); // one refit per burst
    orbiting = true;
    r.resized();
    vi.advanceTimersByTime(RESIZE_REFIT_MS);
    expect(refit).toHaveBeenCalledTimes(1); // never while the user orbits
    orbiting = false;
    r.resized();
    r.dispose();
    vi.advanceTimersByTime(RESIZE_REFIT_MS);
    expect(refit).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('CAMERA_PRESET_IDS lists every preset except the iso alias, with label keys', () => {
    expect(CAMERA_PRESET_IDS.map((p) => p.id)).toEqual(['overview', 'front', 'side-left', 'side-right', 'back', 'top']);
    CAMERA_PRESET_IDS.forEach((p) => expect(p.labelKey).toBe(`camera.preset.${p.id}`));
  });
});
