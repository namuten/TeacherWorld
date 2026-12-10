// @vitest-environment jsdom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { act, render } from '@testing-library/react';
import { Suspense, createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createAssemblyEngine } from '@/engine';
import { WorkspaceScene } from './WorkspaceScene';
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
