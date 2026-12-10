// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadBundledContent } from '@/content-loader';
import { PartToolbar, PartsTray } from './assembly-tools';
import { PlayerContext, type PlayerContextValue } from './player-context';

const { index } = loadBundledContent();
const ctx = { index, band: 'g3-4', runtime: null } as unknown as PlayerContextValue;
const renderTray = (onPlace: (id: string) => void) =>
  render(
    <PlayerContext value={ctx}>
      <PartsTray items={[{ partId: 'beam-7', qty: 2 }]} onPlace={onPlace} />
    </PlayerContext>,
  );

afterEach(cleanup);

describe('PartsTray', () => {
  it('starts placement on tap', () => {
    const onPlace = vi.fn();
    renderTray(onPlace);
    const tile = screen.getByRole('button', { name: /놓기/ });
    fireEvent.pointerDown(tile, { pointerId: 1, clientX: 10, clientY: 100, pointerType: 'touch' });
    fireEvent.pointerUp(tile, { pointerId: 1, clientX: 12, clientY: 101, pointerType: 'touch' });
    expect(onPlace).toHaveBeenCalledWith('beam-7');
  });

  it('keeps the tap pointerup away from the scene (window) so it does not commit placement', () => {
    const onPlace = vi.fn();
    const onWindowUp = vi.fn();
    window.addEventListener('pointerup', onWindowUp);
    renderTray(onPlace);
    const tile = screen.getByRole('button', { name: /놓기/ });
    fireEvent.pointerDown(tile, { pointerId: 1, clientX: 10, clientY: 100, pointerType: 'touch' });
    fireEvent.pointerUp(tile, { pointerId: 1, clientX: 10, clientY: 100, pointerType: 'touch' });
    window.removeEventListener('pointerup', onWindowUp);
    expect(onPlace).toHaveBeenCalledWith('beam-7');
    expect(onWindowUp).not.toHaveBeenCalled();
  });

  it('starts placement on an upward drag, once', () => {
    const onPlace = vi.fn();
    renderTray(onPlace);
    const tile = screen.getByRole('button', { name: /놓기/ });
    fireEvent.pointerDown(tile, { pointerId: 1, clientX: 10, clientY: 100, pointerType: 'touch' });
    fireEvent.pointerMove(tile, { pointerId: 1, clientX: 11, clientY: 80, pointerType: 'touch' });
    fireEvent.pointerUp(tile, { pointerId: 1, clientX: 11, clientY: 60, pointerType: 'touch' });
    expect(onPlace).toHaveBeenCalledTimes(1);
    expect(onPlace).toHaveBeenCalledWith('beam-7', expect.objectContaining({ pointerId: 1 }));
  });

  it('leaves horizontal swipes to tray scrolling', () => {
    const onPlace = vi.fn();
    renderTray(onPlace);
    const tile = screen.getByRole('button', { name: /놓기/ });
    fireEvent.pointerDown(tile, { pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch' });
    fireEvent.pointerMove(tile, { pointerId: 1, clientX: 60, clientY: 98, pointerType: 'touch' });
    fireEvent.pointerUp(tile, { pointerId: 1, clientX: 40, clientY: 98, pointerType: 'touch' });
    expect(onPlace).not.toHaveBeenCalled();
  });

  it('places with the keyboard', () => {
    const onPlace = vi.fn();
    renderTray(onPlace);
    fireEvent.click(screen.getByRole('button', { name: /놓기/ }), { detail: 0 });
    expect(onPlace).toHaveBeenCalledWith('beam-7');
  });
});

describe('PartToolbar', () => {
  const actions = () => ({ rotateSelection: vi.fn(), detachSelection: vi.fn(), deleteSelection: vi.fn(), camera: { focus: vi.fn() } });

  it('renders nothing without a selection', () => {
    const { container } = render(<PartToolbar actions={actions()} selected={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('routes each 56 px button to the scene selection API', () => {
    const a = actions();
    render(<PartToolbar actions={a} selected="p1" />);
    fireEvent.click(screen.getByRole('button', { name: '이 부품 보기' }));
    expect(a.camera.focus).toHaveBeenCalledWith('p1');
    fireEvent.click(screen.getByRole('button', { name: '옆으로 돌리기' }));
    expect(a.rotateSelection).toHaveBeenCalledWith('y', 1);
    fireEvent.click(screen.getByRole('button', { name: '세워 돌리기' }));
    expect(a.rotateSelection).toHaveBeenLastCalledWith('x', 1);
    fireEvent.click(screen.getByRole('button', { name: '떼어내기' }));
    expect(a.detachSelection).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '빼기' }));
    expect(a.deleteSelection).toHaveBeenCalled();
    for (const b of screen.getAllByRole('button')) expect(b.className).toContain('min-h-14');
  });
});
