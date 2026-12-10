import { Color, MeshStandardMaterial } from 'three';
import { GHOST_COLORS, partColor } from './palette';

export type Variant = 'normal' | 'highlight' | 'ghost-snap' | 'ghost-free' | 'ghost-blocked' | 'ghost-target';
const materials = new Map<string, MeshStandardMaterial>();
export const highlightMaterials = new Set<MeshStandardMaterial>();

export function partMaterial(color: string, variant: Variant): MeshStandardMaterial {
  const key = `${color}|${variant}`;
  let m = materials.get(key);
  if (!m) {
    const ghost = variant.startsWith('ghost');
    const tint = ghost ? GHOST_COLORS[variant.slice(6) as keyof typeof GHOST_COLORS] : partColor(color);
    m = new MeshStandardMaterial({
      color: new Color(tint),
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.05,
      transparent: ghost,
      opacity: ghost ? 0.45 : 1,
      depthWrite: !ghost,
    });
    if (variant === 'highlight') {
      m.emissive = new Color('#ffd84d');
      m.emissiveIntensity = 0.5;
      highlightMaterials.add(m);
    }
    materials.set(key, m);
  }
  return m;
}

