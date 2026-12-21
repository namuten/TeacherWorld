import { Bug, ChefHat, PawPrint, Sprout, Wrench, type LucideIcon } from 'lucide-react';
import type { StringKey } from '@/ui';

export interface LabCardInfo {
  id: string;
  titleKey: StringKey;
  descKey: StringKey;
  icon: LucideIcon;
  accentVar: string;
}

/** The planned labs; a lab is enabled only when its content exists (Making in MVP). */
export const LAB_CARDS: readonly LabCardInfo[] = [
  { id: 'making', titleKey: 'lab.making', descKey: 'lab.making.desc', icon: Wrench, accentVar: 'var(--color-lab-making)' },
  { id: 'plant', titleKey: 'lab.plant', descKey: 'lab.plant.desc', icon: Sprout, accentVar: 'var(--color-lab-plant)' },
  { id: 'animal', titleKey: 'lab.animal', descKey: 'lab.animal.desc', icon: PawPrint, accentVar: 'var(--color-lab-animal)' },
  { id: 'insect', titleKey: 'lab.insect', descKey: 'lab.insect.desc', icon: Bug, accentVar: 'var(--color-lab-insect)' },
  { id: 'cooking', titleKey: 'lab.cooking', descKey: 'lab.cooking.desc', icon: ChefHat, accentVar: 'var(--color-lab-cooking)' },
];
