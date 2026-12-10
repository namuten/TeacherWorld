// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAMERA_PRESET_IDS } from '@/scene';
import { useToastStore } from '@/ui';
import { CameraMenu } from './CameraMenu';
import { workspaceBridge } from './workspace-bridge';

afterEach(() => {
  cleanup();
  workspaceBridge.current = null;
});

function bridge(focusResult: boolean) {
  const b = { setPreset: vi.fn(), focusStep: vi.fn(() => focusResult), resetToStepStart: vi.fn(), showGhost: vi.fn(), playSolution: vi.fn() };
  workspaceBridge.current = b;
  return b;
}

describe('CameraMenu (A01-10 presets + focus)', () => {
  it('lists every preset as a ≥ 56 px button and calls camera.setPreset', () => {
    const b = bridge(true);
    render(<CameraMenu floating />);
    fireEvent.click(screen.getByTestId('camera-menu-button'));
    const menu = screen.getByTestId('camera-menu');
    const buttons = menu.querySelectorAll('button');
    expect(buttons).toHaveLength(CAMERA_PRESET_IDS.length + 1);
    for (const btn of buttons) expect(btn.className).toMatch(/min-h-1[48]/);
    fireEvent.click(screen.getByRole('button', { name: '위' }));
    expect(b.setPreset).toHaveBeenCalledWith('top');
    expect(screen.queryByTestId('camera-menu')).toBeNull();
  });

  it('frames the step highlights, or says there is nothing to frame', () => {
    const b = bridge(false);
    render(<CameraMenu />);
    fireEvent.click(screen.getByTestId('camera-menu-button'));
    fireEvent.click(screen.getByTestId('camera-focus-step'));
    expect(b.focusStep).toHaveBeenCalled();
    expect(useToastStore.getState().items.at(-1)?.text).toBe('이 단계에는 따로 볼 부품이 없어요.');
  });
});
