import type { GradeBand } from '@/contracts';

export const GRADES = [1, 2, 3, 4, 5] as const;
export type Grade = (typeof GRADES)[number];

/** School grade → curriculum band (architecture §7). */
export function gradeToBand(grade: number): GradeBand {
  if (grade <= 2) return 'g1-2';
  if (grade <= 4) return 'g3-4';
  return 'g5-6';
}

export function isGrade(n: unknown): n is Grade {
  return typeof n === 'number' && (GRADES as readonly number[]).includes(n);
}
