import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router';
import { usePrefsStore } from '../shared/prefs-store';
import { t, toast } from '@/ui';
import { noteEscHandled, useFullscreen } from '../presentation/use-fullscreen';
import { usePinRequired } from '../presentation/use-pin';
import { KIND_LABEL, PHASE_ORDER, hostsWorkspace, showsWorkspace } from '../shared/kind';
import { stepPath } from '../shared/lesson-urls';
import type { KeyBinding } from './keyboard';
import { forBand, usePlayer } from './player-context';
import { timerRemaining, useSessionStore } from './session-store';
import { usePlayerUi } from './ui-store';
import { stepSpecimen, useHotspots } from './hotspots';
import { usePlayback } from './playback-store';
import { workspaceBridge } from './workspace-bridge';
import { useEngineHistory } from './use-engine';

const NAV_DEBOUNCE_MS = 250;

export interface PlayerControls {
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  first: () => void;
  last: () => void;
  hint: () => void;
  hintTotal: number;
  hintsRevealed: number;
  solution: () => void;
  canSolution: boolean;
  /** Observe step with model hotspots: S/Enter toggle all labels, V reveals the next, Shift+V hides all. */
  hasHotspots: boolean;
  canCamera: boolean;
  revealNextHotspot: () => void;
  hideAllHotspots: () => void;
  requestReset: () => void;
  confirmReset: () => void;
  canReset: boolean;
  toggleLock: () => void;
  toggleTimer: () => void;
  toggleSpotlight: () => void;
  toggleBlank: () => void;
  togglePresent: () => void;
  toggleHelp: () => void;
  togglePanel: () => void;
  escape: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Undo/redo/edit controls apply (3D assemble step with an engine). */
  canEdit: boolean;
  /** The step has reference build commands to animate ("조립 시연"); false for e.g. sticker/check steps. */
  canPlaySolution: boolean;
  playSolution: () => void;
  bindings: readonly KeyBinding[];
}

