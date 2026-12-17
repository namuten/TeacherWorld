import { z } from 'zod';
import { InstanceId, KebabId, PartId, PortId } from '../ids';
import { CameraPresetId } from '../assembly/geometry';
import { StepGoal } from '../assembly/goals';
import { BandFilter, GTextInput, Hint, L10n, MediaRef, TeacherNote } from './text';

/** Lesson steps — docs/content-schema.md §6 with Stage 0 amendments (stage0-contract R4, R11). */
const StepBase = BandFilter.extend({
  id: KebabId,
  title: GTextInput,
  durationMin: z.number().positive().max(30),
  optional: z.boolean().optional(),
  hints: z.array(Hint).optional(),
  teacherNotes: z.array(TeacherNote).optional(),
  media: z.array(MediaRef).optional(),
  /** Text callouts anchored in the 3D scene: "<instanceId>" | "<instanceId>.<portId>" | "<hotspotId>". */
  callouts: z.array(z.object({ anchorId: z.string().min(1), text: GTextInput })).optional(),
});

export const IntroStep = StepBase.extend({
  kind: z.literal('intro'),
  hook: GTextInput,
  showKeyQuestion: z.boolean(),
});

export const Hotspot = z.object({
  id: KebabId,
  label: GTextInput,
  description: GTextInput.optional(),
  anchor: z.string().min(1),
});

const SimParams = z.record(z.string(), z.union([z.number(), z.string(), z.boolean()]));

/** CR-12: a scenario run on the step's assembly, with optional run/stop button labels (default 실행/멈춤). */
export const SimConfig = z.object({
  scenarioId: KebabId,
  params: SimParams,
  runLabel: GTextInput.optional(),
  stopLabel: GTextInput.optional(),
});

export const ObserveSubject = z.discriminatedUnion('type', [
  z.object({ type: z.literal('parts'), partIds: z.array(PartId).min(1) }),
  z.object({ type: z.literal('model'), model: MediaRef, hotspots: z.array(Hotspot).optional() }),
  z.object({ type: z.literal('media'), media: z.array(MediaRef).min(1) }),
  /** CR-12: the lesson's assembly as built so far (view-only), optionally driven by a simulation. */
  z.object({ type: z.literal('assembly'), camera: CameraPresetId.optional(), simulation: SimConfig.optional() }),
]);

export const Prediction = z.object({
  question: GTextInput,
  choices: z.array(z.object({ id: KebabId, text: GTextInput, media: MediaRef.optional() })).min(2),
});

export const ObserveStep = StepBase.extend({
  kind: z.literal('observe'),
  subject: ObserveSubject,
  prompts: z.array(GTextInput),
  prediction: Prediction.optional(),
});

/** Content-side assembly reference build. Compiled by content-loader into commands + StepGoals. */
export const ContentPortRef = z.object({ instanceId: InstanceId, portId: PortId });
export const ContentConnection = z.object({
  a: ContentPortRef,
  b: ContentPortRef,
  /** Quarter-turn spin about the connection axis; omitted = engine canonical snap. */
  orient: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).optional(),
  /** CR-5: insertion depth along the joint axis in U from the male port origin (multiple of `axialSteps`). Omitted = 0. */
  axialOffset: z.number().nonnegative().optional(),
  note: z.string().optional(),
});
export const PartPlacement = z.object({ instanceId: InstanceId, partId: PartId, color: z.string().optional() });

export const AssemblyStepGoal = z.object({
  addParts: z.array(PartPlacement),
  removeParts: z.array(InstanceId).optional(),
  connections: z.array(ContentConnection),
  highlight: z.array(InstanceId).optional(),
  camera: CameraPresetId.optional(),
});

export const AssembleStep = StepBase.extend({
  kind: z.literal('assemble'),
  instruction: GTextInput,
  goal: AssemblyStepGoal,
  /** Extra goals APPENDED to the compiled hasPart/connected goals (e.g. meshes, simOutput). Never replaces them. */
  goalOverride: z.array(StepGoal).optional(),
  check: z.enum(['teacher', 'engine']),
  commonErrors: z.array(z.object({ text: GTextInput, fix: GTextInput })).optional(),
});

export const Variable = BandFilter.extend({
  id: KebabId,
  label: GTextInput,
  kind: z.enum(['categorical', 'number', 'count', 'rating']),
  unit: z.string().optional(),
  values: z.array(z.object({ id: KebabId, label: GTextInput })).optional(),
  /** CR-6: which simulation output fills this (dependent) variable in the record table. */
  simOutput: z
    .object({
      /** A SimOutputKey or a scenario-specific `scalars` key. */
      key: z.string().min(1),
      /** Binding name (instanceId) for per-instance outputs. */
      target: z.string().optional(),
      transform: z.enum(['abs', 'signToSameOpposite']).optional(),
    })
    .optional(),
});

export const ExpectedObservation = z.object({
  variableId: KebabId,
  value: z.union([z.number(), z.string()]).optional(),
  tolerance: z.number().nonnegative().optional(),
  description: GTextInput,
});

export const Trial = BandFilter.extend({
  id: KebabId,
  label: GTextInput,
  setup: z.record(z.string(), z.union([z.string(), z.number()])),
  setupGoal: AssemblyStepGoal.optional(),
  instruction: GTextInput.optional(),
  expected: z.array(ExpectedObservation).min(1),
  extension: z.boolean().optional(),
});

