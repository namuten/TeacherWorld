import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { VisuallyHidden, t } from '@/ui';

/** A link that opens in a new tab, and says so to screen readers ("새 창에서 열림"). */
export function ExternalLink({ href, children, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'target' | 'rel'> & { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
      <VisuallyHidden> ({t('common.newWindow')})</VisuallyHidden>
    </a>
  );
}
