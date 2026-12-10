// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessionStore } from '../lesson-player/session-store';
import { usePlayerUi } from '../lesson-player/ui-store';
import { TimerBadge, TimerPanel } from './overlays';

beforeEach(() => {
  sessionStorage.clear();
  useSessionStore.setState({ lessons: {}, locked: false, timer: { durationSec: 180, endsAt: null, remainingSec: 120 } });
  usePlayerUi.setState({ timerOpen: false });
});
afterEach(cleanup);

describe('TimerBadge', () => {
  it('is a clickable button for the teacher', () => {
    const onClick = vi.fn();
    render(<TimerBadge onClick={onClick} />);
    const badge = screen.getByRole('button', { name: '타이머 2:00' });
    fireEvent.click(badge);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is a read-only, non-focusable timer in student mode (no onClick)', () => {
    render(<TimerBadge />);
    expect(screen.queryByRole('button')).toBeNull();
    const badge = screen.getByRole('timer', { name: '타이머 2:00' });
    expect(badge.tagName).toBe('SPAN');
    expect(badge).not.toHaveAttribute('tabindex');
  });
});

describe('TimerPanel', () => {
  it('hides its pause/reset controls while student mode is locked', () => {
    usePlayerUi.setState({ timerOpen: true });
    const { rerender } = render(<TimerPanel />);
    expect(screen.getByTestId('timer-panel')).toBeInTheDocument();
    useSessionStore.setState({ locked: true });
    rerender(<TimerPanel />);
    expect(screen.queryByTestId('timer-panel')).toBeNull();
  });
});
