import { ChevronLeft, ChevronRight, Clapperboard, PanelRightClose, PanelRightOpen, SkipForward, Square } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Navigate, useBlocker, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { resolveText, type AssembleStep, type ExperimentStep, type ObserveStep } from '@/contracts';
import { getCatalogForLab, getLesson, stepsForBand } from '@/content-loader';
import { WorkspaceProvider } from '@/scene';
import { useContent } from '../shared/content';
import { usePrefsStore } from '../shared/prefs-store';
import { Button, ConfirmDialog, IconButton, RichText, StateMessage, announce, cn, t, toast } from '@/ui';
import { BlankScreen, HelpOverlay, LockBadge, PinDialog, Spotlight, TimeUpOverlay, TimerBadge, TimerPanel } from '../presentation/overlays';
import { lastFullscreenChange, useFullscreen } from '../presentation/use-fullscreen';
import { PageHeader } from '../shared/PageHeader';
import { KIND_COLOR, KIND_LABEL, hostsWorkspace, observeAssembly, showsWorkspace } from '../shared/kind';
import { chooseBand, labPath, lessonIdFrom, lessonPath, stepPath } from '../shared/lesson-urls';
import { HintList, TeacherNotesList } from './HintPanel';
import { createKeyboardDispatcher, type KeyboardDispatcher } from './keyboard';
import { PlayerContext, forBand, usePlayer, useText, type PlayerContextValue } from './player-context';
import { useSessionStore } from './session-store';
import { StepContent, StepInstruction } from './StepContent';
import { TeacherControlBar } from './TeacherControlBar';
import { TopBar } from './TopBar';
import { OVERLAY_STACK, usePlayerUi, type OverlayKey, type PanelTab } from './ui-store';
import { usePlayerControls, type PlayerControls } from './use-player-controls';
import { WorkspaceHost } from './WorkspaceHost';
import { getLessonRuntime } from './lesson-runtime';
import { usePlayback } from './playback-store';
import { SpecimenHost } from './SpecimenHost';
import { CookingHost } from './CookingHost';
import { CookingPhotoRail } from './CookingPhotoRail';
import { stepCookingModel, stepSpecimen } from './hotspots';
import { HotspotDetail, HotspotList } from './steps/HotspotPanel';
import { ResumeBanner } from './ResumeBanner';
import { useGoalProgress, type GoalProgress as Progress } from './use-engine';
import { ExperimentProvider, RecordTable } from './experiment';
import { ObserveSimProvider } from './observe-sim';
import { GoalProgress } from './GoalProgress';

function RedirectToFirst({ to }: { to: string }) {
  useEffect(() => toast(t('player.stepNotFound')), []);
  return <Navigate to={to} replace />;
}

export default function PlayerPage() {
  const { labId = '', lessonSlug = '', stepId = '' } = useParams();
  const [params] = useSearchParams();
  const index = useContent();
  const lastGrade = usePrefsStore((s) => s.lastGrade);
  const lesson = getLesson(index, lessonIdFrom(labId, lessonSlug));
  const catalog = getCatalogForLab(index, labId);

  if (!lesson) {
    return (
      <>
        <PageHeader title={t('overview.notFound')} backTo={labPath(labId)} backLabel={t('nav.lessonList')} />
        <StateMessage title={t('overview.notFound')} className="min-h-[50vh]" />
      </>
    );
  }
  const band = chooseBand(lesson.gradeBands, params.get('band'), lastGrade);
  const steps = stepsForBand(lesson, band);
  const presenting = params.get('present') === '1';
  const stepIndex = steps.findIndex((s) => s.id === stepId);
  const step = steps[stepIndex];
  if (!step) {
    const first = steps[0];
    return first ? <RedirectToFirst to={stepPath(labId, lessonSlug, first.id, { band, present: presenting })} /> : <Navigate to={lessonPath(labId, lessonSlug)} replace />;
  }

  const runtime = catalog ? getLessonRuntime(lesson, band, catalog) : null;
  const ctx: PlayerContextValue = { index, lesson, labId, slug: lessonSlug, band, steps, stepIndex, step, presenting, runtime };
  return (
    <WorkspaceProvider>
      <PlayerContext value={ctx}>
        <PlayerView />
      </PlayerContext>
    </WorkspaceProvider>
  );
}