export const ExperimentStep = StepBase.extend({
  kind: z.literal('experiment'),
  question: GTextInput,
  setupInstruction: GTextInput.optional(),
  prediction: Prediction.optional(),
  variables: z.object({
    independent: z.array(Variable).min(1),
    dependent: z.array(Variable).min(1),
    controlled: z.array(GTextInput),
  }),
  trials: z.array(Trial).min(2),
  repeats: z.int().positive().optional(),
  recordTable: z.boolean(),
  classOrganization: z.enum(['all-same', 'jigsaw']).optional(),
  simulation: z
    .object({ scenarioId: KebabId, params: SimParams, trialParams: z.record(z.string(), SimParams).optional() })
    .optional(),
  realVsSimNote: GTextInput.optional(),
});

export const ExplainStep = StepBase.extend({
  kind: z.literal('explain'),
  body: z.array(GTextInput).min(1),
  keyTerms: z.array(BandFilter.extend({ term: L10n, definition: GTextInput })).optional(),
  misconceptionIds: z.array(z.string()).optional(),
  realWorld: z.array(z.object({ text: GTextInput, media: MediaRef.optional() })).optional(),
});

const QuizBase = BandFilter.extend({
  id: KebabId,
  prompt: GTextInput,
  media: MediaRef.optional(),
  feedback: z.object({
    correct: GTextInput,
    incorrect: GTextInput,
    perChoice: z.record(z.string(), GTextInput).optional(),
  }),
  explanation: GTextInput.optional(),
  misconceptionId: z.string().optional(),
});
export const QuizChoice = z.object({ id: KebabId, text: GTextInput.optional(), media: MediaRef.optional() });

export const QuizItem = z
  .discriminatedUnion('type', [
    QuizBase.extend({ type: z.literal('multipleChoice'), choices: z.array(QuizChoice).min(2).max(4), answer: z.array(KebabId).min(1), multiSelect: z.boolean() }),
    QuizBase.extend({ type: z.literal('trueFalse'), answer: z.boolean() }),
    QuizBase.extend({ type: z.literal('ordering'), items: z.array(QuizChoice).min(3).max(5), answer: z.array(KebabId) }),
    QuizBase.extend({
      type: z.literal('imageSelect'),
      choices: z.array(QuizChoice.extend({ media: MediaRef })).min(2).max(4),
      answer: z.array(KebabId).min(1),
      multiSelect: z.boolean(),
    }),
  ])
  .superRefine((q, ctx) => {
    if (q.type === 'multipleChoice' || q.type === 'imageSelect') {
      const ids = new Set(q.choices.map((c) => c.id));
      if (!q.multiSelect && q.answer.length !== 1) ctx.addIssue({ code: 'custom', path: ['answer'], message: 'single-select needs exactly one answer' });
      q.answer.forEach((a) => ids.has(a) || ctx.addIssue({ code: 'custom', path: ['answer'], message: `answer ${a} is not a choice` }));
    }
    if (q.type === 'ordering') {
      const items = q.items.map((i) => i.id).sort().join('|');
      if ([...q.answer].sort().join('|') !== items) ctx.addIssue({ code: 'custom', path: ['answer'], message: 'ordering answer must be a permutation of item ids' });
    }
  });

export const QuizStep = StepBase.extend({
  kind: z.literal('quiz'),
  items: z.array(QuizItem).min(1),
  shortSessionItemIds: z.array(KebabId).optional(),
  revealMode: z.literal('teacher'),
});

export const WrapUpStep = StepBase.extend({
  kind: z.literal('wrapUp'),
  takeaways: z.array(GTextInput).min(1),
  reflection: GTextInput.optional(),
  homeConnection: GTextInput.optional(),
  cleanupChecklist: z.boolean().optional(),
  nextLessonId: z.string().optional(),
});

export const LessonStep = z.discriminatedUnion('kind', [
  IntroStep, ObserveStep, AssembleStep, ExperimentStep, ExplainStep, QuizStep, WrapUpStep,
]);

export const STEP_KINDS = ['intro', 'observe', 'assemble', 'experiment', 'explain', 'quiz', 'wrapUp'] as const;
export type StepKind = (typeof STEP_KINDS)[number];
export type IntroStep = z.infer<typeof IntroStep>;
export type ObserveStep = z.infer<typeof ObserveStep>;
export type ObserveSubject = z.infer<typeof ObserveSubject>;
export type ObserveAssemblySubject = Extract<ObserveSubject, { type: 'assembly' }>;
export type SimConfig = z.infer<typeof SimConfig>;
export type AssembleStep = z.infer<typeof AssembleStep>;
export type ExperimentStep = z.infer<typeof ExperimentStep>;
export type ExplainStep = z.infer<typeof ExplainStep>;
export type QuizStep = z.infer<typeof QuizStep>;
export type QuizItem = z.infer<typeof QuizItem>;
export type WrapUpStep = z.infer<typeof WrapUpStep>;
export type LessonStep = z.infer<typeof LessonStep>;
export type AssemblyStepGoal = z.infer<typeof AssemblyStepGoal>;
export type ContentConnection = z.infer<typeof ContentConnection>;
export type Trial = z.infer<typeof Trial>;
export type Variable = z.infer<typeof Variable>;
