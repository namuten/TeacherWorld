import type { SimOutputs } from '@/engine';
import { t, type StringKey } from '@/ui';

const PARTS: readonly { key: string; label: StringKey; color: string }[] = [
  { key: 'energyElastic', label: 'sim.energy.elastic', color: 'var(--color-accent)' },
  { key: 'energyMotion', label: 'sim.energy.motion', color: 'var(--color-success)' },
  { key: 'energyHeat', label: 'sim.energy.heat', color: 'var(--color-warning)' },
];

/** Rubber-band car energy split (vehicle `winds`): elastic → motion → heat/sound, fractions sum to 1. */
export function EnergyBar({ outputs }: { outputs: SimOutputs | null }) {
  const s = outputs?.scalars;
  if (!s || typeof s.energyElastic !== 'number') return null;
  const parts = PARTS.map((p) => ({ ...p, value: Math.max(0, Number(s[p.key] ?? 0)) }));
  return (
    <figure className="flex w-full min-w-64 flex-col gap-1 present:w-auto present:min-w-[24rem] present:flex-1" data-testid="energy-bar">
      <figcaption className="text-base font-semibold present:text-2xl">{t('sim.energy.title')}</figcaption>
      <div className="flex h-5 overflow-hidden rounded-full bg-surface-sunken" aria-hidden>
        {parts.map((p) => (
          <div key={p.key} style={{ width: `${p.value * 100}%`, background: p.color }} className="transition-[width] duration-(--duration-base)" />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 text-sm present:text-2xl">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-full" style={{ background: p.color }} />
            {t(p.label)} <span className="tabular font-semibold">{Math.round(p.value * 100)}%</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