function useStepSideEffects() {
  const { lesson, labId, slug, steps, stepIndex, step, band } = usePlayer();
  const setPosition = usePrefsStore((s) => s.setPosition);
  const markTaught = usePrefsStore((s) => s.markTaught);
  const setUi = usePlayerUi((s) => s.set);
  useEffect(() => {
    setPosition(lesson.id, { labId, lessonSlug: slug, stepId: step.id, stepNumber: stepIndex + 1, band });
    announce(t('player.announceStep', { n: stepIndex + 1, total: steps.length, kind: t(KIND_LABEL[step.kind]), title: resolveText(step.title, band) }));
    setUi({ tab: hostsWorkspace(step.kind) ? 'instruction' : 'hints', promptIndex: 0 });
  }, [lesson.id, step.id, stepIndex, steps.length, labId, slug, band, step.kind, step.title, setPosition, setUi]);
  useEffect(() => markTaught(lesson.id), [lesson.id, markTaught]);
}

function useKeyboard(controls: PlayerControls): KeyboardDispatcher {
  const [dispatcher] = useState(createKeyboardDispatcher);
  const overlayOpen = usePlayerUi((s) => s.blank || s.help || s.confirmReset);
  const locked = useSessionStore((s) => s.locked);
  const { step } = usePlayer();
  // A specimen registers camera keys only (Q/E, +/-, 0/C): safe to keep in student mode (Stage 5).
  const cameraOnly = !!stepSpecimen(step);
  // Layout effect: bindings match the committed render before the browser can deliver the next key.
  // A passive effect could lag behind paint under load, so F right after Esc left presentation still
  // ran the old `presenting === true` toggle and left it again (Stage 6 QA :530).
  useLayoutEffect(() => {
    dispatcher.setTeacherBindings(controls.bindings);
  });
  useEffect(() => {
    // Student lock: scene keys ([ ] Delete Backspace, undo) are ignored too — except a specimen's camera keys.
    dispatcher.setSceneEnabled(!overlayOpen && (!locked || cameraOnly));
  }, [dispatcher, overlayOpen, locked, cameraOnly]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => void dispatcher.handle(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatcher]);
  return dispatcher;
}

/**
 * Keeps ?present in sync when the browser leaves fullscreen. In fullscreen the browser takes Esc for
 * itself (Firefox and Safari never deliver that keydown, Chrome neither), so leaving fullscreen is
 * treated like our Esc: close the top overlay first and stay in presentation, otherwise leave it.
 * (Stage 6: Esc did not close Blank/Help/Reset in fullscreen Firefox/WebKit.) Where the browser
 * delivers the keydown in fullscreen too, the pair counts once — see fullscreen-esc.ts.
 */
function usePresentationSync(controls: PlayerControls) {
  const { presenting, labId, slug, step, band } = usePlayer();
  const { isFullscreen, enter } = useFullscreen();
  const navigate = useNavigate();
  const { key: locationKey } = useLocation();
  const was = useRef(isFullscreen);
  const tried = useRef(false);
  useEffect(() => {
    if (presenting && !tried.current) {
      tried.current = true;
      // Only right after an in-app click into presentation (overview "발표", a link): a fresh load or
      // reload ('default' location key) never carries a gesture, so browsers reject the request. Under
      // Playwright tracing, Firefox reports a gesture anyway and went fullscreen at its window size
      // (1366×768), not the test's 1920×1080 viewport. Older Safari has no userActivation: just try.
      const activation = (navigator as { userActivation?: UserActivation }).userActivation;
      if (locationKey !== 'default' && (!activation || activation.isActive)) void enter();
    }
  }, [presenting, enter, locationKey]);
  useEffect(() => {
    const left = was.current && !isFullscreen && presenting;
    was.current = isFullscreen;
    // Only a person leaving fullscreen is an Esc: not our own exit (it can land late, after F
    // re-entered), nor the browser leaving after an Esc keydown we already handled (fullscreen-esc.ts).
    if (!left || lastFullscreenChange() !== 'user') return;
    if (!usePlayerUi.getState().closeTop()) void navigate(stepPath(labId, slug, step.id, { band }), { replace: true });
  }, [isFullscreen, presenting, navigate, labId, slug, step.id, band]);
  return { isFullscreen, controls };
}

