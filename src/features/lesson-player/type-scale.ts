import { usePlayer } from './player-context';

/** Classroom-distance type scale (ui-design-guide §5): normal vs presentation. */
export function useTypeScale() {
  const { presenting } = usePlayer();
  return presenting
    ? {
        title: 'text-[length:var(--text-title-present)] font-extrabold',
        lead: 'text-[length:var(--text-caption-present)] font-bold',
        /** Quiz question in presentation: ≥ 48px (ui-design-guide §3.7). */
        question: 'text-[length:var(--text-title-present)] leading-tight font-extrabold break-keep',
        body: 'text-[2rem] leading-snug',
        meta: 'text-2xl',
      }
    : {
        title: 'text-3xl font-extrabold xl:text-4xl 2xl:text-5xl',
        lead: 'text-2xl font-bold xl:text-3xl 2xl:text-4xl',
        question: 'text-2xl font-bold xl:text-3xl 2xl:text-4xl',
        body: 'text-xl xl:text-[1.375rem] 2xl:text-2xl',
        meta: 'text-base 2xl:text-lg',
      };
}
