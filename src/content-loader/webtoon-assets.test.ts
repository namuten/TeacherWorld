import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCENARIO_IDS } from '@/engine';
import { buildContentIndex } from './index';

/** Every webtoon page referenced by bundled content must exist under public/ (no silently broken images). */
const repoRoot = join(import.meta.dirname, '..', '..');

function readContent() {
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? walk(p) : p.endsWith('.json') ? [p] : [];
    });
  const files: Record<string, unknown> = {};
  for (const f of walk(join(repoRoot, 'content'))) files[relative(repoRoot, f)] = JSON.parse(readFileSync(f, 'utf8'));
  return buildContentIndex({ files }, { knownScenarioIds: SCENARIO_IDS }).index;
}

describe('webtoon assets', () => {
  const index = readContent();
  const withWebtoon = [...index.lessons.values()].filter((l) => l.webtoon);

  it.each(['making/gear-spinner-01', 'making/seesaw-01', 'making/stable-tower-01', 'making/lever-lift-01', 'animal/fish-bird-01', 'plant/bean-life-01', 'insect/insect-body-01', 'making/toy-motorcycle-01'])('has a 5-page webtoon for %s', (id) => {
    expect(index.lessons.get(id)?.webtoon?.pages).toHaveLength(5);
  });

  it('every webtoon page file exists under public/', () => {
    const missing = withWebtoon.flatMap((l) =>
      l.webtoon!.pages.filter((p) => !existsSync(join(repoRoot, 'public', p.src))).map((p) => `${l.id}: ${p.src}`),
    );
    expect(missing).toEqual([]);
  });
});