/** Loads the step's assembly on entry and snapshots it on exit; toasts when the goals are met. */
function useStepAssembly() {
  const { runtime, step, band, lesson } = usePlayer();
  const is3D = showsWorkspace(step);
  useEffect(() => {
    if (!runtime || !is3D) return;
    // Read once per entry (not reactive): later trial switches go through runtime.loadTrial.
    const stored = useSessionStore.getState().lessons[lesson.id]?.activeTrial?.[step.id];
    const visible = step.kind === 'experiment' ? forBand(step.trials, band) : [];
    const trial = visible.find((x) => x.id === stored)?.id ?? visible[0]?.id;
    const r = runtime.enter(step.id, trial);
    if (r && !r.ok && r.reason === 'load-failed') toast(t('reason.load-failed'));
    return () => runtime.leave(step.id);
  }, [runtime, step, is3D, lesson.id, band]);
  const plan = runtime?.stepPlan(step.id);
  const goals = plan?.kind === 'assemble' ? plan.goals : undefined;
  const progress = useGoalProgress(runtime?.engine ?? null, goals, plan?.stepGoalCount);
  const satisfied = progress?.satisfied ?? false;
  const key = `${step.id}|${band}`;
  // Toast only on a false → true transition within the same step (not when revisiting a done step).
  const prev = useRef({ key, satisfied });
  useEffect(() => {
    if (prev.current.key === key && satisfied && !prev.current.satisfied) {
      toast(t('player.goalDone'));
      announce(t('player.goalDone'));
    }
    prev.current = { key, satisfied };
  }, [key, satisfied]);
  return progress;
}

/**
 * Student mode guards accidental navigation (§4.1): the browser's leave prompt on reload/close and
 * an in-app Back/route block with "선생님께 말씀하세요". A deterrent, not security.
 */
function useStudentModeGuard(locked: boolean) {
  const blocker = useBlocker(locked);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    toast(t('player.askTeacher'));
    blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!locked) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [locked]);
}

function PlayerView() {
  const { step, presenting, runtime } = usePlayer();
  const engine = runtime?.engine ?? null;
  const progress = useStepAssembly();
  const controls = usePlayerControls();
  const dispatcher = useKeyboard(controls);
  const { isFullscreen } = usePresentationSync(controls);
  useStepSideEffects();
  const locked = useSessionStore((s) => s.locked);
  useStudentModeGuard(locked);
  const confirmOpen = usePlayerUi((s) => s.confirmReset);
  const setUi = usePlayerUi((s) => s.set);
  const is3D = showsWorkspace(step);

  const specimen = stepSpecimen(step);
  const cookingModel = stepCookingModel(step);
  // CR-12: an observe step showing the build so far uses the specimen layout (3D on top, prompts below).
  const assemblyView = observeAssembly(step);
  const workspace = is3D ? (
    <WorkspaceHost step={step as AssembleStep | ExperimentStep | ObserveStep} engine={engine} registerKeys={dispatcher.registerSceneKeys} className="h-full w-full bg-viewport-bg" />
  ) : specimen ? (
    <SpecimenHost
      key={step.id}
      model={specimen}
      registerKeys={dispatcher.registerSceneKeys}
      className="h-full w-full"
      // Normal mode: the selected hotspot's description sits on the 3D view (presentation puts it above the dock).
      overlay={presenting ? undefined : <HotspotDetail className="absolute bottom-3 left-3 z-20" />}
    />
  ) : cookingModel ? (
    <CookingHost key={step.id} model={cookingModel} className="h-full w-full" />
  ) : null;

  const renderOverlay = (k: OverlayKey): ReactNode => {
    switch (k) {
      case 'help':
        return <HelpOverlay />;
      case 'confirmReset':
        return (
          <ConfirmDialog
            open={confirmOpen}
            title={t('player.reset')}
            body={t('player.resetConfirm')}
            confirmLabel={t('common.confirm')}
            cancelLabel={t('common.cancel')}
            onConfirm={controls.confirmReset}
            onCancel={() => setUi({ confirmReset: false })}
          />
        );
      case 'pinOpen':
        return <PinDialog />;
      case 'timeUp':
        return <TimeUpOverlay />;
      case 'blank':
        return <BlankScreen />;
      case 'spotlight':
        return <Spotlight />;
      case 'timerOpen':
        return <TimerPanel />;
    }
  };

  const body = (
    <div className="h-dvh overflow-hidden" data-present={presenting} data-testid="player">
      {presenting ? (
        <PresentationLayout controls={controls} workspace={workspace} locked={locked} progress={progress} />
      ) : (
        <div className="flex h-full flex-col">
          <TopBar controls={controls} isFullscreen={isFullscreen} locked={locked} />
          <div className="flex min-h-0 flex-1">
            <main className="min-w-0 flex-1 overflow-auto" id="main">
              {specimen || assemblyView || cookingModel ? (
                // Observe with a 3D specimen or the assembly so far: 3D on top, hotspots / prompts below.
                <div className="flex h-full flex-col">
                  <div className="h-[55%] min-h-72 shrink-0">{workspace}</div>
                  <div className="min-h-0 flex-1 overflow-auto">
                    <StepContent step={step} />
                  </div>
                </div>
              ) : (
                (workspace ?? <StepContent step={step} />)
              )}
            </main>
            <SidePanel controls={controls} progress={progress} />
          </div>
          {locked ? (
            <div className="flex min-h-18 items-center justify-center border-t border-border bg-surface">
              <LockBadge />
            </div>
          ) : (
            <TeacherControlBar controls={controls} />
          )}
        </div>
      )}
      {!locked && <ResumeBanner />}
      {/* Overlays bottom-up from the same list Esc closes top-down (ui-store OVERLAY_STACK). */}
      {[...OVERLAY_STACK].reverse().map((k) => (
        <Fragment key={k}>{renderOverlay(k)}</Fragment>
      ))}
    </div>
  );
  if (step.kind === 'experiment') {
    return (
      <ExperimentProvider key={step.id} step={step}>
        {body}
      </ExperimentProvider>
    );
  }
  return step.kind === 'observe' && assemblyView?.simulation ? (
    <ObserveSimProvider key={step.id} step={step}>
      {body}
    </ObserveSimProvider>
  ) : (
    body
  );
}

