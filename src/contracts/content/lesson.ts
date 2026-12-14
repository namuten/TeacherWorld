import { z } from 'zod';
import { KebabId, LabId, LessonId, MisconceptionId, SemVer } from '../ids';
import { LessonStep } from './steps';
import { BandFilter, GradeBand, GTextInput, L10n, MediaRef, TeacherNote } from './text';

/** Lab, lesson, concepts, glossary, catalog labels — docs/content-schema.md §5, §7. */
export const LabCapability = z.enum(['assembly', 'simulation', 'specimenObserve']);
export const ContentStatus = z.enum(['draft', 'review', 'published']);

export const Lab = z
  .object({
    schemaVersion: z.literal(1),
    id: LabId,
    version: SemVer,
    title: L10n,
    description: GTextInput,
    icon: MediaRef.optional(),
    capabilities: z.array(LabCapability),
    partCatalogId: KebabId.optional(),
    lessonOrder: z.array(LessonId),
    status: ContentStatus,
  })
  .refine((l) => !l.capabilities.includes('assembly') || !!l.partCatalogId, {
    message: 'partCatalogId is required when the lab has the assembly capability',
    path: ['partCatalogId'],
  });

export const CurriculumLink = z.object({
  framework: z.literal('kr-2022'),
  gradeGroup: z.enum(['1-2', '3-4', '5-6']),
  subject: z.enum(['슬기로운 생활', '즐거운 생활', '과학', '실과', '수학']),
  area: z.string().optional(),
  standardCode: z.string().optional(),
  alignment: z.enum(['core', 'enrichment']),
  note: L10n.optional(),
});

export const Misconception = z.object({ id: MisconceptionId, belief: L10n, correction: L10n });

export const KitRequirement = z.object({
  catalogId: KebabId.optional(),
  parts: z.array(z.object({ partId: KebabId, qty: z.int().positive() })),
  buildUnit: z.enum(['student', 'pair', 'group']),
  extraMaterials: z.array(z.object({ name: L10n, qty: z.string().optional() })).optional(),
});

export const SessionPlan = z.object({
  minutes: z.union([z.literal(40), z.literal(60), z.literal(80)]),
  skipStepIds: z.array(KebabId),
  durationOverrides: z.record(z.string(), z.number().positive()).optional(),
});

/** Student-facing review webtoon (CR-7): image pages only; alt carries the page's Korean dialogue. */
export const LessonWebtoon = z.object({
  title: GTextInput,
  pages: z
    .array(MediaRef)
    .min(1)
    .refine((pages) => pages.every((p) => p.kind === 'image'), { message: 'every webtoon page must be an image' }),
  credit: z.string().optional(),
});

export const Lesson = z.object({
  schemaVersion: z.literal(1),
  id: LessonId,
  labId: LabId,
  version: SemVer,
  status: ContentStatus,
  updatedAt: z.iso.date(),
  review: z
    .object({ scienceReviewer: z.string().optional(), reviewedAt: z.iso.date().optional(), teacherPilot: z.boolean().optional() })
    .optional(),
  title: GTextInput,
  keyQuestion: GTextInput,
  summary: GTextInput,
  gradeBands: z.array(GradeBand).min(1),
  defaultMinutes: z.union([z.literal(40), z.literal(60), z.literal(80)]),
  sessionPlans: z.array(SessionPlan).optional(),
  objectives: z.array(BandFilter.extend({ id: KebabId, text: GTextInput })).min(1),
  concepts: z.array(KebabId),
  curriculumLinks: z.array(CurriculumLink),
  misconceptions: z.array(Misconception),
  prerequisites: z.array(LessonId).optional(),
  kit: KitRequirement.optional(),
  safety: z.array(L10n).optional(),
  steps: z.array(LessonStep).min(1),
  teacherNotes: z.array(TeacherNote).optional(),
  media: z.array(MediaRef).optional(),
  webtoon: LessonWebtoon.optional(),
});

export const Concept = z.object({ id: KebabId, labIds: z.array(LabId), name: GTextInput, bands: z.array(GradeBand) });
export const ConceptsFile = z.object({ schemaVersion: z.literal(1), concepts: z.array(Concept) });

export const GlossaryEntry = z.object({
  id: KebabId,
  term: GTextInput,
  firstUseGloss: GTextInput.optional(),
  avoid: z.array(z.string()).optional(),
});
export const GlossaryFile = z.object({ schemaVersion: z.literal(1), entries: z.array(GlossaryEntry) });

/** content/catalogs/<catalogId>.ko.json — kid-facing part names (A03), keyed by partId. */
export const CatalogLabels = z.object({
  schemaVersion: z.literal(1),
  catalogId: KebabId,
  names: z.record(KebabId, GTextInput),
});

export type LabCapability = z.infer<typeof LabCapability>;
export type Lab = z.infer<typeof Lab>;
export type Lesson = z.infer<typeof Lesson>;
export type LessonWebtoon = z.infer<typeof LessonWebtoon>;
export type LessonInput = z.input<typeof Lesson>;
export type Concept = z.infer<typeof Concept>;
export type GlossaryEntry = z.infer<typeof GlossaryEntry>;
export type CatalogLabels = z.infer<typeof CatalogLabels>;
export type Misconception = z.infer<typeof Misconception>;
