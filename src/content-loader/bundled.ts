import { SCENARIO_IDS } from '@/engine';
import { buildContentIndex } from './load';
import { publishedOnly } from './queries';
import type { LoadResult } from './types';

let cached: LoadResult | undefined;

/**
 * Content bundled by Vite (eager JSON glob). App-only: call it from UI code, not from Node scripts.
 * Content errors are logged once; invalid files are excluded from the index.
 */
export function loadBundledContent(): LoadResult {
  if (cached) return cached;
  const files = import.meta.glob<unknown>('/content/**/*.json', { eager: true, import: 'default' });
  const built = buildContentIndex({ files }, { knownScenarioIds: SCENARIO_IDS });
  // Production serves published content only; dev and VITE_INCLUDE_DRAFTS builds (e2e, preview pilots) serve all.
  const includeDrafts = import.meta.env.DEV || import.meta.env.VITE_INCLUDE_DRAFTS === 'true';
  cached = includeDrafts ? built : { ...built, index: publishedOnly(built.index) };
  const errors = cached.issues.filter((i) => i.level === 'error');
  if (errors.length) console.error(`[content] ${errors.length} error(s)`, errors);
  return cached;
}
