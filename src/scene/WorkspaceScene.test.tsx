// @vitest-environment jsdom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { act, render } from '@testing-library/react';
import { Suspense, createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createAssemblyEngine } from '@/engine';
import type { Color, Scene } from 'three';
import { WATER_BG, WATER_BG_HC, WorkspaceScene } from './WorkspaceScene';
import { Workspace, type WorkspaceApi } from './index';

describe('WorkspaceScene (smoke, test-renderer)', () => {
  it('renders the work plane, grid and lights without WebGL', async () => {
    const renderer = await ReactThreeTestRenderer.create(<WorkspaceScene withControls={false} />);
    const names = renderer.scene.children.map((c) => c.instance.name);
    expect(names).toContain('work-plane');
    expect(names).toContain('work-grid');
    const types = renderer.scene.children.map((c) => c.type);
    expect(types).toContain('HemisphereLight');
    expect(types).toContain('DirectionalLight');
    await renderer.unmount();
  });

  it('water backdrop (fish): no work plane, grid or shadow catcher; water-tinted background; lights kept', async () => {
    const water = await ReactThreeTestRenderer.create(<WorkspaceScene withControls={false} backdrop="water" shadows />);
    const names = water.scene.children.map((c) => c.instance.name);
    for (const n of ['work-plane', 'work-grid', 'shadow-catcher']) expect(names).not.toContain(n);
    const types = water.scene.children.map((c) => c.type);
    expect(types).toContain('HemisphereLight');
    expect(types).toContain('DirectionalLight');
    expect(((water.scene.instance as Scene).background as Color).getHexString()).toBe(WATER_BG.slice(1));
    await water.unmount();
    const hc = await ReactThreeTestRenderer.create(<WorkspaceScene withControls={false} backdrop="water" contrast="high" />);
    expect(((hc.scene.instance as Scene).background as Color).getHexString()).toBe(WATER_BG_HC.slice(1));
    await hc.unmount();
    const floor = await ReactThreeTestRenderer.create(<WorkspaceScene withControls={false} shadows />);
    const floorNames = floor.scene.children.map((c) => c.instance.name);
    for (const n of ['work-plane', 'work-grid', 'shadow-catcher']) expect(floorNames).toContain(n);
    await floor.unmount();
  });
});

describe('Workspace (jsdom, no WebGL)', () => {
  it('emits webglUnavailable instead of throwing and still exposes an api', async () => {
    const engine = createAssemblyEngine({
      catalog: { schemaVersion: 1, catalogId: 't', catalogVersion: '0.0.1', portTypes: ['pin'], compatibility: [], parts: [] } as never,
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const onEvent = vi.fn();
    const ref = createRef<WorkspaceApi>();
    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(
        <Suspense fallback={null}>
          <Workspace ref={ref} engine={engine} step={null} interaction="full" onEvent={onEvent} />
        </Suspense>,
      ));
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(onEvent).toHaveBeenCalledWith({ type: 'webglUnavailable' }));
    expect(container.querySelector('[data-webgl="unavailable"]')).not.toBeNull();
    expect(ref.current?.playSolution()).toBeDefined();
    expect(() => ref.current?.camera.setPreset('top')).not.toThrow();
  });

  it('beginPlacement clears a selection with a selectionChanged(null) event (QA S2 final)', async () => {
    const engine = createAssemblyEngine({
      catalog: { schemaVersion: 1, catalogId: 't', catalogVersion: '0.0.1', portTypes: ['pin'], compatibility: [], parts: [] } as never,
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const onEvent = vi.fn();
    const ref = createRef<WorkspaceApi>();
    await act(async () => {
      render(
        <Suspense fallback={null}>
          <Workspace ref={ref} engine={engine} step={null} interaction="full" onEvent={onEvent} />
        </Suspense>,
      );
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(ref.current).not.toBeNull());
    act(() => ref.current!.select('p1'));
    onEvent.mockClear();
    act(() => ref.current!.beginPlacement('pin'));
    const types = onEvent.mock.calls.map((c) => c[0] as { type: string; instanceId?: string | null });
    expect(types).toContainEqual({ type: 'selectionChanged', instanceId: null });
    expect(types).toContainEqual({ type: 'placementChanged', partId: 'pin' });
    onEvent.mockClear();
    act(() => ref.current!.beginPlacement('pin')); // nothing selected now → no selection event
    expect(onEvent.mock.calls.some((c) => (c[0] as { type: string }).type === 'selectionChanged')).toBe(false);
  });
});
