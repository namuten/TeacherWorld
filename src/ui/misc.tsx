import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn('inline-flex min-w-7 items-center justify-center rounded-md border border-border-strong bg-surface px-1.5 py-0.5 font-sans text-sm font-semibold text-ink present:text-2xl shadow-[0_1px_0_var(--color-border-strong)]', className)}>
      {children}
    </kbd>
  );
}

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-sunken text-ink',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};
export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold present:text-2xl', TONES[tone], className)}>{children}</span>;
}

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-border bg-surface shadow-sm', className)} {...rest} />;
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

export function Spinner({ label }: { label: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-3 text-ink-muted">
      <span aria-hidden className="size-6 animate-spin rounded-full border-4 border-border border-t-accent" />
      <span>{label}</span>
    </span>
  );
}

export interface StateMessageProps {
  title: string;
  body?: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: 'neutral' | 'danger';
  className?: string;
}
/** Empty / error / fallback block. */
export function StateMessage({ title, body, icon, action, tone = 'neutral', className }: StateMessageProps) {
  return (
    <div role={tone === 'danger' ? 'alert' : undefined} className={cn('flex flex-col items-center justify-center gap-3 p-8 text-center', className)}>
      {icon && <div aria-hidden className={tone === 'danger' ? 'text-danger' : 'text-ink-muted'}>{icon}</div>}
      <p className="text-xl font-bold">{title}</p>
      {body && <p className="max-w-[36em] text-ink-muted">{body}</p>}
      {action}
    </div>
  );
}
