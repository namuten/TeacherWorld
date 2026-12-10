/** The explicit design-doc set must match both the bundled lessons and docs/lesson-designs/ (no drift). */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DESIGNED_LESSON_SLUGS, lessonDesignUrl } from './help-links';

const ROOT = join(__dirname, '../../..');
const DESIGN_DIR = join(ROOT, 'docs/lesson-designs');
const LABS_DIR = join(ROOT, 'content/labs');

/** Every lesson id in the bundled content (`content/labs/<lab>/<slug>.json`, lab.json excluded). */
function bundledLessonIds(): string[] {
  return readdirSync(LABS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((lab) =>
      readdirSync(join(LABS_DIR, lab.name))
        .filter((f) => f.endsWith('.json') && f !== 'lab.json')
        .map((f) => (JSON.parse(readFileSync(join(LABS_DIR, lab.name, f), 'utf8')) as { id: string }).id),
    );
}
const designFiles = () => new Set(readdirSync(DESIGN_DIR).filter((f) => f.endsWith('.md') && f !== 'README.md'));
const slugOf = (id: string) => id.slice(id.lastIndexOf('/') + 1);

describe('lesson design docs', () => {
  it('every bundled lesson has a design doc and is in the set', () => {
    const files = designFiles();
    const ids = bundledLessonIds();
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id) => !files.has(`${slugOf(id)}.md`)), 'lessons without docs/lesson-designs/<slug>.md').toEqual([]);
    expect(ids.filter((id) => !DESIGNED_LESSON_SLUGS.has(slugOf(id))), 'lessons missing from DESIGNED_LESSON_SLUGS').toEqual([]);
  });

  it('every slug in the set has a design doc and a bundled lesson', () => {
    const files = designFiles();
    const slugs = new Set(bundledLessonIds().map(slugOf));
    expect([...DESIGNED_LESSON_SLUGS].filter((s) => !files.has(`${s}.md`)), 'set entries without a doc').toEqual([]);
    expect([...DESIGNED_LESSON_SLUGS].filter((s) => !slugs.has(s)), 'set entries without a lesson').toEqual([]);
  });

  it('the examples index exists', () => {
    expect(readdirSync(DESIGN_DIR)).toContain('README.md');
  });
});

describe('lessonDesignUrl', () => {
  it('maps each designed lesson to its GitHub doc, by lab/slug or bare slug', () => {
    for (const slug of DESIGNED_LESSON_SLUGS) {
      expect(lessonDesignUrl(`making/${slug}`)).toBe(`https://github.com/namuten/TeacherWorld/blob/main/docs/lesson-designs/${slug}.md`);
      expect(lessonDesignUrl(slug)).toBe(lessonDesignUrl(`making/${slug}`));
    }
    expect(DESIGNED_LESSON_SLUGS.size).toBe(11);
  });

  it('is undefined for a lesson without a doc', () => {
    expect(lessonDesignUrl('making/seesaw-02')).toBeUndefined();
    expect(lessonDesignUrl('')).toBeUndefined();
  });
});
