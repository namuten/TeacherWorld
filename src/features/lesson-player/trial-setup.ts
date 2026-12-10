import type { ExperimentStep, GText, GradeBand } from '@/contracts';
import { resolveText } from '@/contracts';
import { forBand } from './player-context';

export interface SetupEntry {
  readonly variableId: string;
  readonly label: string;
  readonly value: string;
}

/**
 * Human-readable independent-variable settings of a trial (`trial.setup[ivId]`): categorical ids
 * resolve to their value labels; number/count/rating values get the unit. Unknown keys are skipped,
 * and so are values the trial label already says (e.g. label "A: 24톱니 → 24톱니").
 */
export function trialSetup(step: ExperimentStep, trialId: string, band: GradeBand): SetupEntry[] {
  const trial = step.trials.find((t) => t.id === trialId);
  if (!trial) return [];
  const tx = (g: GText | undefined) => resolveText(g, band);
  return forBand(step.variables.independent, band).flatMap((v) => {
    const raw = trial.setup[v.id];
    if (raw === undefined) return [];
    const named = v.values?.find((x) => x.id === String(raw));
    const value = named ? tx(named.label) : `${raw}${v.unit ? ` ${v.unit}` : ''}`;
    if (tx(trial.label).includes(value)) return [];
    return [{ variableId: v.id, label: tx(v.label), value }];
  });
}
