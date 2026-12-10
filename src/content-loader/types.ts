import type { CatalogLabels, Concept, GradeBand, Lab, Lesson, PartCatalog } from '@/contracts';

/** Raw, unvalidated content keyed by repo-relative path (e.g. "content/labs/making/lab.json"). */
export interface RawContent {
  readonly files: Readonly<Record<string, unknown>>;
}

export type IssueLevel = 'error' | 'warning';
export interface ContentIssue {
  readonly level: IssueLevel;
  readonly file: string;
  readonly path?: string;
  readonly message: string;
}

export interface ContentIndex {
  readonly labs: ReadonlyMap<string, Lab>;
  readonly lessons: ReadonlyMap<string, Lesson>;
  readonly catalogs: ReadonlyMap<string, PartCatalog>;
  readonly catalogLabels: ReadonlyMap<string, CatalogLabels>;
  readonly concepts: ReadonlyMap<string, Concept>;
}

export interface LoadResult {
  readonly index: ContentIndex;
  readonly issues: readonly ContentIssue[];
}

export interface LessonSummary {
  readonly id: string;
  readonly labId: string;
  readonly gradeBands: readonly GradeBand[];
  readonly status: Lesson['status'];
  readonly defaultMinutes: number;
  readonly title: Lesson['title'];
  readonly summary: Lesson['summary'];
}

export interface LoadOptions {
  /** Scenario ids from the engine registry; when omitted, scenario references are only warned about. */
  readonly knownScenarioIds?: readonly string[];
}
