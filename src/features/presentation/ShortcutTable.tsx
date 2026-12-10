import { Kbd, cn, t } from '@/ui';
import { SHORTCUTS } from './shortcuts';

function Rows({ rows }: { rows: typeof SHORTCUTS }) {
  return (
    <table className="w-full text-lg present:text-[1.75rem]">
      <tbody>
        {rows.map(([keys, label]) => (
          <tr key={label} className="border-b border-border last:border-0">
            <td className="py-2 pr-4">
              <span className="flex flex-wrap gap-1">
                {keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </span>
            </td>
            <td className="py-2">{t(label)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Shortcut reference. `twoColumn` (the `?` overlay) splits it into two tables side by side in
 * presentation, so every row fits a 1080p screen without scrolling at the 28px panel size (R7).
 */
export function ShortcutTable({ twoColumn }: { twoColumn?: boolean }) {
  if (!twoColumn) {
    return (
      <div data-testid="shortcut-table">
        <Rows rows={SHORTCUTS} />
      </div>
    );
  }
  const half = Math.ceil(SHORTCUTS.length / 2);
  return (
    <div className={cn('grid gap-x-10', 'present:grid-cols-2')} data-testid="shortcut-table">
      <Rows rows={SHORTCUTS.slice(0, half)} />
      <Rows rows={SHORTCUTS.slice(half)} />
    </div>
  );
}
