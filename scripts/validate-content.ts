/**
 * pnpm validate:content — validates every JSON file under content/ (shape + cross-references).
 * Usage: tsx scripts/validate-content.ts [contentDir]   (default: ./content). Exit 1 on errors.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { buildContentIndex } from '../src/content-loader/load';
import { SCENARIO_IDS } from '../src/engine';

const root = resolve(process.argv[2] ?? 'content');
const base = resolve(root, '..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.json') ? [p] : [];
  });
}

const files: Record<string, unknown> = {};
let parseErrors = 0;
for (const file of walk(root)) {
  const rel = relative(base, file);
  try {
    files[rel] = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    parseErrors++;
    console.log(`error   ${rel}: invalid JSON — ${(e as Error).message}`);
  }
}

const { index, issues } = buildContentIndex({ files }, { knownScenarioIds: SCENARIO_IDS });
for (const i of issues) console.log(`${i.level.padEnd(7)} ${i.file}${i.path ? ` [${i.path}]` : ''}: ${i.message}`);
const errors = issues.filter((i) => i.level === 'error').length + parseErrors;
const warnings = issues.filter((i) => i.level === 'warning').length;
console.log(
  `\ncontent: ${Object.keys(files).length} files, ${index.labs.size} labs, ${index.lessons.size} lessons, ${index.catalogs.size} catalogs — ${errors} error(s), ${warnings} warning(s)`,
);
process.exit(errors > 0 ? 1 : 0);