function SidePanel({ controls, progress }: { controls: PlayerControls; progress: Progress | null }) {
  const { step, band } = usePlayer();
  const tx = useText();
  const cookingPhotos = stepCookingModel(step) && step.media && step.media.length > 0 ? step.media : null;
  const collapsed = usePrefsStore((s) => s.panelCollapsed);
  const tab = usePlayerUi((s) => s.tab);
  const setUi = usePlayerUi((s) => s.set);
  const locked = useSessionStore((s) => s.locked);
  const is3D = hostsWorkspace(step.kind);
  // Student mode (ui-design-guide §4.1): no teacher notes, no hint reveal.
  const tabs: PanelTab[] = [...(is3D ? (['instruction'] as const) : []), 'hints', ...(locked ? [] : (['teacher'] as const))];
  const active = tabs.includes(tab) ? tab : (tabs[0] ?? 'hints');
  const label = { instruction: t('player.tabInstruction'), hints: t('player.tabHints'), teacher: t('player.tabTeacher') };

  if (collapsed) {
    return (
      <aside className="flex w-14 flex-col items-center border-l border-border bg-surface py-2">
        <IconButton label={t('player.panelExpand')} shortcut="\" variant="ghost" icon={<PanelRightOpen aria-hidden className="size-6" />} onClick={controls.togglePanel} />
      </aside>
    );
  }
  return (
    <aside className="flex w-[21rem] shrink-0 flex-col border-l border-border bg-surface xl:w-[23rem] 2xl:w-[27.5rem]" aria-label={tx(step.title)} data-testid="side-panel">
      <div className="flex items-center gap-1 border-b border-border px-2">
        <div role="tablist" className="flex flex-1 gap-1">
          {tabs.map((k) => (
            <button
              key={k}
              role="tab"
              type="button"
              aria-selected={active === k}
              onClick={() => setUi({ tab: k })}
              className={cn('min-h-12 border-b-4 px-3 text-lg font-bold', active === k ? 'border-accent text-accent' : 'border-transparent text-ink-muted hover:text-ink')}
            >
              {label[k]}
              {k === 'hints' && controls.hintTotal > 0 && <span className="tabular ml-1 text-sm">{controls.hintsRevealed}/{controls.hintTotal}</span>}
            </button>
          ))}
        </div>
        <IconButton label={t('player.panelCollapse')} shortcut="\" variant="ghost" icon={<PanelRightClose aria-hidden className="size-6" />} onClick={controls.togglePanel} />
      </div>
      <div role="tabpanel" className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-5">
        {active === 'instruction' && (
          <>
            <span className="self-start rounded-full px-3 py-0.5 text-base font-bold text-white" style={{ background: KIND_COLOR[step.kind] }}>
              {t(KIND_LABEL[step.kind])}
            </span>
            <h2 className="text-2xl 2xl:text-3xl">{tx(step.title)}</h2>
            <GoalProgress progress={progress} />
            <StepInstruction step={step} />
            {controls.canPlaySolution && <SolutionPlayback onPlay={controls.playSolution} locked={locked} />}
            {step.kind === 'experiment' && <RecordTable />}
          </>
        )}
        {active === 'hints' && (
          <>
            <HintList revealed={controls.hintsRevealed} onReveal={locked ? undefined : controls.hint} />
            {cookingPhotos && <CookingPhotoRail media={cookingPhotos} band={band} embedded />}
          </>
        )}
        {active === 'teacher' && <TeacherNotesList />}
      </div>
    </aside>
  );
}

