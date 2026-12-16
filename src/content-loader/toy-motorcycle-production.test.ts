/** The draft toy motorcycle lesson must not reach a production index (Global Constraint: invisible in production). */
import { describe, expect, it } from 'vitest';
import { loadBundledContent } from './bundled';
import { getLesson, listLessons, publishedOnly } from './queries';

const LESSON_ID = 'making/toy-motorcycle-01';

describe('making/toy-motorcycle-01 in production', () => {
  it('is a draft present in the full index but absent from publishedOnly', () => {
    const { index } = loadBundledContent(); // vitest runs with import.meta.env.DEV, so drafts are included
    expect(getLesson(index, LESSON_ID)?.status).toBe('draft');
    const prod = publishedOnly(index);
    expect(getLesson(prod, LESSON_ID)).toBeUndefined();
    expect(listLessons(prod, { labId: 'making' }).map((l) => l.id)).not.toContain(LESSON_ID);
  });
});
