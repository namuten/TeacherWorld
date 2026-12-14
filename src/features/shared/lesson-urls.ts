import { GRADE_BANDS, type GradeBand } from '@/contracts';
import { gradeToBand } from '@/content-loader';

/** Lesson ids are "<lab>/<slug>"; URLs carry only the slug. */
export function lessonSlug(lessonId: string): string {
  const i = lessonId.indexOf('/');
  return i < 0 ? lessonId : lessonId.slice(i + 1);
}
export function lessonIdFrom(labId: string, slug: string): string {
  return `${labId}/${slug}`;
}
export function labPath(labId: string, grade?: number | null): string {
  return grade ? `/labs/${labId}?grade=${grade}` : `/labs/${labId}`;
}
export function lessonPath(labId: string, slug: string, band?: GradeBand): string {
  return `/labs/${labId}/lessons/${slug}${band ? `?band=${band}` : ''}`;
}
/** Student review webtoon (CR-7); step id "webtoon" is reserved so this never collides with stepPath. */
export function webtoonPath(labId: string, slug: string): string {
  return `/labs/${labId}/lessons/${slug}/webtoon`;
}
export function stepPath(labId: string, slug: string, stepId: string, opts: { band?: GradeBand; present?: boolean } = {}): string {
  const q = new URLSearchParams();
  if (opts.band) q.set('band', opts.band);
  if (opts.present) q.set('present', '1');
  const s = q.toString();
  return `/labs/${labId}/lessons/${slug}/${stepId}${s ? `?${s}` : ''}`;
}

export function isBand(v: unknown): v is GradeBand {
  return typeof v === 'string' && (GRADE_BANDS as readonly string[]).includes(v);
}

/** Active band: explicit (URL) if the lesson supports it, else from the remembered grade, else the lesson's first band. */
export function chooseBand(lessonBands: readonly GradeBand[], explicit: string | null | undefined, lastGrade: number | null): GradeBand {
  if (isBand(explicit) && lessonBands.includes(explicit)) return explicit;
  if (lastGrade) {
    const b = gradeToBand(lastGrade);
    if (lessonBands.includes(b)) return b;
  }
  return lessonBands[0] ?? 'g3-4';
}

export function parseGrade(v: string | null): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}
