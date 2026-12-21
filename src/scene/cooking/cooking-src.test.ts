import { describe, expect, it } from 'vitest';
import { parseCookingSrc } from './cooking-src';

describe('parseCookingSrc', () => {
  it('parses valid mini-pizza stages', () => {
    expect(parseCookingSrc('cooking:mini-pizza?stage=prep')).toEqual({ dish: 'mini-pizza', stage: 'prep' });
    expect(parseCookingSrc('cooking:mini-pizza?stage=assemble')).toEqual({ dish: 'mini-pizza', stage: 'assemble' });
    expect(parseCookingSrc('cooking:mini-pizza?stage=bake')).toEqual({ dish: 'mini-pizza', stage: 'bake' });
    expect(parseCookingSrc('cooking:mini-pizza')).toEqual({ dish: 'mini-pizza', stage: 'prep' });
  });

  it('parses valid egg-soup stages', () => {
    expect(parseCookingSrc('cooking:egg-soup?stage=prep')).toEqual({ dish: 'egg-soup', stage: 'prep' });
    expect(parseCookingSrc('cooking:egg-soup?stage=boil')).toEqual({ dish: 'egg-soup', stage: 'boil' });
    expect(parseCookingSrc('cooking:egg-soup?stage=pour')).toEqual({ dish: 'egg-soup', stage: 'pour' });
    expect(parseCookingSrc('cooking:egg-soup')).toEqual({ dish: 'egg-soup', stage: 'prep' });
  });

  it('returns unknown for invalid dish or stage', () => {
    expect(parseCookingSrc('cooking:mini-pizza?stage=fry').dish).toBe('unknown');
    expect(parseCookingSrc('cooking:egg-soup?stage=bake').dish).toBe('unknown');
    expect(parseCookingSrc('cooking:pasta?stage=prep').dish).toBe('unknown');
    expect(parseCookingSrc('procedural:bean').dish).toBe('unknown');
  });
});
