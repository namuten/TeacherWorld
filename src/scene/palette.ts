/** Part colour tokens (catalog `defaultColor` / `colorOptions`) → hex. Saturated for projectors. */
export const PART_COLORS: Readonly<Record<string, string>> = {
  red: '#d9453b',
  yellow: '#f2b630',
  blue: '#2f6fd6',
  green: '#3aa65b',
  gray: '#9aa3ad',
  black: '#2b2f36',
  white: '#f4f4f4',
  orange: '#ee7d2b',
  wood: '#d8b98a',
  'wood-dark': '#a8794a', // MDF wheels: darker than the plates so they read from the side
};

export function partColor(token: string): string {
  return PART_COLORS[token] ?? (token.startsWith('#') ? token : PART_COLORS['gray']!);
}

export const GHOST_COLORS = { snap: '#22c55e', free: '#94a3b8', blocked: '#ef4444', target: '#38bdf8' } as const;
