// @vitest-environment jsdom
/** Stage 5 (A02-11): a lab with no assembly — Insect lab list and observe-model hotspots. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { DEFAULT_PREFS, usePlayerUi, usePrefsStore, useSessionStore } from '@/features';
import { routes } from './routes';

const LESSON = 'insect/insect-body-01';
const base = '/labs/insect/lessons/insect-body-01';
const LOAD = { timeout: 10_000 };
function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
const key = (code: string, init: KeyboardEventInit = {}) => act(() => void fireEvent.keyDown(window, { code, key: code, ...init }));
const items = () => screen.getAllByTestId('hotspot-item');
const revealed = () => items().filter((b) => b.dataset.revealed === 'true').length;
const reveals = () => useSessionStore.getState().lessons[LESSON]?.revealed ?? {};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  usePrefsStore.setState({ ...DEFAULT_PREFS });
  useSessionStore.setState({ lessons: {}, locked: false, timer: { durationSec: 180, endsAt: null, remainingSec: 180 } });
  usePlayerUi.setState({ hotspot: null, promptIndex: 0, help: false, blank: false, spotlight: false, timerOpen: false });
});
afterEach(cleanup);

describe('Insect lab (specimenObserve)', { timeout: 20_000 }, () => {
  it('the lab list shows the insect lesson', async () => {
    renderAt('/labs/insect');
    expect(await screen.findByRole('link', { name: /곤충/ }, LOAD)).toBeInTheDocument();
  });

  it('an observe step with a procedural model hosts the 3D specimen (or its media fallback without WebGL)', async () => {
    renderAt(`${base}/observe-spider?band=g3-4`);
    await screen.findByTestId('hotspot-list', undefined, LOAD);
    await waitFor(() => expect(screen.queryByTestId('specimen-host') ?? screen.queryByTestId('specimen-fallback')).not.toBeNull());
    expect(screen.queryByTestId('parts-tray')).toBeNull();
    expect(screen.getAllByRole('button', { name: /이름표 모두 보기/ }).length).toBeGreaterThan(0);
  });

  it('hotspots start hidden; a tap reveals and selects one, showing its description', async () => {
    renderAt(`${base}/observe-ant?band=g3-4`);
    await screen.findByTestId('hotspot-list', undefined, LOAD);
    expect(revealed()).toBe(0);
    expect(screen.queryByTestId('teacher-controls')).toBeInTheDocument();
    expect(screen.queryByTestId('parts-tray')).toBeNull();
    fireEvent.click(items()[1]!);
    expect(items()[1]).toHaveAttribute('data-revealed', 'true');
    expect(screen.getByTestId('hotspot-detail')).toHaveTextContent('가슴');
    expect(screen.getByTestId('hotspot-detail')).toHaveTextContent('다리 6개가 모두 여기에 붙어 있어요.');
    expect(reveals()['observe-ant:hs:thorax']).toBe(true);
  });

  it('V reveals the next label, S / Enter toggle all, Shift+V hides all', async () => {
    renderAt(`${base}/observe-ant?band=g3-4`);
    await screen.findByTestId('hotspot-list', undefined, LOAD);
    const total = items().length;
    key('KeyV');
    expect(items()[0]).toHaveAttribute('data-revealed', 'true');
    expect(revealed()).toBe(1);
    key('KeyS');
    expect(revealed()).toBe(total);
    key('KeyS');
    expect(revealed()).toBe(0);
    key('Enter');
    expect(revealed()).toBe(total);
    key('KeyV', { shiftKey: true });
    expect(revealed()).toBe(0);
  });

  it('student mode: teacher keys are off, but students can still tap to reveal', async () => {
    renderAt(`${base}/observe-ant?band=g3-4`);
    await screen.findByTestId('hotspot-list', undefined, LOAD);
    key('KeyL');
    await screen.findByTestId('lock-badge');
    key('KeyV');
    key('KeyS');
    expect(revealed()).toBe(0);
    expect(screen.queryByRole('button', { name: '이름표 모두 보기' })).toBeNull();
    fireEvent.click(items()[0]!);
    expect(revealed()).toBe(1);
  });

  it('reveal state survives a remount (sessionStorage) and is per step', async () => {
    useSessionStore.getState().setReveals(LESSON, ['observe-ant:hs:head', 'observe-ant:hs:abdomen'], true);
    renderAt(`${base}/observe-ant?band=g3-4`);
    await screen.findByTestId('hotspot-list', undefined, LOAD);
    expect(revealed()).toBe(2);
    cleanup();
    renderAt(`${base}/observe-spider?band=g3-4`);
    await screen.findByTestId('hotspot-list', undefined, LOAD);
    await waitFor(() => expect(revealed()).toBe(0));
  });

  it('presentation: the step question sits in the caption, steps through prompts, and yields to a selected hotspot', async () => {
    renderAt(`${base}/observe-ant?band=g3-4&present=1`);
    const caption = await screen.findByTestId('caption', undefined, LOAD);
    expect(caption).toHaveTextContent('몸은 몇 부분으로 나뉘어 있나요?');
    expect(screen.getByTestId('prompt-index')).toHaveTextContent('1/3');
    expect(screen.getByRole('button', { name: '이전 질문' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '다음 질문' }));
    expect(screen.getByTestId('caption')).toHaveTextContent('다리는 몇 개이고');
    expect(screen.getByTestId('prompt-index')).toHaveTextContent('2/3');
    // Selecting a hotspot replaces the prompt with its description; closing brings the prompt back.
    fireEvent.click(items()[1]!);
    await waitFor(() => expect(screen.getByTestId('hotspot-detail')).toBeInTheDocument());
    expect(screen.queryByTestId('caption')).toBeNull();
    fireEvent.click(screen.getByTestId('hotspot-detail-close'));
    expect(screen.getByTestId('caption')).toHaveTextContent('다리는 몇 개이고');
    // Tapping the selected item again also deselects.
    fireEvent.click(items()[1]!);
    expect(screen.queryByTestId('caption')).toBeNull();
    fireEvent.click(items()[1]!);
    expect(screen.getByTestId('caption')).toBeInTheDocument();
  });

  it('normal mode keeps prompts in the step content, not a caption', async () => {
    renderAt(`${base}/observe-ant?band=g3-4`);
    expect(await screen.findByText('몸은 몇 부분으로 나뉘어 있나요?', undefined, LOAD)).toBeInTheDocument();
    expect(screen.queryByTestId('prompt-index')).toBeNull();
  });
});
