import { z } from 'zod';
import { KebabId } from '../ids';

/** Grade bands and grade-variant text — docs/content-schema.md §4. */
export const GRADE_BANDS = ['g1-2', 'g3-4', 'g5-6'] as const;
export const GradeBand = z.enum(GRADE_BANDS);
export type GradeBand = z.infer<typeof GradeBand>;

const NO_HTML = /<[a-z!/]/i;
const KoString = z
  .string()
  .refine((s) => s.trim().length > 0, 'Korean text must not be empty')
  .refine((s) => !NO_HTML.test(s), 'HTML is not allowed in content text (only **bold**)');

export const L10n = z.object({ ko: KoString, en: z.string().optional() });
export type L10n = z.infer<typeof L10n>;

/** Normalized form: `all` is the fallback, band keys override it. */
export const GTextNormalized = z.object({
  all: L10n.optional(),
  'g1-2': L10n.optional(),
  'g3-4': L10n.optional(),
  'g5-6': L10n.optional(),
});
export type GText = z.infer<typeof GTextNormalized>;

const L10nOrString = z.union([KoString.transform((ko): L10n => ({ ko })), L10n]);
const GTextRecordInput = z
  .object({ all: L10nOrString.optional(), 'g1-2': L10nOrString.optional(), 'g3-4': L10nOrString.optional(), 'g5-6': L10nOrString.optional() })
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'text must define at least one variant');

/**
 * Authoring shorthand accepted in JSON and normalized to GText:
 *   "문장" | { "ko": "문장" } | { "all": "...", "g1-2": "..." }
 */
export const GTextInput = z.union([
  KoString.transform((ko): GText => ({ all: { ko } })),
  L10n.strict().transform((t): GText => ({ all: t })),
  GTextRecordInput.transform((o): GText => o),
]);

export const BandFilter = z.object({ bands: z.array(GradeBand).optional() });

export const MediaRef = z
  .object({
    id: KebabId,
    kind: z.enum(['image', 'video', 'audio', 'model', 'sceneSnapshot']),
    src: z.string().min(1),
    alt: L10n.optional(),
    caption: GTextInput.optional(),
    credit: z.string().optional(),
    durationSec: z.number().positive().optional(),
  })
  .superRefine((m, ctx) => {
    if ((m.kind === 'image' || m.kind === 'video') && !m.alt) ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt is required for image/video' });
    if (m.src.includes('/third-party/') && !m.credit) ctx.addIssue({ code: 'custom', path: ['credit'], message: 'credit is required for third-party media' });
  });
export type MediaRef = z.infer<typeof MediaRef>;

export const Hint = BandFilter.extend({
  id: KebabId,
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  text: GTextInput,
  media: z.array(MediaRef).optional(),
});
export type Hint = z.infer<typeof Hint>;

export const TeacherNote = BandFilter.extend({
  kind: z.enum(['tip', 'safety', 'misconception', 'differentiation', 'answer', 'timing', 'materials']),
  text: L10n,
  misconceptionId: z.string().optional(),
});
export type TeacherNote = z.infer<typeof TeacherNote>;

/** Resolve grade-variant text: band → all, requested locale → ko. */
export function resolveText(text: GText | undefined, band: GradeBand, locale: 'ko' | 'en' = 'ko'): string {
  if (!text) return '';
  return text[band]?.[locale] ?? text.all?.[locale] ?? text[band]?.ko ?? text.all?.ko ?? '';
}
