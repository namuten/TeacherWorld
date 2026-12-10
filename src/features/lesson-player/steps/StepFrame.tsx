import type { ReactNode } from 'react';
import { t } from '@/ui';
import { KIND_COLOR, KIND_LABEL } from '../../shared/kind';
import { usePlayer, useText } from '../player-context';
import { useTypeScale } from '../type-scale';

/** Common slide frame for non-3D steps: phase chip, title, content. */
export function StepFrame({ children }: { children: ReactNode }) {
  const { step } = usePlayer();
  const tx = useText();
  const ts = useTypeScale();
  return (
    <article className="mx-auto flex w-full max-w-[72rem] flex-col gap-6 px-6 py-8 2xl:gap-8 2xl:py-12" aria-labelledby="step-title">
      <span className="self-start rounded-full px-4 py-1 text-lg font-bold text-white present:text-2xl" style={{ background: KIND_COLOR[step.kind] }}>
        {t(KIND_LABEL[step.kind])}
      </span>
      <h2 id="step-title" className={ts.title}>
        {tx(step.title)}
      </h2>
      {children}
    </article>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const ts = useTypeScale();
  return (
    <section className="flex flex-col gap-3">
      <h3 className={`${ts.meta} font-bold text-ink-muted`}>{title}</h3>
      {children}
    </section>
  );
}