/** All teacher actions, shared by the control bar, the presentation dock and the keyboard dispatcher. */
export function usePlayerControls(): PlayerControls {
  const { lesson, labId, slug, band, steps, stepIndex, step, presenting, runtime } = usePlayer();
  const engine = runtime?.engine ?? null;
  const history = useEngineHistory(engine);
  const navigate = useNavigate();
  const { enter, exit } = useFullscreen();
  const lastNav = useRef(0);
  const lessonId = lesson.id;

  const session = useSessionStore();
  const ui = usePlayerUi();
  const setPref = usePrefsStore((s) => s.setPref);
  const panelCollapsed = usePrefsStore((s) => s.panelCollapsed);
  const pinRequired = usePinRequired();

  const hints = forBand(step.hints, band);
  const hotspots = useHotspots();
  const hintsRevealed = session.lessons[lessonId]?.hints[step.id] ?? 0;
  const quizItems = step.kind === 'quiz' ? forBand(step.items, band) : [];
  const quizIndex = Math.min(session.lessons[lessonId]?.quizIndex[step.id] ?? 0, Math.max(0, quizItems.length - 1));

  const go = useCallback(
    (i: number, present = presenting) => {
      const target = steps[Math.max(0, Math.min(steps.length - 1, i))];
      if (target) void navigate(stepPath(labId, slug, target.id, { band, present }));
    },
    [steps, navigate, labId, slug, band, presenting],
  );

  const debounced = (fn: () => void) => () => {
    const now = Date.now();
    if (now - lastNav.current < NAV_DEBOUNCE_MS) return;
    lastNav.current = now;
    fn();
  };

  const next = debounced(() => {
    if (step.kind === 'quiz' && quizIndex < quizItems.length - 1) {
      session.setQuizIndex(lessonId, step.id, quizIndex + 1);
      return;
    }
    if (stepIndex >= steps.length - 1) {
      toast(t('player.lastStep'));
      return;
    }
    go(stepIndex + 1);
  });
  const prev = debounced(() => {
    if (step.kind === 'quiz' && quizIndex > 0) {
      session.setQuizIndex(lessonId, step.id, quizIndex - 1);
      return;
    }
    go(stepIndex - 1);
  });

  const hint = () => {
    if (hints.length === 0) {
      toast(t('player.noHints'));
      return;
    }
    session.revealHint(lessonId, step.id, hints.length);
    ui.set({ tab: 'hints' });
  };

  const hasHotspots = hotspots.hotspots.length > 0;
  const canSolution = step.kind === 'quiz' || step.kind === 'assemble' || step.kind === 'experiment' || hasHotspots;
  const solution = () => {
    if (hasHotspots) {
      // Observe with a model: S / Enter / the dock eye toggle all hotspot labels (Stage 5).
      hotspots.toggleAll();
    } else if (step.kind === 'quiz') {
      const item = quizItems[quizIndex];
      if (item) session.toggleReveal(lessonId, `${step.id}:${item.id}`);
    } else if (step.kind === 'experiment') {
      session.toggleReveal(lessonId, `${step.id}:expected`);
    } else if (step.kind === 'assemble') {
      const on = !(session.lessons[lessonId]?.solution[step.id] ?? false);
      session.setSolution(lessonId, step.id, on);
      workspaceBridge.current?.showGhost(on);
    }
  };

  // Observe assembly steps (CR-12) reset with their own 「처음 자리로」: a driving simulation locks the engine.
  const canReset = hostsWorkspace(step.kind);
  /** Camera menu: every 3D workspace (incl. observe assembly steps) and 3D specimens. */
  const canCamera = showsWorkspace(step) || !!stepSpecimen(step);
  const requestReset = () => {
    if (canReset) ui.set({ confirmReset: true });
  };
  const confirmReset = () => {
    ui.set({ confirmReset: false });
    usePlayback.getState().cancel();
    session.setSolution(lessonId, step.id, false);
    workspaceBridge.current?.showGhost(false);
    // Features own the assembly load (works without WebGL); the scene resets camera/selection/ghost.
    runtime?.reset(step.id);
    workspaceBridge.current?.resetToStepStart();
  };

  const canEdit = !!engine && step.kind === 'assemble';
  const canPlaySolution = canEdit && (runtime?.stepPlan(step.id)?.solution.length ?? 0) > 0;
  const undo = () => {
    if (canEdit && history.canUndo) engine.undo();
  };
  const redo = () => {
    if (canEdit && history.canRedo) engine.redo();
  };
  const playSolution = () => {
    if (canPlaySolution) workspaceBridge.current?.playSolution();
  };

  const togglePresent = () => {
    if (presenting) {
      void exit();
      go(stepIndex, false);
    } else {
      void enter();
      go(stepIndex, true);
    }
  };

  /** `1`…`7`: first step of that phase (ui-design-guide §2 phase model, §4). */
  const jumpToPhase = (n: number) =>
    debounced(() => {
      const kind = PHASE_ORDER[n - 1];
      const i = steps.findIndex((s) => s.kind === kind);
      if (i < 0) toast(t('player.noPhase', { phase: t(KIND_LABEL[kind ?? 'intro']) }));
      else go(i);
    })();

  /** Shift+T: start, pause or resume the timer without opening the panel. */
  const timerStartPause = () => {
    const { timer, startTimer, pauseTimer, resumeTimer } = useSessionStore.getState();
    const remaining = timerRemaining(timer, Date.now());
    if (timer.endsAt !== null) pauseTimer();
    else if (remaining === timer.durationSec || remaining === 0) startTimer(timer.durationSec);
    else resumeTimer();
  };

  /** Enter = S on quiz steps (bound only there; the dispatcher leaves Enter on a focused control alone). */
  const enterReveal = () => {
    if (step.kind === 'quiz' || hasHotspots) solution();
  };

  // The dispatcher only gets here for an unmodified, non-repeat Esc outside a dialog and not in student
  // mode; noting it lets the browser's own fullscreen exit for the same press be ignored.
  const escape = () => {
    if (ui.closeTop()) {
      noteEscHandled();
      return;
    }
    if (presenting) {
      noteEscHandled();
      togglePresent();
    }
  };

  const controls = {
    next,
    prev,
    goTo: (i: number) => go(i),
    first: () => go(0),
    last: () => go(steps.length - 1),
    hint,
    hintTotal: hints.length,
    hintsRevealed,
    solution,
    canSolution,
    requestReset,
    confirmReset,
    canReset,
    canCamera,
    // With a PIN configured, L in student mode opens the PIN dialog instead of unlocking.
    toggleLock: () => {
      if (session.locked && pinRequired) ui.set({ pinOpen: true });
      else session.setLocked(!session.locked);
    },
    toggleTimer: () => ui.set({ timerOpen: !ui.timerOpen }),
    timerStartPause,
    jumpToPhase,
    enterReveal,
    hasHotspots,
    revealNextHotspot: hotspots.revealNext,
    hideAllHotspots: hotspots.hideAll,
    toggleSpotlight: () => ui.set({ spotlight: !ui.spotlight }),
    toggleBlank: () => ui.set({ blank: !ui.blank }),
    togglePresent,
    toggleHelp: () => ui.set({ help: !ui.help }),
    togglePanel: () => setPref('panelCollapsed', !panelCollapsed),
    escape,
    undo,
    redo,
    canPlaySolution,
    canUndo: canEdit && history.canUndo,
    canRedo: canEdit && history.canRedo,
    canEdit,
    playSolution,
  };

  const bindings: KeyBinding[] = session.locked
    ? [{ key: 'l', run: controls.toggleLock }]
    : [
        { key: 'arrowright', run: controls.next },
        { key: 'pagedown', run: controls.next },
        { key: 'space', run: controls.next },
        { key: 'n', run: controls.next },
        { key: 'arrowleft', run: controls.prev },
        { key: 'pageup', run: controls.prev },
        { key: 'p', run: controls.prev },
        { key: 'home', run: controls.first },
        { key: 'end', run: controls.last },
        { key: 'h', run: controls.hint },
        { key: 's', run: controls.solution },
        { key: 'r', run: controls.requestReset },
        { key: 'l', run: controls.toggleLock },
        { key: 't', run: controls.toggleTimer },
        { key: 't', shift: true, run: controls.timerStartPause },
        // Observe-model hotspots (Stage 5): V reveals the next label, Shift+V hides all. Off in student mode.
        ...(controls.hasHotspots ? [{ key: 'v', run: controls.revealNextHotspot }, { key: 'v', shift: true, run: controls.hideAllHotspots }] : []),
        ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ key: String(n), run: () => controls.jumpToPhase(n) })),
        ...(step.kind === 'quiz' || controls.hasHotspots
          ? [
              { key: 'enter', run: controls.enterReveal },
              { key: 'numpadenter', run: controls.enterReveal },
            ]
          : []),
        { key: 'z', run: controls.toggleSpotlight },
        { key: 'f', run: controls.togglePresent },
        { key: 'f5', run: controls.togglePresent },
        { key: 'f5', shift: true, run: controls.togglePresent },
        { key: 'escape', run: controls.escape },
        { key: 'b', run: controls.toggleBlank },
        { key: '.', run: controls.toggleBlank },
        { key: '/', shift: true, run: controls.toggleHelp },
        { key: 'backslash', run: controls.togglePanel },
        ...(canEdit
          ? [
              { key: 'z', mod: true, run: undo },
              { key: 'z', mod: true, shift: true, run: redo },
              { key: 'y', mod: true, run: redo },
            ]
          : []),
      ];

  return { ...controls, bindings };
}
