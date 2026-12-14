// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { resolveText } from '@/contracts';
import { compileLessonAssembly, getCatalogForLab, getLesson, listLessons, loadBundledContent, stepsForBand } from '@/content-loader';
import { routes } from './routes';
import { DEFAULT_PREFS, usePrefsStore } from '@/features';

const index = loadBundledContent().index;
const firstLesson = listLessons(index, { labId: 'making', includeDrafts: true })[0];

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const press = (code: string, key = code) => fireEvent.keyDown(window, { code, key });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  usePrefsStore.setState({ ...DEFAULT_PREFS });
});
afterEach(cleanup);

describe('app routes (smoke)', () => {
  it('home shows the product title and every lab enabled (drafts included in dev/test)', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'SciencePlay Lab' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '만들기 실험실' })).toHaveAttribute('href', '/labs/making');
    expect(screen.getByRole('link', { name: '곤충 실험실' })).toHaveAttribute('href', '/labs/insect');
    expect(screen.getByRole('link', { name: '식물 실험실' })).toHaveAttribute('href', '/labs/plant');
    expect(screen.getByRole('link', { name: '동물 실험실' })).toHaveAttribute('href', '/labs/animal');
    expect(screen.queryByText('곧 만나요')).toBeNull();
  });

  it('lesson list filters by grade and remembers it', async () => {
    expect(firstLesson).toBeDefined();
    if (!firstLesson) return;
    const router = renderAt('/labs/making');
    const group = await screen.findByRole('group', { name: '학년' });
    fireEvent.click(within(group).getByRole('button', { name: '3학년' }));
    expect(router.state.location.search).toBe('?grade=3');
    expect(usePrefsStore.getState().lastGrade).toBe(3);
    const expected = listLessons(index, { labId: 'making', grade: 3, includeDrafts: true });
    expect(await screen.findAllByRole('heading', { level: 2 })).toHaveLength(expected.length);
  });

  it('the webtoon URL renders the student webtoon page, not the player, outside the small-screen notice', async () => {
    renderAt('/labs/making/lessons/gear-spinner-01/webtoon');
    expect(await screen.findByRole('heading', { level: 1, name: '세 번째 톱니바퀴의 비밀' })).toBeInTheDocument();
    expect(screen.queryByTestId('player')).toBeNull();
    expect(screen.queryByText('큰 화면에서 사용해 주세요')).toBeNull();
  });

  it('lesson overview links to the first step of the player', async () => {
    if (!firstLesson) return;
    const slug = firstLesson.id.split('/')[1] ?? '';
    renderAt(`/labs/making/lessons/${slug}`);
    const start = await screen.findByRole('link', { name: /수업 시작/ });
    const lesson = getLesson(index, firstLesson.id);
    const first = lesson ? stepsForBand(lesson, firstLesson.gradeBands[0] ?? 'g3-4')[0] : undefined;
    expect(start.getAttribute('href')).toContain(`/labs/making/lessons/${slug}/${first?.id}`);
  });
});

describe('phase stepper', () => {
  it('renders one button per step for every lesson (all steps reachable)', async () => {
    for (const l of listLessons(index, { labId: 'making', includeDrafts: true })) {
      const lesson = getLesson(index, l.id);
      const b = l.gradeBands[0] ?? 'g3-4';
      const steps = lesson ? stepsForBand(lesson, b) : [];
      const last = steps.at(-1);
      if (!last) continue;
      renderAt(`/labs/making/lessons/${l.id.split('/')[1]}/${last.id}?band=${b}`);
      const nav = await screen.findByTestId('phase-stepper');
      const current = within(nav).getByRole('button', { current: 'step' });
      expect(current).toHaveAccessibleName(new RegExp(`${steps.length}단계 / ${steps.length}`));
      cleanup();
    }
  });
});

