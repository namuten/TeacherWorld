/** The toy motorcycle lesson is published (owner decision 2026-12-16), so a production index serves it. */
import { describe, expect, it } from 'vitest';
import { loadBundledContent } from './bundled';
import { getLesson, listLessons, publishedOnly } from './queries';

const LESSON_ID = 'making/toy-motorcycle-01';

describe('making/toy-motorcycle-01 in production', () => {
  it('is published and listed in the publishedOnly index', () => {
    const { index } = loadBundledContent();
    expect(getLesson(index, LESSON_ID)?.status).toBe('published');
    const prod = publishedOnly(index);
    expect(getLesson(prod, LESSON_ID)).toBeDefined();
    expect(listLessons(prod, { labId: 'making' }).map((l) => l.id)).toContain(LESSON_ID);
  });
});
