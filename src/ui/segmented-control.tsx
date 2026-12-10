import { cn } from './cn';

export interface SegmentOption<V extends string | number> {
  value: V;
  label: string;
  /** Accessible name when `label` is a short form (e.g. a trial letter). */
  ariaLabel?: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<V extends string | number> {
  label: string;
  options: readonly SegmentOption<V>[];
  value: V | undefined;
  onChange: (value: V) => void;
  size?: 'md' | 'lg';
  className?: string;
}

/** Group of toggle buttons (aria-pressed). Used for the grade filter and settings. */
export function SegmentedControl<V extends string | number>({ label, options, value, onChange, size = 'md', className }: SegmentedControlProps<V>) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex flex-wrap gap-1 present:gap-3 rounded-ui bg-surface-sunken p-1', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={active}
            aria-label={o.ariaLabel}
            title={o.ariaLabel}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-[calc(var(--radius-ui)-0.25rem)] px-4 font-semibold transition-colors duration-(--duration-fast)',
              size === 'md' ? 'min-h-12 min-w-12 text-base present:min-h-14 present:min-w-14 present:text-2xl' : 'min-h-14 min-w-14 text-lg present:text-2xl',
              active ? 'bg-accent text-accent-ink shadow-sm' : 'text-ink hover:bg-surface',
              'disabled:opacity-40',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
