import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { buttonClasses, type ButtonSize, type ButtonVariant } from './button-classes';
import { cn } from './cn';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  /** Shortcut shown in the tooltip, e.g. "H". */
  shortcut?: string;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant, size, icon, shortcut, className, children, title, type = 'button', ...rest }: ButtonProps) {
  const tip = title ?? (shortcut ? `${typeof children === 'string' ? children : ''} (${shortcut})`.trim() : undefined);
  return (
    <button type={type} className={buttonClasses(variant, size, className)} title={tip} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'icon'> {
  /** Accessible name (required — icon-only buttons have no visible text). */
  label: string;
  icon: ReactNode;
}

export function IconButton({ label, icon, shortcut, className, size = 'md', ...rest }: IconButtonProps) {
  // `cn` does not merge Tailwind classes: `px-0!` must beat the size's horizontal padding or the icon shrinks.
  const square = size === 'md' ? 'w-12 px-0!' : size === 'lg' ? 'w-14 px-0!' : 'w-18 px-0!';
  return (
    <Button
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      size={size}
      className={cn(square, className)}
      icon={icon}
      {...rest}
    />
  );
}