/** "조립 시연" — while it runs: skip to the end or stop. */
function SolutionPlayback({ onPlay, locked }: { onPlay: () => void; locked: boolean }) {
  const playing = usePlayback((s) => s.handle !== null);
  const skip = usePlayback((s) => s.skip);
  const cancel = usePlayback((s) => s.cancel);
  if (!playing) {
    return (
      <Button variant="secondary" className="self-start" onClick={onPlay} disabled={locked} icon={<Clapperboard aria-hidden className="size-5" />}>
        {t('player.playSolution')}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('player.playing')} data-testid="solution-playback">
      <span role="status" className="font-semibold text-accent">{t('player.playing')}</span>
      <Button variant="secondary" onClick={skip} icon={<SkipForward aria-hidden className="size-5" />}>
        {t('player.playSolutionSkip')}
      </Button>
      <Button variant="ghost" onClick={cancel} icon={<Square aria-hidden className="size-5" />}>
        {t('player.playSolutionStop')}
      </Button>
    </div>
  );
}

const DOCK_IDLE_MS = 3000;

/**
 * CaptionBar: ≥ 40px; ≤ 32 rendered chars per line (R2). Pretendard digits/spaces are narrower than
 * 1em, so a width cap alone cannot bound the count (32em gave 40–47, 22em 33). 22em + balanced
 * wrapping keeps lines even (~20–28). Scrolls rather than clipping at 150%.
 */
function CaptionBar({ text, aside }: { text: string; aside?: ReactNode }) {
  return (
    <div className="pointer-events-auto flex min-h-0 max-w-[calc(100vw-2rem)] shrink items-center gap-4 overflow-y-auto rounded-card bg-surface/95 px-8 py-5 shadow-xl" data-testid="caption">
      <p className="max-w-[22em] text-[length:var(--text-caption-present)] leading-snug font-bold text-balance break-keep">
        <RichText text={text} />
      </p>
      {aside}
    </div>
  );
}

/**
 * Presentation, observe step with a specimen and no hotspot selected: the step's question in the
 * CaptionBar (Stage 5). Several prompts: the first shows, the teacher steps through them.
 */
function PromptCaption() {
  const { step } = usePlayer();
  const tx = useText();
  const index = usePlayerUi((s) => s.promptIndex);
  const setUi = usePlayerUi((s) => s.set);
  const prompts = step.kind === 'observe' ? step.prompts : [];
  if (prompts.length === 0) return null;
  const i = Math.min(index, prompts.length - 1);
  const aside =
    prompts.length > 1 ? (
      <div className="flex shrink-0 items-center gap-3" role="group" aria-label={t('prompt.nav')}>
        <IconButton size="xl" variant="secondary" label={t('prompt.prev')} disabled={i === 0} onClick={() => setUi({ promptIndex: i - 1 })} icon={<ChevronLeft aria-hidden className="size-8" />} />
        <span className="tabular text-2xl font-bold" data-testid="prompt-index">
          {i + 1}/{prompts.length}
        </span>
        <IconButton size="xl" variant="secondary" label={t('prompt.next')} disabled={i >= prompts.length - 1} onClick={() => setUi({ promptIndex: i + 1 })} icon={<ChevronRight aria-hidden className="size-8" />} />
      </div>
    ) : undefined;
  return <CaptionBar text={tx(prompts[i])} aside={aside} />;
}

