import { resolveText, type GradeBand, type Lab, type Lesson, type PartCatalog } from '@/contracts';
import { gradeToBand } from './grades';
import type { ContentIndex, LessonSummary } from './types';

export interface LessonQuery {
  readonly labId?: string;
  readonly grade?: number;
  /** Show draft/review lessons (dev builds). Default false = published only. */
  readonly includeDrafts?: boolean;
}

export function listLabs(index: ContentIndex): Lab[] {
  return [...index.labs.values()];
}

export function listLessons(index: ContentIndex, q: LessonQuery = {}): LessonSummary[] {
  const band = q.grade !== undefined ? gradeToBand(q.grade) : undefined;
  const lab = q.labId ? index.labs.get(q.labId) : undefined;
  const order = lab?.lessonOrder ?? [];
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...index.lessons.values()]
    .filter((l) => !q.labId || l.labId === q.labId)
    .filter((l) => q.includeDrafts || l.status === 'published')
    .filter((l) => !band || l.gradeBands.includes(band))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id))
    .map((l) => ({
      id: l.id, labId: l.labId, gradeBands: l.gradeBands, status: l.status,
      defaultMinutes: l.defaultMinutes, title: l.title, summary: l.summary,
    }));
}

/**
 * The index a production build serves (Stage 6, QA stage6-review #1): only published labs and
 * the published lessons of published labs. List filters alone don't stop direct URLs or saved
 * resume positions from opening unreviewed content, so unpublished entries leave the index entirely.
 */
export function publishedOnly(index: ContentIndex): ContentIndex {
  const labs = new Map([...index.labs].filter(([, lab]) => lab.status === 'published'));
  const lessons = new Map(
    [...index.lessons].filter(([, lesson]) => lesson.status === 'published' && labs.has(lesson.labId)),
  );
  return { ...index, labs, lessons };
}

export function getLesson(index: ContentIndex, id: string): Lesson | undefined {
  return index.lessons.get(id);
}

export function getCatalogForLab(index: ContentIndex, labId: string): PartCatalog | undefined {
  const id = index.labs.get(labId)?.partCatalogId;
  return id ? index.catalogs.get(id) : undefined;
}

/** Kid-facing part name for a band; falls back to the part id. */
export function partName(index: ContentIndex, catalogId: string, partId: string, band: GradeBand): string {
  const name = index.catalogLabels.get(catalogId)?.names[partId];
  return name ? resolveText(name, band) : partId;
}

/** Steps visible for a band (band filters applied). */
export function stepsForBand(lesson: Lesson, band: GradeBand): Lesson['steps'] {
  return lesson.steps.filter((s) => !s.bands || s.bands.includes(band));
}
