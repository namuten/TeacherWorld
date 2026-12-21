import { describe, expect, it } from 'vitest';
import { parseCookingSrc } from './cooking-src';

describe('parseCookingSrc', () => {
  it('parses valid mini-pizza and egg-soup stages', () => {
    expect(parseCookingSrc('cooking:mini-pizza?stage=prep')).toEqual({ dish: 'mini-pizza', stage: 'prep' });
    expect(parseCookingSrc('cooking:mini-pizza?stage=bake')).toEqual({ dish: 'mini-pizza', stage: 'bake' });
    expect(parseCookingSrc('cooking:egg-soup?stage=boil')).toEqual({ dish: 'egg-soup', stage: 'boil' });
    expect(parseCookingSrc('cooking:egg-soup?stage=pour')).toEqual({ dish: 'egg-soup', stage: 'pour' });
  });

  it('parses all 6 additional Korean dishes and stages', () => {
    expect(parseCookingSrc('cooking:carrot-egg?stage=prep')).toEqual({ dish: 'carrot-egg', stage: 'prep' });
    expect(parseCookingSrc('cooking:carrot-egg?stage=cook')).toEqual({ dish: 'carrot-egg', stage: 'cook' });
    expect(parseCookingSrc('cooking:enoki-jeon?stage=prep')).toEqual({ dish: 'enoki-jeon', stage: 'prep' });
    expect(parseCookingSrc('cooking:enoki-jeon?stage=cook')).toEqual({ dish: 'enoki-jeon', stage: 'cook' });
    expect(parseCookingSrc('cooking:squid-strips?stage=prep')).toEqual({ dish: 'squid-strips', stage: 'prep' });
    expect(parseCookingSrc('cooking:squid-strips?stage=mix')).toEqual({ dish: 'squid-strips', stage: 'mix' });
    expect(parseCookingSrc('cooking:spinach-namul?stage=blanch')).toEqual({ dish: 'spinach-namul', stage: 'blanch' });
    expect(parseCookingSrc('cooking:spinach-namul?stage=mix')).toEqual({ dish: 'spinach-namul', stage: 'mix' });
    expect(parseCookingSrc('cooking:quail-eggs?stage=prep')).toEqual({ dish: 'quail-eggs', stage: 'prep' });
    expect(parseCookingSrc('cooking:quail-eggs?stage=braise')).toEqual({ dish: 'quail-eggs', stage: 'braise' });
    expect(parseCookingSrc('cooking:dakbokkeumtang?stage=prep')).toEqual({ dish: 'dakbokkeumtang', stage: 'prep' });
    expect(parseCookingSrc('cooking:dakbokkeumtang?stage=braise')).toEqual({ dish: 'dakbokkeumtang', stage: 'braise' });
  });

  it('returns unknown for invalid dish or stage', () => {
    expect(parseCookingSrc('cooking:carrot-egg?stage=bake').dish).toBe('unknown');
    expect(parseCookingSrc('cooking:pasta?stage=prep').dish).toBe('unknown');
    expect(parseCookingSrc('procedural:bean').dish).toBe('unknown');
  });
});
