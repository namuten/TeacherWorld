import { describe, expect, it } from 'vitest';
import { getLesson, loadBundledContent } from '@/content-loader';
import { buildReviewHub, parseHubFocus } from './review-hub';

const index = loadBundledContent().index;
const WEBTOON_IDS = [
  'making/gear-spinner-01',
  'making/seesaw-01',
  'making/stable-tower-01',
  'making/toy-motorcycle-01',
  'making/lever-lift-01',
  'animal/fish-bird-01',
  'plant/bean-life-01',
  'insect/insect-body-01',
  'cooking/fried-egg-01',
  'cooking/mini-pizza-01',
  'cooking/egg-soup-01',
  'cooking/carrot-egg-01',
  'cooking/enoki-jeon-01',
  'cooking/squid-strips-01',
  'cooking/spinach-namul-01',
  'cooking/quail-eggs-01',
  'cooking/dakbokkeumtang-01',
];

describe('parseHubFocus', () => {
  it('reads the lab and lesson from any lesson path', () => {
    expect(parseHubFocus('/labs/plant/lessons/bean-life-01/2')).toEqual({ labId: 'plant', slug: 'bean-life-01' });
    expect(parseHubFocus('/labs/plant/lessons/bean-life-01')).toEqual({ labId: 'plant', slug: 'bean-life-01' });
    expect(parseHubFocus('/labs/plant')).toEqual({ labId: 'plant' });
  });

  it('returns nothing for paths outside labs', () => {
    expect(parseHubFocus('/')).toEqual({});
    expect(parseHubFocus('/settings')).toEqual({});
  });
});

describe('buildReviewHub', () => {
  it('lists every published lesson with a webtoon, grouped in lab order, with no focus at home', () => {
    const hub = buildReviewHub(index, { includeDrafts: false, pathname: '/' });
    const lessons = hub.sections.flatMap((s) => s.lessons);
    expect(lessons.map((l) => l.id).sort()).toEqual([...WEBTOON_IDS].sort());
    for (const l of lessons) {
      const full = getLesson(index, l.id);
      expect(full?.webtoon).toBeDefined();
      expect(full?.status).toBe('published');
      expect(l.href).toBe(`/labs/${l.labId}/lessons/${l.slug}/webtoon`);
      expect(l.title.length).toBeGreaterThan(0);
    }
    expect(hub.sections.map((s) => s.labId)).toEqual(['making', 'plant', 'animal', 'insect', 'cooking']);
    expect(hub.sections.every((s) => s.lessons.length > 0)).toBe(true);
    expect(hub.focus).toBeNull();
  });

  it('moves the lab named in the path to the front', () => {
    const hub = buildReviewHub(index, { includeDrafts: false, pathname: '/labs/insect' });
    expect(hub.sections[0]?.labId).toBe('insect');
    expect(hub.sections).toHaveLength(5);
    expect(hub.focus).toBeNull();
  });

  it('focuses the lesson named in the path', () => {
    const hub = buildReviewHub(index, { includeDrafts: false, pathname: '/labs/plant/lessons/bean-life-01' });
    expect(hub.focus?.id).toBe('plant/bean-life-01');
    expect(hub.sections[0]?.labId).toBe('plant');
    expect(hub.sections[0]?.lessons.some((l) => l.id === 'plant/bean-life-01')).toBe(true);
  });

  it('ignores a lesson without a webtoon and unknown labs', () => {
    const draft = buildReviewHub(index, { includeDrafts: true, pathname: '/labs/making/lessons/cam-toy-01' });
    expect(draft.focus).toBeNull();
    expect(draft.sections[0]?.labId).toBe('making');
    const unknown = buildReviewHub(index, { includeDrafts: false, pathname: '/labs/nope/lessons/x' });
    expect(unknown.focus).toBeNull();
    expect(unknown.sections.map((s) => s.labId)).toEqual(['making', 'plant', 'animal', 'insect', 'cooking']);
  });
});
