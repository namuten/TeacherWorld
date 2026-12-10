/**
 * Teacher guides and the lesson-proposal form, rendered by GitHub (the repository is public).
 * One place for the URLs: home header, settings "도움말" and the `?` overlay link here.
 */
const REPO = 'https://github.com/namuten/TeacherWorld';

export const HELP_LINKS = {
  teacherGuide: `${REPO}/blob/main/docs/teacher-guide.ko.md`,
  authoringGuide: `${REPO}/blob/main/docs/content-authoring-guide.ko.md`,
  proposeLesson: `${REPO}/issues/new/choose`,
} as const;
export type HelpLinkId = keyof typeof HELP_LINKS;
