/**
 * Teacher guides and the lesson-proposal form, rendered by GitHub (the repository is public).
 * One place for the URLs: home header, settings "도움말" and the `?` overlay link here.
 */
const REPO = 'https://github.com/namuten/TeacherWorld';

export const HELP_LINKS = {
  teacherGuide: `${REPO}/blob/main/docs/teacher-guide.ko.md`,
  authoringGuide: `${REPO}/blob/main/docs/content-authoring-guide.ko.md`,
  proposeLesson: `${REPO}/issues/new/choose`,
  designExamples: `${REPO}/blob/main/docs/lesson-designs/README.md`,
} as const;
export type HelpLinkId = keyof typeof HELP_LINKS;

/** Published lessons with a filled lesson-design template in docs/lesson-designs/ (by slug). */
const DESIGNED_LESSONS: ReadonlySet<string> = new Set(['stable-tower-01', 'seesaw-01', 'gear-spinner-01', 'insect-body-01']);

/** The lesson's design example on GitHub; `lessonId` is `lab/slug` (or a bare slug). Undefined without one. */
export function lessonDesignUrl(lessonId: string): string | undefined {
  const slug = lessonId.slice(lessonId.lastIndexOf('/') + 1);
  return DESIGNED_LESSONS.has(slug) ? `${REPO}/blob/main/docs/lesson-designs/${slug}.md` : undefined;
}
