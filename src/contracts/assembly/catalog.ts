import { z } from 'zod';
import { KebabId, PartId, PortId, SemVer } from '../ids';
import { Vec3 } from './geometry';

/** Part catalog — docs/simulation-contract.md §3. File owned by A01 (content/catalogs/<id>.json). */
export const PortType = KebabId; // open set declared in catalog.portTypes

export const PartCategory = z.enum([
  'beam', 'plate', 'connector', 'axle', 'wheel', 'gear', 'pulley', 'crank', 'base', 'decor', 'specimen',
]);

export const ProceduralPrimitive = z.enum([
  'beam', 'plate', 'axle', 'pin', 'gear', 'wheel', 'pulley', 'crank', 'baseplate', 'bush',
]);

export const GeometryRef = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('procedural'), primitive: ProceduralPrimitive, params: z.record(z.string(), z.number()) }),
  z.object({ kind: z.literal('glb'), url: z.string().min(1), node: z.string().optional(), scale: z.number().positive().optional() }),
]);

export const ColliderShape = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('box'), center: Vec3, size: Vec3 }),
  z.object({ kind: z.literal('cylinder'), center: Vec3, axis: Vec3, radius: z.number().positive(), length: z.number().positive() }),
]);

export const PartMechanics = z.object({
  gear: z.object({ teeth: z.int().min(4), kind: z.literal('spur') }).optional(),
  wheel: z.object({ radius: z.number().positive() }).optional(),
  pulley: z.object({ radius: z.number().positive() }).optional(),
  crank: z.object({ armLength: z.number().positive() }).optional(),
  massHint: z.number().positive().optional(),
});

export const ConnectorPort = z.object({
  id: PortId,
  type: PortType,
  gender: z.enum(['male', 'female']),
  position: Vec3,
  axis: Vec3,
  up: Vec3.optional(),
  depth: z.number().nonnegative(),
  capacity: z.int().positive().optional(),
  spin: z.enum(['free', 'quarter', 'none']),
  /** CR-1: a two-sided female hole accepts insertion from either face (axis or −axis). Default false. */
  through: z.boolean().optional(),
});

export const PortCompatibility = z.object({
  male: PortType,
  female: PortType,
  joint: z.enum(['rigid', 'revolute']),
  axialSteps: z.number().positive().optional(),
});

export const PartDefinition = z.object({
  id: PartId,
  schemaVersion: z.literal(1),
  category: PartCategory,
  geometry: GeometryRef,
  size: Vec3,
  colliders: z.array(ColliderShape).optional(),
  defaultColor: z.string().min(1),
  colorOptions: z.array(z.string()).optional(),
  ports: z.array(ConnectorPort),
  portSymmetry: z.array(z.array(PortId)).optional(),
  mechanics: PartMechanics.optional(),
  tags: z.array(z.string()).optional(),
});

export const PartCatalog = z
  .object({
    schemaVersion: z.literal(1),
    catalogId: KebabId,
    catalogVersion: SemVer,
    portTypes: z.array(PortType).min(1),
    compatibility: z.array(PortCompatibility),
    parts: z.array(PartDefinition).min(1),
  })
  .superRefine((cat, ctx) => {
    const types = new Set(cat.portTypes);
    const seen = new Set<string>();
    cat.parts.forEach((p, i) => {
      if (seen.has(p.id)) ctx.addIssue({ code: 'custom', path: ['parts', i, 'id'], message: `duplicate part id ${p.id}` });
      seen.add(p.id);
      const ports = new Set<string>();
      p.ports.forEach((port, j) => {
        if (ports.has(port.id)) ctx.addIssue({ code: 'custom', path: ['parts', i, 'ports', j, 'id'], message: `duplicate port id ${port.id}` });
        ports.add(port.id);
        if (!types.has(port.type)) ctx.addIssue({ code: 'custom', path: ['parts', i, 'ports', j, 'type'], message: `unknown port type ${port.type}` });
      });
      p.portSymmetry?.flat().forEach((pid) => {
        if (!ports.has(pid)) ctx.addIssue({ code: 'custom', path: ['parts', i, 'portSymmetry'], message: `unknown port ${pid}` });
      });
    });
    cat.compatibility.forEach((c, i) => {
      if (!types.has(c.male) || !types.has(c.female)) {
        ctx.addIssue({ code: 'custom', path: ['compatibility', i], message: 'compatibility references unknown port type' });
      }
    });
  });

export type PortType = z.infer<typeof PortType>;
export type PartCategory = z.infer<typeof PartCategory>;
export type GeometryRef = z.infer<typeof GeometryRef>;
export type ColliderShape = z.infer<typeof ColliderShape>;
export type PartMechanics = z.infer<typeof PartMechanics>;
export type ConnectorPort = z.infer<typeof ConnectorPort>;
export type PortCompatibility = z.infer<typeof PortCompatibility>;
export type PartDefinition = z.infer<typeof PartDefinition>;
export type PartCatalog = z.infer<typeof PartCatalog>;