describe('lesson player (smoke)', () => {
  const lesson = firstLesson ? getLesson(index, firstLesson.id) : undefined;
  const band = lesson?.gradeBands[0] ?? 'g3-4';
  const steps = lesson ? stepsForBand(lesson, band) : [];
  const slug = lesson?.id.split('/')[1] ?? '';
  const at = (stepId: string) => `/labs/making/lessons/${slug}/${stepId}?band=${band}`;

  it('renders the intro step and moves with arrow / PageDown keys (deep-linkable URL)', async () => {
    const [s0, s1] = steps;
    if (!s0 || !s1) return;
    const router = renderAt(at(s0.id));
    expect(await screen.findByRole('heading', { level: 2, name: resolveText(s0.title, band) })).toBeInTheDocument();
    act(() => {
      press('PageDown');
    });
    await waitFor(() => expect(router.state.location.pathname).toBe(`/labs/making/lessons/${slug}/${s1.id}`));
    expect(usePrefsStore.getState().positions[firstLesson!.id]?.stepId).toBe(s1.id);
  });

  it('redirects an unknown step id to the first step', async () => {
    const s0 = steps[0];
    if (!s0) return;
    const router = renderAt(at('no-such-step'));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/labs/making/lessons/${slug}/${s0.id}`));
  });

  it('reveals a hint with H on a step that has hints', async () => {
    const step = steps.find((s) => (s.hints?.length ?? 0) > 0);
    if (!step) return;
    renderAt(at(step.id));
    await screen.findByTestId('teacher-controls');
    act(() => {
      press('KeyH', 'h');
    });
    const list = await screen.findByTestId('hint-list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
  });

  it('reveals the quiz answer with S (teacher reveal)', async () => {
    const quiz = steps.find((s) => s.kind === 'quiz');
    if (!quiz) return;
    renderAt(at(quiz.id));
    await screen.findByText(/문제 1 \//);
    expect(screen.queryByText('정답', { selector: 'span' })).toBeNull();
    act(() => {
      press('KeyS', 's');
    });
    expect(await screen.findAllByText('정답', { selector: 'span' })).not.toHaveLength(0);
  });

  it('student mode hides teacher controls and ignores step keys', async () => {
    const [s0] = steps;
    if (!s0) return;
    const router = renderAt(at(s0.id));
    await screen.findByTestId('teacher-controls');
    act(() => {
      press('KeyL', 'l');
    });
    expect(await screen.findByTestId('lock-badge')).toBeInTheDocument();
    expect(screen.queryByTestId('teacher-controls')).toBeNull();
    // §4.1: no navigation, band switch, presentation or settings in the top bar while locked.
    expect(screen.queryByRole('link', { name: '레슨 소개로' })).toBeNull();
    expect(screen.queryByRole('link', { name: '설정' })).toBeNull();
    expect(screen.queryByRole('group', { name: '수준' })).toBeNull();
    expect(screen.queryByRole('tab', { name: '교사용' })).toBeNull();
    for (const b of within(screen.getByTestId('phase-stepper')).getAllByRole('button')) expect(b).toBeDisabled();
    act(() => {
      press('KeyT', 't');
    });
    expect(screen.queryByTestId('timer-panel')).toBeNull();
    act(() => {
      press('ArrowRight');
    });
    expect(router.state.location.pathname).toBe(`/labs/making/lessons/${slug}/${s0.id}`);
    // L unlocks again (also keeps the in-memory session store clean for later tests).
    act(() => {
      press('KeyL', 'l');
    });
    expect(await screen.findByTestId('teacher-controls')).toBeInTheDocument();
  });
});

describe('player · Stage 2 engine wiring', () => {
  it('assemble step shows goal progress, undo/redo, solution demo and the parts tray', async () => {
    renderAt('/labs/making/lessons/gear-car-01/build-02?band=g5-6');
    const progress = await screen.findByTestId('goal-progress');
    const bar = within(progress).getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    // n/m counts this step's own goals only (stepGoalCount), not the carried ones
    const total = Number(bar.getAttribute('aria-valuemax'));
    const plan = compileLessonAssembly(getLesson(index, 'making/gear-car-01')!, 'g5-6', getCatalogForLab(index, 'making')!);
    expect(total).toBe(plan.steps.find((x) => x.stepId === 'build-02')!.stepGoalCount);
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '다시 하기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /조립 시연/ })).toBeInTheDocument();
  });

  it('experiment step shows sim controls and the record table; entries persist in the session', async () => {
    renderAt('/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6');
    const table = await screen.findByTestId('record-table');
    const cells = within(table).getAllByRole('combobox').concat(within(table).queryAllByRole('spinbutton'));
    expect(cells.length).toBeGreaterThan(0);
    const first = cells[0]!;
    const value = first.tagName === 'SELECT' ? (first.querySelectorAll('option')[1]?.getAttribute('value') ?? '') : '3';
    fireEvent.change(first, { target: { value } });
    expect(sessionStorage.getItem('tw:session:v1')).toContain('exp-gear-pair:');
  });
});

describe('player · student lock on 3D steps', () => {
  it('L disables the record table and the solution demo', async () => {
    renderAt('/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6');
    const table = await screen.findByTestId('record-table');
    act(() => {
      press('KeyL', 'l');
    });
    await screen.findByTestId('lock-badge');
    for (const el of within(table).getAllByRole('combobox').concat(within(table).queryAllByRole('spinbutton'))) expect(el).toBeDisabled();
    act(() => {
      press('KeyL', 'l');
    });
    await screen.findByTestId('teacher-controls');
    expect(within(table).getAllByRole('combobox')[0]).toBeEnabled();
  });
});

describe('lab page ordering', () => {
  it('lists lessons in the lab lessonOrder (Stage 3 curriculum order)', async () => {
    renderAt('/labs/making');
    const headings = await screen.findAllByRole('heading', { level: 2 });
    const order = index.labs.get('making')!.lessonOrder;
    const titles = order
      .map((id) => index.lessons.get(id))
      .filter((l) => !!l)
      .map((l) => resolveText(l.title, l.gradeBands[0]!));
    expect(headings.map((h) => h.textContent)).toEqual(titles);
  });
});

describe('dev routes', () => {
  it('#/dev/workspace is routed in dev builds', () => {
    const router = renderAt('/dev/workspace?perf=60');
    expect(router.state.matches.at(-1)?.route.path).toBe('dev/workspace');
  });
});
