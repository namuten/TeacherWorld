import { z } from 'zod';
import { PartId, PortId } from '../ids';
import { PartCategory } from './catalog';

/** Tolerant step goals — docs/simulation-contract.md §6. Topology only, never poses. */
export const PartSelector = z.union([
  z.object({ partId: PartId }),
  z.object({ tag: z.string().min(1) }),
  z.object({ category: PartCategory }),
  z.object({ role: z.string().min(1) }),
]);

export const PortSelector = z.object({
  ports: z.array(PortId).optional(),
  useSymmetry: z.boolean().optional(),
});

const GoalEnd = z.object({ bind: z.string().optional(), part: PartSelector, port: PortSelector.optional() });
const GoalPart = z.object({ bind: z.string().optional(), part: PartSelector });

export const SimOutputKey = z.enum(['rpm', 'direction', 'ratio', 'linearSpeed', 'distance', 'turns']);

export type StepGoal =
  | { kind: 'hasPart'; bind?: string; part: z.infer<typeof PartSelector>; count?: { min?: number; max?: number } }
  | { kind: 'connected'; a: z.infer<typeof GoalEnd>; b: z.infer<typeof GoalEnd>; joint?: 'rigid' | 'revolute'; direct?: boolean }
  | { kind: 'meshes'; a: z.infer<typeof GoalPart>; b: z.infer<typeof GoalPart> }
  | { kind: 'coaxial'; a: z.infer<typeof GoalPart>; b: z.infer<typeof GoalPart> }
  | { kind: 'simOutput'; output: z.infer<typeof SimOutputKey>; target?: string; op: 'eq' | 'gt' | 'lt' | 'between'; value: number | readonly [number, number] | string }
  | { kind: 'all'; goals: readonly StepGoal[] }
  | { kind: 'any'; goals: readonly StepGoal[] };

export const StepGoal: z.ZodType<StepGoal> = z.lazy(() =>
  z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('hasPart'), bind: z.string().optional(), part: PartSelector, count: z.object({ min: z.int().nonnegative().optional(), max: z.int().nonnegative().optional() }).optional() }),
    z.object({ kind: z.literal('connected'), a: GoalEnd, b: GoalEnd, joint: z.enum(['rigid', 'revolute']).optional(), direct: z.boolean().optional() }),
    z.object({ kind: z.literal('meshes'), a: GoalPart, b: GoalPart }),
    z.object({ kind: z.literal('coaxial'), a: GoalPart, b: GoalPart }),
    z.object({
      kind: z.literal('simOutput'), output: SimOutputKey, target: z.string().optional(),
      op: z.enum(['eq', 'gt', 'lt', 'between']),
      value: z.union([z.number(), z.tuple([z.number(), z.number()]).readonly(), z.string()]),
    }),
    z.object({ kind: z.literal('all'), goals: z.array(StepGoal) }),
    z.object({ kind: z.literal('any'), goals: z.array(StepGoal) }),
  ]),
);

export interface GoalReport {
  readonly satisfied: boolean;
  readonly results: readonly { goalIndex: number; satisfied: boolean; bindings?: Record<string, string>; hintKey?: string }[];
  readonly progress: number;
}

export type PartSelector = z.infer<typeof PartSelector>;
export type PortSelector = z.infer<typeof PortSelector>;
export type SimOutputKey = z.infer<typeof SimOutputKey>;
