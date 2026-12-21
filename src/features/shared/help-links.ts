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

/**
 * Lessons with a filled lesson-design template in docs/lesson-designs/<slug>.md. Explicit on purpose;
 * help-links.test.ts checks it against the bundled lessons and the docs directory. Drafts are
 * unreachable in production, so their links only show in preview/dev builds.
 */
export const DESIGNED_LESSON_SLUGS: ReadonlySet<string> = new Set([
  // published
  'stable-tower-01',
  'seesaw-01',
  'gear-spinner-01',
  'insect-body-01',
  'lever-lift-01',
  'bean-life-01',
  'fish-bird-01',
  'fried-egg-01',
  'mini-pizza-01',
  'egg-soup-01',
  'carrot-egg-01',
  'enoki-jeon-01',
  'squid-strips-01',
  'spinach-namul-01',
  'quail-eggs-01',
  'dakbokkeumtang-01',
  // drafts (Making lab)
  'rolling-car-01',
  'strong-bridge-01',
  'crank-winch-01',
  'gear-car-01',
  'pulley-crane-01',
  'rubber-car-01',
  'cam-toy-01',
  'toy-motorcycle-01',
]);

/** The lesson's design example on GitHub; `lessonId` is `lab/slug` (or a bare slug). Undefined without one. */
export function lessonDesignUrl(lessonId: string): string | undefined {
  const slug = lessonId.slice(lessonId.lastIndexOf('/') + 1);
  return DESIGNED_LESSON_SLUGS.has(slug) ? `${REPO}/blob/main/docs/lesson-designs/${slug}.md` : undefined;
}
