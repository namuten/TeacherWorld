import { Box, MonitorX, RefreshCw } from 'lucide-react';
import { Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AssembleStep, ExperimentStep, ObserveStep } from '@/contracts';
import type { AssemblyEngine } from '@/engine';
import { Workspace, useWorkspaceApi, type KeyRegistrar, type WorkspaceEvent, type WorkspaceInteraction } from '@/scene';
import { usePrefsStore } from '../shared/prefs-store';
import { useReducedMotion } from '../shared/use-document-prefs';
import { Button, Spinner, StateMessage, t, toast, type StringKey } from '@/ui';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { usePlayer } from './player-context';
import { useSessionStore } from './session-store';
import { PartToolbar, PartsTray } from './assembly-tools';
import { SimControls } from './experiment';
import { useExperiment } from './experiment-context';
import { RunControls } from './observe-sim';
import { useObserveSim } from './observe-sim-context';
import { usePlayback } from './playback-store';
import { usePlayerUi } from './ui-store';
import { workspaceBridge } from './workspace-bridge';
import { useResolvedQuality } from '../shared/resolved-quality';
import { toStepView } from './workspace-view';

type Status = 'loading' | 'ready' | 'unavailable' | 'contextLost';

export interface WorkspaceHostProps {
  step: AssembleStep | ExperimentStep | ObserveStep;
  engine: AssemblyEngine | null;
  registerKeys: KeyRegistrar;
  className?: string;
}

