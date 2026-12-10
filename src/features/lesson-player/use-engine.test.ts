import { describe, expect, it } from 'vitest';
import { goalProgressFrom } from './use-engine';

const r = (...s: boolean[]) => s.map((satisfied) => ({ satisfied }));

describe('goalProgressFrom', () => {
  it("counts only the step's own goals (leading stepGoalCount results)", () => {
    expect(goalProgressFrom({ satisfied: false, results: r(true, false, true, true) }, 2)).toEqual({ done: 1, total: 2, satisfied: false });
  });
  it('completion still follows report.satisfied (carried goals included)', () => {
    expect(goalProgressFrom({ satisfied: false, results: r(true, true, false) }, 2)).toEqual({ done: 2, total: 2, satisfied: false });
    expect(goalProgressFrom({ satisfied: true, results: r(true, true, true) }, 2)).toEqual({ done: 2, total: 2, satisfied: true });
  });
});
