import { describe, expect, it } from 'vitest';
import type { Variable } from '@/contracts';
import type { SimOutputs } from '@/engine';
import { valueFromOutputs } from './sim-record';

const out: SimOutputs = { perGroup: { g1: { rpm: 30, direction: 'cw', turns: 2.5 } }, perInstance: { w1: { rpm: 30, direction: 'cw' } }, ratio: -0.3333, scalars: { 'dv-x': 7 } };
const v = (p: Partial<Variable>): Variable => ({ id: 'dv', label: 'x', kind: 'number', ...p }) as Variable;

describe('valueFromOutputs', () => {
  it('returns undefined without outputs', () => expect(valueFromOutputs(v({}), null)).toBeUndefined());
  it('falls back to scalars[id]', () => expect(valueFromOutputs(v({ id: 'dv-x' }), out)).toBe(7));
  it('applies abs (3 decimals)', () => expect(valueFromOutputs(v({ simOutput: { key: 'ratio', transform: 'abs' } }), out)).toBe(0.333));
  it('keeps 3 decimals: forceRatio 0.125 stays 0.125, not 0.13 (QA S3)', () => {
    const o: SimOutputs = { perGroup: {}, perInstance: {}, scalars: { forceRatio: 0.125, handPath: 12.566370614359172, noise: 0.1 + 0.2 } };
    expect(valueFromOutputs(v({ simOutput: { key: 'forceRatio' } }), o)).toBe(0.125);
    expect(valueFromOutputs(v({ simOutput: { key: 'handPath' } }), o)).toBe(12.566);
    expect(valueFromOutputs(v({ simOutput: { key: 'noise' } }), o)).toBe(0.3);
  });
  it('maps sign to same/opposite', () => expect(valueFromOutputs(v({ kind: 'categorical', simOutput: { key: 'ratio', transform: 'signToSameOpposite' } }), out)).toBe('opposite'));
  it('reads per-instance direction', () => expect(valueFromOutputs(v({ simOutput: { key: 'direction', target: 'w1' } }), out)).toBe('cw'));
  it('reads group turns', () => expect(valueFromOutputs(v({ simOutput: { key: 'turns', target: 'g1' } }), out)).toBe(2.5));
});

describe('record rounding vs lesson expectations (all lessons on disk)', () => {
  it('3-decimal rounding keeps every numeric expected value within its tolerance', async () => {
    const { listLessons, loadBundledContent } = await import('@/content-loader');
    const { roundRecord } = await import('./sim-record');
    const { index } = loadBundledContent();
    const problems: string[] = [];
    for (const s of listLessons(index, { labId: 'making', includeDrafts: true })) {
      for (const step of index.lessons.get(s.id)!.steps) {
        if (step.kind !== 'experiment') continue;
        for (const tr of step.trials) {
          for (const ex of tr.expected) {
            if (typeof ex.value !== 'number') continue;
            if (Math.abs(roundRecord(ex.value) - ex.value) > (ex.tolerance ?? 0) + 1e-12) problems.push(`${s.id} ${step.id}/${tr.id} ${ex.variableId}=${ex.value}`);
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });
});
