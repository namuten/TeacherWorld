import { ChevronLeft, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonClasses, t } from '@/ui';

export interface PageHeaderProps {
  title: ReactNode;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
  /** Render the title as the page's h1 (default true). */
  asH1?: boolean;
}

export function PageHeader({ title, backTo, backLabel, actions, asH1 = true }: PageHeaderProps) {
  const H = asH1 ? 'h1' : 'p';
  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur 2xl:px-8">
      {backTo && (
        <Link to={backTo} className={buttonClasses('ghost', 'md', 'pl-2')}>
          <ChevronLeft aria-hidden className="size-6" />
          {backLabel ?? t('nav.back')}
        </Link>
      )}
      <H className="min-w-0 flex-1 truncate text-2xl font-bold 2xl:text-3xl">{title}</H>
      {actions}
      <Link to="/settings" className={buttonClasses('ghost', 'md')} aria-label={t('nav.settings')} title={t('nav.settings')}>
        <Settings aria-hidden className="size-6" />
      </Link>
    </header>
  );
}
