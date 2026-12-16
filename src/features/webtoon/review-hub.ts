import { resolveText, type GradeBand } from '@/contracts';
import { getLesson, listLessons, type ContentIndex } from '@/content-loader';
import type { StringKey } from '@/ui';
import { LAB_CARDS } from '../shared/labs';
import { lessonIdFrom, lessonSlug, webtoonPath } from '../shared/lesson-urls';

/** One lesson row in the phone review hub: always links to the lesson's student webtoon. */
export interface HubLesson {
  id: string;
  labId: string;
  slug: string;
  title: string;
  gradeBands: readonly GradeBand[];
  href: string;
}

export interface HubSection {
  labId: string;
  titleKey: StringKey;
  lessons: HubLesson[];
}

export interface ReviewHub {
  /** The lesson named in the current path, when it has a webtoon. */
  focus: HubLesson | null;
  sections: HubSection[];
}

/** Lab and lesson slug from a hash path such as `/labs/plant/lessons/bean-life-01/2`. */
export function parseHubFocus(pathname: string): { labId?: string; slug?: string } {
  const m = /^\/labs\/([^/]+)(?:\/lessons\/([^/]+))?/.exec(pathname);
  if (!m?.[1]) return {};
  return m[2] ? { labId: m[1], slug: m[2] } : { labId: m[1] };
}

/**
 * Sections for the phone review hub: labs in home order (the lab named in the path first), each with
 * its lessons that carry a webtoon. Labs without such lessons are left out.
 */
export function buildReviewHub(index: ContentIndex, opts: { includeDrafts: boolean; pathname: string }): ReviewHub {
  const { labId: focusLab, slug: focusSlug } = parseHubFocus(opts.pathname);
  const sections: HubSection[] = [];
  for (const card of LAB_CARDS) {
    const lab = index.labs.get(card.id);
    if (!lab || (lab.status !== 'published' && !opts.includeDrafts)) continue;
    const lessons = listLessons(index, { labId: card.id, includeDrafts: opts.includeDrafts })
      .filter((l) => getLesson(index, l.id)?.webtoon)
      .map((l): HubLesson => {
        const slug = lessonSlug(l.id);
        return {
          id: l.id,
          labId: l.labId,
          slug,
          title: resolveText(l.title, l.gradeBands[0] ?? 'g3-4'),
          gradeBands: l.gradeBands,
          href: webtoonPath(l.labId, slug),
        };
      });
    if (lessons.length > 0) sections.push({ labId: card.id, titleKey: card.titleKey, lessons });
  }
  const front = sections.findIndex((s) => s.labId === focusLab);
  if (front > 0) sections.unshift(...sections.splice(front, 1));
  const focusId = focusLab && focusSlug ? lessonIdFrom(focusLab, focusSlug) : undefined;
  const focus = sections.flatMap((s) => s.lessons).find((l) => l.id === focusId) ?? null;
  return { focus, sections };
}
