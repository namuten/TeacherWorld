import { z } from 'zod';
import { InstanceId, KebabId, PartId, PortId, SemVer } from '../ids';
import { Pose } from './geometry';

/** Assembly persistence — docs/simulation-contract.md §4. */
export const PortRef = z.object({ instance: InstanceId, port: PortId });

export const PartInstance = z.object({
  id: InstanceId,
  partId: PartId,
  pose: Pose,
  color: z.string().min(1),
  role: z.string().optional(),
  locked: z.boolean().optional(),
});

export const AssemblyConnection = z.object({
  id: z.string().min(1),
  male: PortRef,
  female: PortRef,
  axialOffset: z.number().nonnegative(),
  joint: z.enum(['rigid', 'revolute']),
});

export const SavedAssembly = z.object({
  format: z.literal('sciplay.assembly'),
  version: z.literal(1),
  catalogId: KebabId,
  catalogVersion: SemVer,
  instances: z.array(PartInstance),
  connections: z.array(AssemblyConnection),
});

export type PortRef = z.infer<typeof PortRef>;
export type PartInstance = z.infer<typeof PartInstance>;
export type AssemblyConnection = z.infer<typeof AssemblyConnection>;
export type SavedAssembly = z.infer<typeof SavedAssembly>;
