import type { ConnectorPort, PartCatalog, PartDefinition, PortCompatibility } from '@/contracts';

/** O(1) lookups over a PartCatalog. Built once per engine. */
export interface CatalogIndex {
  readonly catalog: PartCatalog;
  part(partId: string): PartDefinition | undefined;
  port(partId: string, portId: string): ConnectorPort | undefined;
  compat(maleType: string, femaleType: string): PortCompatibility | undefined;
}

export function indexCatalog(catalog: PartCatalog): CatalogIndex {
  const parts = new Map(catalog.parts.map((p) => [p.id, p]));
  const ports = new Map<string, ConnectorPort>();
  for (const p of catalog.parts) for (const port of p.ports) ports.set(`${p.id}\u0000${port.id}`, port);
  const compat = new Map(catalog.compatibility.map((c) => [`${c.male}\u0000${c.female}`, c]));
  return {
    catalog,
    part: (id) => parts.get(id),
    port: (partId, portId) => ports.get(`${partId}\u0000${portId}`),
    compat: (m, f) => compat.get(`${m}\u0000${f}`),
  };
}
