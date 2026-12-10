import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg' | 'xl';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover border border-transparent',
  secondary: 'bg-surface text-ink border-2 border-border-strong hover:bg-surface-sunken',
  ghost: 'bg-transparent text-ink border border-transparent hover:bg-surface-sunken',
  danger: 'bg-danger text-white border border-transparent hover:brightness-95',
};
/** Minimum target sizes: md 48px, lg 56px, xl 72px (ui-design-guide §5). */
const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-12 px-4 text-base gap-2 present:min-h-14 present:text-2xl',
  lg: 'min-h-14 px-5 text-lg gap-2.5 present:text-2xl',
  xl: 'min-h-18 px-7 text-2xl gap-3',
};

/** Shared classes so router links can look like buttons. */
export function buttonClasses(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', extra?: string): string {
  return cn(
    'inline-flex items-center justify-center rounded-ui font-semibold select-none',
    'transition-colors duration-(--duration-fast) ease-(--ease-standard)',
    'disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45',
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}
