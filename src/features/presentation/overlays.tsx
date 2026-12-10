import { Lock, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Button, Dialog, IconButton, t } from '@/ui';
import { timerRemaining, useSessionStore } from '../lesson-player/session-store';
import { usePlayerUi } from '../lesson-player/ui-store';
import { usePrefsStore } from '../shared/prefs-store';
import { ShortcutTable } from './ShortcutTable';
import { ExternalLink } from '../shared/ExternalLink';
import { HELP_LINKS } from '../shared/help-links';
import { usePinRequired } from './use-pin';

/** B / . — blanks the display (presenter-remote "blank" button). Click to dismiss. */
export function BlankScreen() {
  const blank = usePlayerUi((s) => s.blank);
  const set = usePlayerUi((s) => s.set);
  if (!blank) return null;
  return (
    <button type="button" onClick={() => set({ blank: false })} className="fixed inset-0 z-40 grid place-items-center bg-neutral-900 text-[length:var(--text-title-present)] font-extrabold text-white" data-testid="blank-screen">
      {t('player.blank')}
    </button>
  );
}

/** Z — dims everything except a circle that follows the pointer. */
export function Spotlight() {
  const on = usePlayerUi((s) => s.spotlight);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  if (!on) return null;
  const move = (e: ReactPointerEvent<HTMLDivElement>) => setPos({ x: (e.clientX / window.innerWidth) * 100, y: (e.clientY / window.innerHeight) * 100 });
  return (
    <div
      aria-hidden
      onPointerMove={move}
      className="fixed inset-0 z-40 cursor-none"
      data-testid="spotlight"
      style={{ background: `radial-gradient(circle 18vmin at ${pos.x}% ${pos.y}%, transparent 0 96%, rgb(10 12 16 / 0.82) 100%)` }}
    />
  );
}

export function HelpOverlay() {
  const open = usePlayerUi((s) => s.help);
  const set = usePlayerUi((s) => s.set);
  // Student mode: no way out to another site from the classroom screen.
  const locked = useSessionStore((s) => s.locked);
  return (
    <Dialog
      open={open}
      onClose={() => set({ help: false })}
      title={t('help.title')}
      className="present:w-[min(96vw,110rem)]"
      // Focus stays on 닫기 (showModal would otherwise focus the manual link, and Enter would leave).
      footer={
        <Button onClick={() => set({ help: false })} data-autofocus>
          {t('help.close')}
        </Button>
      }
    >
      <ShortcutTable twoColumn />
      {!locked && (
        <p className="mt-4 text-lg present:text-2xl" data-testid="help-guide">
          {t('help.more')}{' '}
          <ExternalLink href={HELP_LINKS.teacherGuide} className="font-bold text-accent underline underline-offset-4">
            {t('nav.guide')}
          </ExternalLink>
        </p>
      )}
    </Dialog>
  );
}

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const h = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(h);
  }, [active]);
  return now;
}

/**
 * Compact countdown shown while a timer runs or is paused mid-way. Without `onClick` (student mode)
 * it is a read-only `role="timer"` element: visible, but not focusable or clickable.
 */
export function TimerBadge({ onClick }: { onClick?: () => void }) {
  const timer = useSessionStore((s) => s.timer);
  const now = useNow(timer.endsAt !== null);
  const remaining = timerRemaining(timer, now);
  const active = timer.endsAt !== null || remaining !== timer.durationSec;
  if (!active) return null;
  const cls = `tabular inline-flex min-h-12 items-center rounded-ui px-3 text-2xl font-extrabold ${remaining === 0 ? 'bg-danger text-white' : 'bg-surface-sunken'}`;
  const label = `${t('timer.title')} ${fmt(remaining)}`;
  if (!onClick) {
    return (
      <span role="timer" aria-label={label} className={cls} data-testid="timer-badge">
        {fmt(remaining)}
      </span>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls} aria-label={label} data-testid="timer-badge">
      {fmt(remaining)}
    </button>
  );
}

/** T — timer panel with presets. Shows a large "time's up" banner at zero. */
export function TimerPanel() {
  const open = usePlayerUi((s) => s.timerOpen);
  const set = usePlayerUi((s) => s.set);
  const timer = useSessionStore((s) => s.timer);
  const { startTimer, pauseTimer, resumeTimer, resetTimer } = useSessionStore.getState();
  const now = useNow(timer.endsAt !== null);
  const remaining = timerRemaining(timer, now);
  const done = remaining === 0 && timer.durationSec > 0 && (timer.endsAt !== null || timer.remainingSec === 0);
  const announced = useRef(false);
  useEffect(() => {
    if (done && !announced.current) {
      announced.current = true;
      pauseTimer();
      set({ timeUp: true });
    }
    if (!done) announced.current = false;
  }, [done, pauseTimer, set]);

  const locked = useSessionStore((s) => s.locked);
  if (!open || locked) return null;
  const running = timer.endsAt !== null;
  return (
    <div role="dialog" aria-label={t('timer.title')} className="fixed top-20 right-4 z-40 flex w-[22rem] flex-col gap-4 rounded-card border border-border-strong bg-surface p-5 shadow-2xl present:w-[32rem]" data-testid="timer-panel">
      <div className="flex items-center justify-between">
        <h2 className="text-xl present:text-[1.75rem]">{t('timer.title')}</h2>
        <IconButton label={t('timer.close')} icon={<X aria-hidden className="size-6" />} variant="ghost" onClick={() => set({ timerOpen: false })} />
      </div>
      <p className={`tabular text-center text-6xl font-extrabold ${done ? 'text-danger' : ''}`} aria-live="off">
        {fmt(remaining)}
      </p>
      {done && <p role="alert" className="text-center text-2xl font-bold text-danger">{t('timer.done')}</p>}
      <div className="grid grid-cols-4 gap-2 present:gap-3">
        {[1, 3, 5, 10].map((m) => (
          <Button key={m} onClick={() => startTimer(m * 60)} variant={timer.durationSec === m * 60 ? 'primary' : 'secondary'}>
            {t('timer.minutes', { n: m })}
          </Button>
        ))}
      </div>
      <div className="flex gap-2 present:gap-3">
        <Button
          className="flex-1"
          variant="primary"
          size="lg"
          disabled={remaining === 0 && !running}
          onClick={() => (running ? pauseTimer() : remaining === timer.durationSec ? startTimer(timer.durationSec) : resumeTimer())}
          icon={running ? <Pause aria-hidden className="size-5" /> : <Play aria-hidden className="size-5" />}
        >
          {running ? t('timer.pause') : remaining === timer.durationSec ? t('timer.start') : t('timer.resume')}
        </Button>
        <Button size="lg" onClick={resetTimer} icon={<RotateCcw aria-hidden className="size-5" />}>
          {t('timer.reset')}
        </Button>
      </div>
    </div>
  );
}

