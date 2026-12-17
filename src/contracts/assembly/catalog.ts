import { z } from 'zod';
import { KebabId, PartId, PortId, SemVer } from '../ids';
import { Vec3 } from './geometry';

/** Part catalog — docs/simulation-contract.md §3. File owned by A01 (content/catalogs/<id>.json). */
export const PortType = KebabId; // open set declared in catalog.portTypes

export const PartCategory = z.enum([
  'beam', 'plate', 'connector', 'axle', 'wheel', 'gear', 'pulley', 'crank', 'base', 'decor', 'specimen',
]);

export const ProceduralPrimitive = z.enum([
  'beam', 'plate', 'axle', 'pin', 'gear', 'wheel', 'pulley', 'crank', 'baseplate', 'bush', 'profile',
  'motor', // CR-10: display-only motor model (can + shaft + wheel); no wires, no circuit
  'switch', 'holder', // CR-11: display-only rocker switch (2 pins) and 2-bay battery holder (empty); no wires, no circuit
]);

type Pt = readonly [number, number];

function polygonArea(poly: readonly Pt[]): number {
  let a = 0;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  });
  return a / 2;
}

function pointInPolygon(x: number, y: number, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToSegment(x: number, y: number, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
  return Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy));
}

/** True when segments p1–p2 and q1–q2 properly cross (shared or touching endpoints do not count). */
function segmentsCross(p1: readonly [number, number], p2: readonly [number, number], q1: readonly [number, number], q2: readonly [number, number]): boolean {
  const o = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]) =>
    Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const d1 = o(q1, q2, p1), d2 = o(q1, q2, p2), d3 = o(p1, p2, q1), d4 = o(p1, p2, q2);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

export const GeometryRef = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('procedural'),
      primitive: ProceduralPrimitive,
      params: z.record(z.string(), z.number()),
      /** CR-8: closed polygon in part-local U (x, y); required for `profile`, forbidden otherwise. */
      outline: z.array(z.tuple([z.number(), z.number()])).min(3).optional(),
      /** CR-8: circular through-holes cut from a `profile`. */
      holes: z.array(z.object({ x: z.number(), y: z.number(), r: z.number().positive() })).optional(),
      /** CR-9: decorative line art (open or closed polylines) drawn on both faces of a `profile`; no collider, no ports. */
      marks: z
        .array(z.object({ points: z.array(z.tuple([z.number(), z.number()])).min(2), closed: z.boolean().optional() }))
        .optional(),
    })
    .superRefine((g, ctx) => {
      const isProfile = g.primitive === 'profile';
      if (isProfile && !g.outline) ctx.addIssue({ code: 'custom', path: ['outline'], message: 'profile requires outline' });
      if (!isProfile && g.outline) ctx.addIssue({ code: 'custom', path: ['outline'], message: 'outline is only valid on profile' });
      if (!isProfile && g.holes) ctx.addIssue({ code: 'custom', path: ['holes'], message: 'holes are only valid on profile' });
      if (!isProfile && g.marks) ctx.addIssue({ code: 'custom', path: ['marks'], message: 'marks are only valid on profile' });
      const outline = g.outline;
      if (!isProfile || !outline) return;
      const finite = outline.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
      if (!finite || Math.abs(polygonArea(outline)) < 1e-9) {
        ctx.addIssue({ code: 'custom', path: ['outline'], message: 'outline must be a finite polygon with non-zero area' });
        return;
      }
      g.holes?.forEach((h, i) => {
        const clear = pointInPolygon(h.x, h.y, outline)
          && outline.every((p, k) => distToSegment(h.x, h.y, p, outline[(k + 1) % outline.length]!) >= h.r);
        if (!clear) ctx.addIssue({ code: 'custom', path: ['holes', i], message: 'hole must lie fully inside the outline' });
      });
      g.marks?.forEach((m, i) => {
        const pts = m.closed ? [...m.points, m.points[0]!] : m.points;
        const segs = pts.slice(1).map((b, k) => [pts[k]!, b] as const);
        const inside =
          m.points.every(([x, y]) => pointInPolygon(x, y, outline))
          && segs.every(([a, b]) => outline.every((p, k) => !segmentsCross(a, b, p, outline[(k + 1) % outline.length]!)))
          && segs.every(([a, b]) => (g.holes ?? []).every((h) => distToSegment(h.x, h.y, a, b) >= h.r));
        if (!inside) ctx.addIssue({ code: 'custom', path: ['marks', i], message: 'mark must lie inside the outline and clear of holes' });
      });
    }),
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