function PresentationLayout({ controls, workspace, locked, progress }: { controls: PlayerControls; workspace: ReactNode; locked: boolean; progress: Progress | null }) {
  const { step, steps, stepIndex, band } = usePlayer();
  const tx = useText();
  const cookingPhotos = stepCookingModel(step) && step.media && step.media.length > 0 ? step.media : null;
  const [dock, setDock] = useState(true);
  const timer = useRef<number | undefined>(undefined);
  const wake = () => {
    setDock(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDock(false), DOCK_IDLE_MS);
  };
  useEffect(() => {
    timer.current = window.setTimeout(() => setDock(false), DOCK_IDLE_MS);
    // Any key (keyboard or presenter remote) brings the dock back, like pointer movement.
    const onKey = () => {
      setDock(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setDock(false), DOCK_IDLE_MS);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  const caption = step.kind === 'assemble' ? tx(step.instruction) : step.kind === 'experiment' ? tx(step.question) : '';
  const selectedHotspot = usePlayerUi((s) => s.hotspot);

  return (
    <div className="relative h-full bg-surface-muted" onPointerMove={wake} onPointerDown={wake}>
      {workspace ? <div className="absolute inset-0 isolate z-0">{workspace}</div> : <div className="h-full overflow-auto pt-16 pb-36"><StepContent step={step} /></div>}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
        <span className="tabular rounded-full px-6 py-1.5 text-[2rem] leading-tight font-bold text-white shadow" style={{ background: KIND_COLOR[step.kind] }} data-testid="phase-chip">
          {t(KIND_LABEL[step.kind])} {stepIndex + 1}/{steps.length}
        </span>
        <GoalProgress progress={progress} variant="chip" />
        <span className="pointer-events-auto">
          <TimerBadge onClick={locked ? undefined : controls.toggleTimer} />
        </span>
      </div>
      {/* HintCard: full-viewport layer, top-right under the chips; clickable (the bottom stack is pointer-events-none). */}
      {controls.hintsRevealed > 0 && (
        <div className="animate-slide-in-right pointer-events-auto absolute top-24 right-4 z-10 max-h-[calc(100dvh-20rem)] w-[min(36rem,40vw)] overflow-auto rounded-card border-2 border-border-strong bg-surface p-5 shadow-2xl" data-testid="hint-card">
          <HintList revealed={controls.hintsRevealed} onReveal={locked ? undefined : controls.hint} />
        </div>
      )}
      {cookingPhotos && controls.hintsRevealed === 0 && (
        <CookingPhotoRail
          media={cookingPhotos}
          band={band}
          className="pointer-events-auto absolute top-24 right-4 z-10 max-h-[calc(100dvh-18rem)] w-64 rounded-card border-2 border-border-strong bg-surface/95 shadow-2xl xl:w-76"
        />
      )}
      {/* Specimen hotspots: the DOM list on the left (every label revealable, even off-screen anchors). */}
      {workspace && controls.hasHotspots && (
        <div className="pointer-events-auto absolute top-24 left-4 z-10 max-h-[calc(100dvh-22rem)] overflow-auto rounded-card border-2 border-border-strong bg-surface/95 p-3 shadow-xl" data-testid="hotspot-rail">
          <HotspotList vertical />
        </div>
      )}
      {/* Bottom stack: CaptionBar above the ControlDock, so the caption grows upward and never sits under the dock (even when the dock wraps at 150%). */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex max-h-[calc(100dvh-6rem)] flex-col items-center gap-3 px-4" data-testid="bottom-stack">
        {/* Observe with a specimen: the selected hotspot's description, else the step's question (prompt). */}
        {workspace && (controls.hasHotspots || !!observeAssembly(step) || !!stepCookingModel(step)) && (selectedHotspot ? <HotspotDetail className="pointer-events-auto" /> : <PromptCaption />)}
        {workspace && caption && <CaptionBar text={caption} />}
      <div
        data-testid="control-dock"
        data-visible={dock || locked}
        className={cn('flex max-w-full shrink-0 justify-center transition-opacity duration-(--duration-slow)', dock || locked ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100')}
        onFocus={wake}
      >
        {locked ? <LockBadge /> : <TeacherControlBar controls={controls} floating />}
      </div>
      </div>
    </div>
  );
}
