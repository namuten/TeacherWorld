/**
 * Stage 6 performance budget (docs/development-roadmap.md):
 * initial JS ≤ 600 KB gzip, not counting lazy chunks.
 *
 * "Initial" means what dist/index.html loads before any route renders: the entry script
 * plus its modulepreload links. Lazy chunks, including the 3D scene, are reported but don't count.
 * Usage: pnpm build && pnpm check:size [distDir]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 600;
const dist = process.argv[2] ?? 'dist';
const html = readFileSync(join(dist, 'index.html'), 'utf8');

const refs = new Set<string>();
for (const m of html.matchAll(/<script[^>]+src="\.?\/?([^"]+\.js)"/g)) refs.add(m[1]!);
for (const m of html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="\.?\/?([^"]+\.js)"/g)) refs.add(m[1]!);
if (refs.size === 0) {
  console.error('check-bundle-size: no entry script found in index.html');
  process.exit(1);
}

const gz = (file: string) => gzipSync(readFileSync(join(dist, file)), { level: 9 }).length / 1024;
const initial = [...refs].map((f) => ({ f, kb: gz(f) })).sort((a, b) => b.kb - a.kb);
const total = initial.reduce((s, x) => s + x.kb, 0);

const lazy = readdirSync(join(dist, 'assets'))
  .filter((f) => f.endsWith('.js') && !refs.has(`assets/${f}`))
  .map((f) => ({ f: `assets/${f}`, kb: gz(`assets/${f}`) }))
  .sort((a, b) => b.kb - a.kb);

console.log('Initial JS (gzip):');
for (const x of initial) console.log(`  ${x.kb.toFixed(1).padStart(7)} KB  ${x.f}`);
console.log(`  ${total.toFixed(1).padStart(7)} KB  total (budget ${BUDGET_KB} KB)`);
console.log('Largest lazy chunks (gzip, not counted):');
for (const x of lazy.slice(0, 5)) console.log(`  ${x.kb.toFixed(1).padStart(7)} KB  ${x.f}`);

if (total > BUDGET_KB) {
  console.error(`check-bundle-size: FAIL — initial JS ${total.toFixed(1)} KB > ${BUDGET_KB} KB`);
  process.exit(1);
}
console.log('check-bundle-size: OK');