/** Timer at 0: shown large in the centre for the whole class (also in student mode); click or Esc closes. */
export function TimeUpOverlay() {
  const open = usePlayerUi((s) => s.timeUp);
  const set = usePlayerUi((s) => s.set);
  if (!open) return null;
  return (
    <button
      type="button"
      className="fixed inset-0 z-50 grid place-items-center bg-ink/60 backdrop-blur-sm"
      onClick={() => set({ timeUp: false })}
      aria-label={`${t('timer.done')} ${t('timer.dismiss')}`}
      data-testid="time-up"
    >
      <span role="alert" className="flex flex-col items-center gap-4 rounded-card bg-surface px-16 py-12 shadow-2xl">
        <span className="tabular text-[min(28vh,12rem)] leading-none font-extrabold text-danger">00:00</span>
        <span className="text-[length:var(--text-title-present)] font-extrabold">{t('timer.done')}</span>
        <span className="text-2xl text-ink-muted">{t('timer.dismiss')}</span>
      </span>
    </button>
  );
}

const HOLD_MS = 2000;
const RING = 2 * Math.PI * 15;

/**
 * Student mode badge. Long-press 2 s with a radial progress to unlock (no keyboard needed on a
 * tablet), or — with a PIN configured — tap to open the PIN dialog. A deterrent, not security.
 */
export function LockBadge() {
  const setLocked = useSessionStore((s) => s.setLocked);
  const setUi = usePlayerUi((s) => s.set);
  const pin = usePinRequired();
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!holding) return;
    const started = performance.now();
    let raf = requestAnimationFrame(function tick(now: number) {
      const p = Math.min(1, (now - started) / HOLD_MS);
      setProgress(p);
      if (p >= 1) {
        setHolding(false);
        setLocked(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(raf);
      setProgress(0);
    };
  }, [holding, setLocked]);
  const stop = () => setHolding(false);
  if (pin) {
    return (
      <button
        type="button"
        onClick={() => setUi({ pinOpen: true })}
        title={t('player.unlockPinHint')}
        className="relative flex min-h-14 items-center gap-3 rounded-full bg-neutral-900 px-6 text-lg font-bold text-white select-none present:text-2xl"
        data-testid="lock-badge"
      >
        <Lock aria-hidden className="size-6" />
        <span>{t('player.lockedPin')}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onPointerDown={() => setHolding(true)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      title={t('player.unlockHint')}
      className="relative flex min-h-14 items-center gap-3 rounded-full bg-neutral-900 px-6 text-lg font-bold text-white select-none present:text-2xl"
      data-testid="lock-badge"
    >
      <span className="relative grid size-9 place-items-center">
        <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
          <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
          <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - progress)} data-testid="unlock-progress" />
        </svg>
        <Lock aria-hidden className="relative size-5" />
      </span>
      <span>{t('player.locked')}</span>
    </button>
  );
}

/** 4-digit PIN to leave student mode. */
export function PinDialog() {
  const open = usePlayerUi((s) => s.pinOpen);
  const set = usePlayerUi((s) => s.set);
  const pin = usePrefsStore((s) => s.unlockPin);
  const setLocked = useSessionStore((s) => s.setLocked);
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);
  const close = () => {
    setValue('');
    setWrong(false);
    set({ pinOpen: false });
  };
  const submit = () => {
    if (value === pin) {
      setLocked(false);
      close();
    } else {
      setWrong(true);
      setValue('');
    }
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('pin.title')}
      footer={
        <>
          <Button onClick={close}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={value.length !== 4} onClick={submit}>
            {t('pin.unlock')}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.length === 4) submit();
        }}
        className="flex flex-col gap-3"
      >
        <label className="flex flex-col gap-2 text-lg font-semibold present:text-2xl">
          {t('pin.label')}
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            pattern="[0-9]*"
            value={value}
            onChange={(e) => {
              setWrong(false);
              setValue(e.target.value.replace(/\D/g, '').slice(0, 4));
            }}
            className="tabular min-h-14 rounded-ui border-2 border-border-strong px-4 text-center text-3xl tracking-[0.5em]"
            data-testid="pin-input"
          />
        </label>
        {wrong && (
          <p role="alert" className="font-semibold text-danger present:text-2xl">
            {t('pin.wrong')}
          </p>
        )}
      </form>
    </Dialog>
  );
}
