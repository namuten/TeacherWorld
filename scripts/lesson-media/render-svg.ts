// Render lesson diagram SVGs to WebP for the projector.
// Usage: pnpm exec tsx scripts/lesson-media/render-svg.ts <svg-dir> <out-dir>
// Each SVG is drawn at 1600 px wide with Playwright chromium, saved as PNG,
// then converted with `cwebp -q 80`. Fails if any WebP is over 300 KB.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const WIDTH = 1600;
const MAX_BYTES = 300 * 1024;
const QUALITY = '80';

/** Read the pixel width from a WebP file header (VP8, VP8L or VP8X). */
function webpWidth(file: string): number {
  const b = readFileSync(file);
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return b.readUInt16LE(26) & 0x3fff;
  if (chunk === 'VP8L') return 1 + (((b.readUInt8(22) & 0x3f) << 8) | b.readUInt8(21));
  if (chunk === 'VP8X') return 1 + b.readUIntLE(24, 3);
  throw new Error(`${file}: unknown WebP chunk "${chunk}"`);
}

async function main(): Promise<void> {
  const [svgDirArg, outDirArg] = process.argv.slice(2);
  if (!svgDirArg || !outDirArg) {
    console.error('Usage: pnpm exec tsx scripts/lesson-media/render-svg.ts <svg-dir> <out-dir>');
    process.exit(2);
  }
  const svgDir = resolve(svgDirArg);
  const outDir = resolve(outDirArg);
  mkdirSync(outDir, { recursive: true });

  const svgs = readdirSync(svgDir)
    .filter((f) => f.endsWith('.svg'))
    .sort();
  if (svgs.length === 0) throw new Error(`No .svg files in ${svgDir}`);

  const tmp = mkdtempSync(join(tmpdir(), 'lesson-media-'));
  const browser = await chromium.launch();
  const failures: string[] = [];
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: 900 }, deviceScaleFactor: 1 });
    for (const file of svgs) {
      const stem = basename(file, '.svg');
      const svgUrl = pathToFileURL(join(svgDir, file)).href;
      await page.goto(svgUrl);
      // Scale the root <svg> to exactly WIDTH px wide, keeping its viewBox aspect ratio.
      const height = await page.evaluate(async (w) => {
        const svg = document.documentElement as unknown as SVGSVGElement;
        const vb = svg.viewBox.baseVal;
        const h = Math.round((w * vb.height) / vb.width);
        svg.setAttribute('width', String(w));
        svg.setAttribute('height', String(h));
        await document.fonts.ready;
        return h;
      }, WIDTH);
      await page.setViewportSize({ width: WIDTH, height });
      const png = join(tmp, `${stem}.png`);
      await page.screenshot({ path: png, clip: { x: 0, y: 0, width: WIDTH, height } });

      const webp = join(outDir, `${stem}.webp`);
      execFileSync('cwebp', ['-quiet', '-q', QUALITY, '-metadata', 'none', png, '-o', webp]);
      const bytes = statSync(webp).size;
      const width = webpWidth(webp);
      const ok = bytes <= MAX_BYTES && width >= WIDTH;
      console.warn(`${ok ? 'ok  ' : 'FAIL'} ${stem}.webp  ${width}px  ${(bytes / 1024).toFixed(1)} KB`);
      if (!ok) failures.push(stem);
    }
  } finally {
    await browser.close();
    rmSync(tmp, { recursive: true, force: true });
  }
  if (failures.length) {
    console.error(`Over ${MAX_BYTES / 1024} KB or under ${WIDTH}px: ${failures.join(', ')}`);
    process.exit(1);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
