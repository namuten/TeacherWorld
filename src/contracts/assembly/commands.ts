import { z } from 'zod';
import { InstanceId, PartId, PortId } from '../ids';
import { PortRef, SavedAssembly } from './saved-assembly';
import { Pose } from './geometry';

/** Engine commands — docs/simulation-contract.md §5. Plain serializable data. */
const SnapEnd = z.union([PortRef, z.object({ tray: PortId })]);
const SnapPair = z.object({ male: SnapEnd, female: SnapEnd, axialOffset: z.number().nonnegative() });

export const SnapResult = z.object({
  pose: Pose,
  primary: SnapPair,
  extra: z.array(SnapPair),
  score: z.number(),
});

export const CommandError = z.enum([
  'unknown-part', 'unknown-instance', 'unknown-port', 'incompatible-ports', 'port-occupied',
  'collision', 'locked', 'simulation-running', 'invalid-pose', 'load-failed',
]);

export type EngineCommand =
  | { type: 'addPart'; instanceId?: string; partId: string; pose: z.infer<typeof Pose>; color?: string; role?: string }
  | { type: 'movePart'; instanceId: string; pose: z.infer<typeof Pose> }
  | { type: 'rotatePart'; instanceId: string; axis: 'x' | 'y' | 'z'; quarterTurns: -1 | 1 | 2 }
  | { type: 'connect'; male: z.infer<typeof PortRef>; female: z.infer<typeof PortRef>; axialOffset?: number; orient?: 0 | 1 | 2 | 3 }
  | { type: 'placeAndConnect'; instanceId?: string; partId: string; snap: z.infer<typeof SnapResult>; color?: string; role?: string }
  | { type: 'disconnect'; connectionId: string }
  | { type: 'detachPart'; instanceId: string }
  | { type: 'removePart'; instanceId: string }
  | { type: 'setColor'; instanceId: string; color: string }
  | { type: 'setLocked'; instanceId: string; locked: boolean }
  | { type: 'loadAssembly'; assembly: z.infer<typeof SavedAssembly> }
  | { type: 'clear' }
  | { type: 'transaction'; label: string; commands: readonly EngineCommand[] };

export const EngineCommand: z.ZodType<EngineCommand> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('addPart'), instanceId: InstanceId.optional(), partId: PartId, pose: Pose, color: z.string().optional(), role: z.string().optional() }),
    z.object({ type: z.literal('movePart'), instanceId: InstanceId, pose: Pose }),
    z.object({ type: z.literal('rotatePart'), instanceId: InstanceId, axis: z.enum(['x', 'y', 'z']), quarterTurns: z.union([z.literal(-1), z.literal(1), z.literal(2)]) }),
    // CR-5: orient = quarter turns of the male cluster about the female axis, applied after canonical alignment (0 = canonical).
    z.object({ type: z.literal('connect'), male: PortRef, female: PortRef, axialOffset: z.number().nonnegative().optional(), orient: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).optional() }),
    z.object({ type: z.literal('placeAndConnect'), instanceId: InstanceId.optional(), partId: PartId, snap: SnapResult, color: z.string().optional(), role: z.string().optional() }),
    z.object({ type: z.literal('disconnect'), connectionId: z.string().min(1) }),
    z.object({ type: z.literal('detachPart'), instanceId: InstanceId }),
    z.object({ type: z.literal('removePart'), instanceId: InstanceId }),
    z.object({ type: z.literal('setColor'), instanceId: InstanceId, color: z.string().min(1) }),
    z.object({ type: z.literal('setLocked'), instanceId: InstanceId, locked: z.boolean() }),
    z.object({ type: z.literal('loadAssembly'), assembly: SavedAssembly }),
    z.object({ type: z.literal('clear') }),
    z.object({ type: z.literal('transaction'), label: z.string(), commands: z.array(EngineCommand) }),
  ]),
);

export type SnapResult = z.infer<typeof SnapResult>;
export type CommandError = z.infer<typeof CommandError>;