/** Hosts A01's lazy <Workspace> with loading, WebGL-unavailable, context-lost and chunk-error states. */
export function WorkspaceHost({ step, engine, registerKeys, className }: WorkspaceHostProps) {
  const { lesson, presenting, runtime } = usePlayer();
  const exp = useExperiment();
  const obs = useObserveSim();
  const selected = usePlayerUi((s) => s.selected);
  const setUi = usePlayerUi((s) => s.set);
  const quality = usePrefsStore((s) => s.quality);
  const highContrast = usePrefsStore((s) => s.highContrast);
  const reducedMotion = useReducedMotion();
  const api = useWorkspaceApi();
  const solutionOn = useSessionStore((s) => !!s.lessons[lesson.id]?.solution[step.id]);
  const [status, setStatus] = useState<Status>('loading');
  const plan = runtime?.stepPlan(step.id);
  const trialId = exp?.trialId ?? null;
  const view = useMemo(() => toStepView(step, plan, trialId), [step, plan, trialId]);
  const locked = useSessionStore((s) => s.locked);
  const interaction: WorkspaceInteraction = locked ? 'locked' : step.kind === 'assemble' ? 'full' : 'view-only';

  // Student lock also blocks user commands at the engine (teacher/script commands still apply).
  useEffect(() => {
    if (!engine) return;
    engine.setInteractionLock(locked);
    if (locked) {
      api?.cancelPlacement();
      usePlayback.getState().cancel();
    }
  }, [engine, api, locked]);

  useEffect(() => {
    workspaceBridge.current = api
      ? {
          setPreset: (id) => api.camera.setPreset(id),
          focusStep: () => {
            if (!view.highlights?.length) return false;
            api.camera.focus(view.highlights);
            return true;
          },
          resetToStepStart: () => api.resetToStepStart(), showGhost: (on) => api.showGhost(on), playSolution: () => usePlayback.getState().start(api.playSolution()),
        }
      : null;
    return () => {
      workspaceBridge.current = null;
    };
  }, [api, view]);

  useEffect(() => {
    setUi({ selected: null });
    // Leaving the step (or unmounting) stops a running solution playback.
    return () => usePlayback.getState().cancel();
  }, [setUi, step.id]);

  useEffect(() => {
    api?.showGhost(solutionOn);
  }, [api, solutionOn, step.id]);

  const onEvent = useCallback((e: WorkspaceEvent) => {
    switch (e.type) {
      case 'ready':
      case 'webglContextRestored':
        setStatus('ready');
        break;
      case 'webglUnavailable':
        setStatus('unavailable');
        break;
      case 'webglContextLost':
        setStatus('contextLost');
        break;
      case 'loadError':
        toast(t('workspace.loadError'));
        break;
      case 'qualityResolved':
        useResolvedQuality.setState({ resolved: { setting: e.setting, quality: e.quality } });
        break;
      case 'selectionChanged':
        setUi({ selected: e.instanceId });
        break;
      case 'invalidAction': {
        const key = `reason.${e.reason}` as StringKey;
        toast(t(key));
        break;
      }
      default:
        break;
    }
  }, [setUi]);

  if (!engine) {
    return <Fallback className={className} title={t('workspace.pending')} icon={<Box className="size-14" />} />;
  }
  if (status === 'unavailable') {
    return <Fallback className={className} title={t('workspace.unavailable')} body={t('workspace.unavailableHelp')} icon={<MonitorX className="size-14" />} />;
  }

  return (
    <div className={`relative ${className ?? ''}`} role="region" aria-label={t('workspace.label')}>
      <ErrorBoundary
        resetKey={step.id}
        fallback={(retry) => (
          <Fallback
            className="h-full"
            title={t('workspace.loadError')}
            icon={<MonitorX className="size-14" />}
            action={
              <Button variant="primary" size="lg" onClick={retry} icon={<RefreshCw aria-hidden className="size-5" />}>
                {t('workspace.retry')}
              </Button>
            }
          />
        )}
      >
        <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label={t('workspace.loading')} /></div>}>
          <Workspace
            engine={engine}
            simulation={exp?.sim.sim ?? obs?.sim.sim ?? undefined}
            step={view}
            interaction={interaction}
            quality={quality}
            contrast={highContrast ? 'high' : 'normal'}
            reducedMotion={reducedMotion}
            onEvent={onEvent}
            registerKeys={registerKeys}
            className="h-full w-full"
          />
        </Suspense>
      </ErrorBoundary>
      {step.kind === 'assemble' && !locked && (
        <div className={`pointer-events-none absolute inset-x-0 flex flex-col items-center gap-2 px-3 ${presenting ? 'top-20' : 'bottom-3'}`}>
          <div className="pointer-events-auto">
            <PartToolbar actions={api} selected={selected} />
          </div>
          <div className="pointer-events-auto">
            <PartsTray items={view.tray ?? []} disabled={!api || status !== 'ready'} onPlace={(id, pointer) => api?.beginPlacement(id, pointer)} />
          </div>
        </div>
      )}
      {step.kind === 'experiment' && (
        // Presentation: full-width centring row (left-1/2 capped the shrink-to-fit width at half the
        // viewport, so the bar wrapped tall over the 3D view at 150%).
        <div className={presenting ? 'pointer-events-none absolute inset-x-4 top-20 flex justify-center' : 'absolute top-3 left-3 max-w-[calc(100%-1.5rem)]'}>
          <div className={presenting ? 'pointer-events-auto max-w-full' : undefined}>
            <SimControls large={presenting} />
          </div>
        </div>
      )}
      {obs && (
        // CR-12: observe assembly step — switch on/off + 처음 자리로, placed like the experiment SimControls.
        <div className={presenting ? 'pointer-events-none absolute inset-x-4 top-20 flex justify-center' : 'absolute top-3 left-3 max-w-[calc(100%-1.5rem)]'}>
          <div className={presenting ? 'pointer-events-auto max-w-full' : undefined}>
            <RunControls large={presenting} />
          </div>
        </div>
      )}
      {status === 'contextLost' && (
        <div className="absolute inset-0 grid place-items-center bg-surface/80">
          <Spinner label={t('workspace.contextLost')} />
        </div>
      )}
    </div>
  );
}

function Fallback({ title, body, icon, action, className }: { title: string; body?: string; icon: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={`grid place-items-center bg-viewport-bg ${className ?? ''}`} data-testid="workspace-fallback">
      <StateMessage title={title} body={body} icon={icon} action={action} />
    </div>
  );
}
