import type { LessonStep, ObserveAssemblySubject, StepKind } from '@/contracts';
import type { StringKey } from '@/ui';

export const KIND_LABEL: Record<StepKind, StringKey> = {
  intro: 'kind.intro',
  observe: 'kind.observe',
  assemble: 'kind.assemble',
  experiment: 'kind.experiment',
  explain: 'kind.explain',
  quiz: 'kind.quiz',
  wrapUp: 'kind.wrapUp',
};
export const KIND_COLOR: Record<StepKind, string> = {
  intro: 'var(--color-phase-intro)',
  observe: 'var(--color-phase-observe)',
  assemble: 'var(--color-phase-assemble)',
  experiment: 'var(--color-phase-experiment)',
  explain: 'var(--color-phase-explain)',
  quiz: 'var(--color-phase-quiz)',
  wrapUp: 'var(--color-phase-wrapUp)',
};
/** Lesson phase order (ui-design-guide §2): keys `1`…`7` jump to the first step of each. */
export const PHASE_ORDER: readonly StepKind[] = ['intro', 'observe', 'assemble', 'experiment', 'explain', 'quiz', 'wrapUp'];

/** Step kinds that host the 3D <Workspace>. */
export function hostsWorkspace(kind: StepKind): boolean {
  return kind === 'assemble' || kind === 'experiment';
}

/** CR-12: the observe step's `assembly` subject (the build so far, view-only), or null. */
export function observeAssembly(step: LessonStep): ObserveAssemblySubject | null {
  return step.kind === 'observe' && step.subject.type === 'assembly' ? step.subject : null;
}

/** Steps that render the 3D <Workspace>: assemble/experiment, and observe steps with an `assembly` subject. */
export function showsWorkspace(step: LessonStep): boolean {
  return hostsWorkspace(step.kind) || observeAssembly(step) !== null;
}

/** Groups consecutive steps of the same kind into phases (ui-design-guide §2). */
export function phaseGroups(steps: readonly { kind: keyof typeof KIND_LABEL }[]) {
  const groups: { kind: keyof typeof KIND_LABEL; indices: number[] }[] = [];
  steps.forEach((s, i) => {
    const last = groups.at(-1);
    if (last && last.kind === s.kind) last.indices.push(i);
    else groups.push({ kind: s.kind, indices: [i] });
  });
  return groups;
}
