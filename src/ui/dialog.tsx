import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './button';
import { cn } from './cn';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  /** Controls shown at the end of the title row (e.g. a 닫기 button that stays visible while the body scrolls). */
  actions?: ReactNode;
  className?: string;
}

/**
 * Native <dialog> (focus trap, Esc, top layer). Focus returns to the opener on close. Mark the control
 * that should get focus on open with `data-autofocus`.
 * Title and footer stay fixed; only the body scrolls, and it opens at the top — so focusing a footer
 * button never scrolls the title and first rows away (Stage 4 QA minor, HelpOverlay).
 */
export function Dialog({ open, onClose, title, children, footer, actions, className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
      el.scrollTop = 0;
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
      // React's autoFocus runs before the dialog is open (a no-op), after which showModal focuses the
      // first focusable element; a `data-autofocus` control wins instead (e.g. 닫기 over a link).
      el.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    } else if (!open && el.open) {
      if (typeof el.close === 'function') el.close();
      else el.removeAttribute('open');
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      // React bubbles synthetic cancel/close through the component tree: stop them so Esc or closing a
      // nested dialog (webtoon zoom inside the webtoon popup) never closes the dialog around it.
      onClose={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      className={cn('m-auto max-h-[calc(100dvh-2rem)] w-[min(92vw,40rem)] overflow-hidden rounded-card bg-surface p-0 text-ink shadow-2xl', className)}
    >
      {open && (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 p-6">
          {actions ? (
            <div className="flex shrink-0 items-center gap-3">
              <h2 className="min-w-0 flex-1 text-2xl present:text-[1.75rem]" data-testid="dialog-title">
                {title}
              </h2>
              {actions}
            </div>
          ) : (
            <h2 className="shrink-0 text-2xl present:text-[1.75rem]" data-testid="dialog-title">
              {title}
            </h2>
          )}
          {/* relative: absolutely positioned content (sr-only text) stays inside the scroller instead of
              overflowing the dialog itself (Stage 5 R16 on the help overlay). */}
          <div ref={bodyRef} className="relative min-h-0 overflow-y-auto" data-testid="dialog-body">
            {children}
          </div>
          {footer && <div className="mt-2 flex shrink-0 flex-wrap justify-end gap-3">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button onClick={onCancel}>{cancelLabel}</Button>
          <Button variant="primary" onClick={onConfirm} autoFocus>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {body && <p className="text-lg present:text-2xl">{body}</p>}
    </Dialog>
  );
}
