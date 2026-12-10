import { describe, expect, it } from 'vitest';
import type { ExperimentStep } from '@/contracts';
import { trialSetup } from './trial-setup';

const g = (ko: string) => ({ all: { ko } });
const step = {
  id: 'exp',
  kind: 'experiment',
  variables: {
    independent: [
      { id: 'iv-cat', label: g('모양'), kind: 'categorical', values: [{ id: 'tri', label: g('세모') }] },
      { id: 'iv-n', label: g('감은 횟수'), kind: 'count', unit: '번' },
      { id: 'iv-old', label: g('고학년만'), kind: 'number', bands: ['g5-6'] },
    ],
    dependent: [],
    controlled: [],
  },
  trials: [{ id: 'a', label: g('A'), setup: { 'iv-cat': 'tri', 'iv-n': 3, 'iv-old': 1, stray: 'x' }, expected: [] }],
} as unknown as ExperimentStep;

describe('trialSetup', () => {
  it('resolves categorical labels, adds units, filters by band and skips unknown keys', () => {
    expect(trialSetup(step, 'a', 'g3-4')).toEqual([
      { variableId: 'iv-cat', label: '모양', value: '세모' },
      { variableId: 'iv-n', label: '감은 횟수', value: '3 번' },
    ]);
    expect(trialSetup(step, 'a', 'g5-6')).toHaveLength(3);
    expect(trialSetup(step, 'missing', 'g5-6')).toEqual([]);
  });

  it('skips values the trial label already states', () => {
    const s = { ...step, trials: [{ ...step.trials[0]!, label: g('세모 틀') }] } as unknown as ExperimentStep;
    expect(trialSetup(s, 'a', 'g3-4').map((e) => e.variableId)).toEqual(['iv-n']);
  });
});
