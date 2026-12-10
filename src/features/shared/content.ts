import { loadBundledContent, type ContentIndex } from '@/content-loader';

/**
 * Draft/review content is visible in dev builds, or in any build made with
 * `VITE_INCLUDE_DRAFTS=true` (e.g. for e2e / teacher pilots before content is published).
 */
export const INCLUDE_DRAFTS: boolean = import.meta.env.DEV || import.meta.env.VITE_INCLUDE_DRAFTS === 'true';

/** Validated bundled content (cached by the loader). */
export function useContent(): ContentIndex {
  return loadBundledContent().index;
}
