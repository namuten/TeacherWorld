import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const SCREENSHOT_DIR = join(process.cwd(), 'docs/qa/stage6-screenshots');
const DIST_DIR = resolve(process.cwd(), 'dist');
const CONTENT_LABS_DIR = resolve(process.cwd(), 'content/labs');

const PLANNED_LAB_TITLES: Readonly<Record<string, string>> = {
  making: '만들기 실험실',
  plant: '식물 실험실',
  animal: '동물 실험실',
  insect: '곤충 실험실',
};

type RawGText = string | { ko: string } | Partial<Record<'all' | 'g1-2' | 'g3-4' | 'g5-6', string | { ko: string }>>;

interface RawLabJson {
  id: string;
  status: string;
  title: { ko: string };
}

interface RawStepJson {
  id: string;
  kind: string;
  title: RawGText;
  bands?: string[];
  nextLessonId?: string;
  subject?: { type: string; model?: { kind: string; src: string } };
}

interface RawLessonJson {
  id: string;
  labId: string;
  status: string;
  gradeBands: string[];
  title: RawGText;
  steps: RawStepJson[];
}

interface LabMeta {
  id: string;
  status: string;
  titleKo: string;
}

interface LessonMeta {
  id: string;
  labId: string;
  slug: string;
  status: string;
  isPublished: boolean;
  gradeBands: readonly string[];
  defaultBand: string;
  titleKo: string;
  stepCount: number;
  firstStepId: string;
  firstStepTitleKo: string;
  secondStepId?: string;
  wrapUpStepId?: string;
  nextLessonId?: string;
  specimenObserveStepIds: readonly string[];
}

interface ContentManifest {
  labs: readonly LabMeta[];
  publishedLabs: readonly LabMeta[];
  comingSoonLabs: readonly { id: string; titleKo: string }[];
  publishedLessons: readonly LessonMeta[];
  draftLessons: readonly LessonMeta[];
  byId: ReadonlyMap<string, LessonMeta>;
}

function resolveRawKo(text: RawGText, band: string): string {
  if (typeof text === 'string') return text;
  if ('ko' in text) return text.ko;
  const bandVal = text[band as 'g1-2' | 'g3-4' | 'g5-6'] ?? text.all;
  if (!bandVal) return '';
  return typeof bandVal === 'string' ? bandVal : bandVal.ko;
}

/** Derives published and draft labs/lessons directly from `content/labs/**` JSON (mirrors `publishedOnly`). */
function loadContentManifest(): ContentManifest {
  const labs: LabMeta[] = [];
  const rawLessons: RawLessonJson[] = [];

  for (const entry of readdirSync(CONTENT_LABS_DIR).sort()) {
    const dir = join(CONTENT_LABS_DIR, entry);
    if (!statSync(dir).isDirectory()) continue;
    const labFile = join(dir, 'lab.json');
    if (existsSync(labFile)) {
      const lab = JSON.parse(readFileSync(labFile, 'utf8')) as RawLabJson;
      labs.push({ id: lab.id, status: lab.status, titleKo: lab.title.ko });
    }
    for (const file of readdirSync(dir).sort()) {
      if (file === 'lab.json' || !file.endsWith('.json')) continue;
      rawLessons.push(JSON.parse(readFileSync(join(dir, file), 'utf8')) as RawLessonJson);
    }
  }

  const publishedLabs = labs.filter((l) => l.status === 'published');
  const publishedLabIds = new Set(publishedLabs.map((l) => l.id));
  const comingSoonLabs = Object.entries(PLANNED_LAB_TITLES)
    .filter(([id]) => !publishedLabIds.has(id))
    .map(([id, titleKo]) => ({ id, titleKo }));

  const allLessons: LessonMeta[] = rawLessons.map((lesson) => {
    const defaultBand = lesson.gradeBands[0]!;
    const bandSteps = lesson.steps.filter((s) => !s.bands || s.bands.includes(defaultBand));
    const first = bandSteps[0]!;
    const second = bandSteps[1];
    const wrapUp = bandSteps.find((s) => s.kind === 'wrapUp');
    const specimenObserveStepIds = bandSteps
      .filter((s) => s.kind === 'observe' && s.subject?.type === 'model')
      .map((s) => s.id);
    return {
      id: lesson.id,
      labId: lesson.labId,
      slug: lesson.id.slice(lesson.labId.length + 1),
      status: lesson.status,
      isPublished: lesson.status === 'published' && publishedLabIds.has(lesson.labId),
      gradeBands: lesson.gradeBands,
      defaultBand,
      titleKo: resolveRawKo(lesson.title, defaultBand),
      stepCount: bandSteps.length,
      firstStepId: first.id,
      firstStepTitleKo: resolveRawKo(first.title, defaultBand),
      secondStepId: second?.id,
      wrapUpStepId: wrapUp?.id,
      nextLessonId: wrapUp?.nextLessonId,
      specimenObserveStepIds,
    };
  });

  const byId = new Map(allLessons.map((l) => [l.id, l]));
  return {
    labs,
    publishedLabs,
    comingSoonLabs,
    publishedLessons: allLessons.filter((l) => l.isPublished),
    draftLessons: allLessons.filter((l) => !l.isPublished),
    byId,
  };
}

function makeSeededPrefsJson(lesson: LessonMeta, stepId: string, stepNumber: number): string {
  return JSON.stringify({
    state: {
      fontScale: 100,
      highContrast: false,
      motion: 'system',
      quality: 'auto',
      sound: false,
      unlockMethod: 'longPress',
      unlockPin: null,
      lastGrade: null,
      panelCollapsed: false,
      positions: {
        [lesson.id]: {
          labId: lesson.labId,
          lessonSlug: lesson.slug,
          stepId,
          stepNumber,
          band: lesson.defaultBand,
          at: 1765200000000,
        },
      },
      taught: [lesson.id],
    },
    version: 1,
  });
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.map': 'application/json',
};

/** Lightweight static file server for production `dist/` smoke tests (ephemeral port, safe for parallel workers). */
async function startDistServer(): Promise<{ server: Server; url: string }> {
  if (!existsSync(join(DIST_DIR, 'index.html'))) {
    throw new Error('dist/index.html not found — run `pnpm build` before running production smoke e2e tests.');
  }
  const server = createServer((req, res) => {
    const rawPath = (req.url ?? '/').split('?')[0]!;
    const rel = rawPath === '/' ? 'index.html' : rawPath.replace(/^\/+/, '');
    const filePath = resolve(DIST_DIR, normalize(rel));
    if (!filePath.startsWith(DIST_DIR) || !existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const mime = MIME[extname(filePath)] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    res.end(readFileSync(filePath));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${port}/` };
}

/**
 * Samples a canvas screenshot and returns the percentage of non-background pixels
 * (chromatic or dark pixels: parts, specimen, grid lines). Uses the same pixel-sampling
 * method as the Stage 6 context-loss reference script (`ctxloss.mjs`).
 */
async function sampleNonBgPercent(page: Page, canvas: Locator): Promise<number> {
  const buf = await canvas.screenshot();
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let nonBg = 0;
    const total = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i]!;
      const g = d[i + 1]!;
      const b = d[i + 2]!;
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      if (mx - mn > 35 || mx < 120) nonBg++;
    }
    return +((nonBg / total) * 100).toFixed(2);
  }, buf.toString('base64'));
}

test.describe('Stage 6 — A01-12 WebGL Context Loss & Restore (all 3 browsers)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('assemble step: loseContext shows overlay, restoreContext re-renders non-blank canvas with 0 page errors', async ({ page, browserName }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    const canvas = page.getByTestId('workspace').locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('parts-tray').getByRole('button').first()).toBeEnabled({ timeout: 15_000 });

    // Confirm initial frame is non-blank before losing context
    await expect
      .poll(async () => sampleNonBgPercent(page, canvas), { timeout: 15_000, intervals: [300, 500, 800] })
      .toBeGreaterThan(0.5);
    const beforePct = await sampleNonBgPercent(page, canvas);

    // Lose WebGL context via WEBGL_lose_context
    const ctxInfo = await page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('[data-testid="workspace"] canvas');
      const gl = c?.getContext('webgl2') ?? c?.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_lose_context') ?? null;
      (window as unknown as { __qaLoseExt?: WEBGL_lose_context | null }).__qaLoseExt = ext;
      if (!ext) return 'no-ext';
      ext.loseContext();
      return gl instanceof WebGL2RenderingContext ? 'webgl2' : 'webgl1';
    });
    expect(ctxInfo).toBe('webgl2');

    // Workspace context-loss overlay must appear
    const overlay = page.getByText('3D 화면이 잠시 멈췄어요. 다시 그리는 중이에요…');
    await expect(overlay).toBeVisible({ timeout: 5_000 });

    if (browserName === 'chromium') {
      mkdirSync(SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'context-lost-assemble.png') });
    }

    // Restore context (must stay well within the 5 s give-up timeout)
    await page.evaluate(() => {
      (window as unknown as { __qaLoseExt?: WEBGL_lose_context | null }).__qaLoseExt?.restoreContext();
    });

    // Overlay disappears and canvas becomes non-blank again via invalidate() (no resize nudge)
    await expect(overlay).toBeHidden({ timeout: 10_000 });
    await expect
      .poll(async () => sampleNonBgPercent(page, canvas), { timeout: 15_000, intervals: [300, 500, 800] })
      .toBeGreaterThan(0.5);
    const afterPct = await sampleNonBgPercent(page, canvas);

    test.info().annotations.push({
      type: 'context-loss-assemble',
      description: `${browserName}: ${ctxInfo}, before=${beforePct}%, after=${afterPct}%`,
    });
    expect(errors).toEqual([]);
  });

  test('insect observe step: loseContext shows specimen-context-lost overlay, restoreContext re-renders non-blank canvas with 0 page errors', async ({ page, browserName }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/insect/lessons/insect-body-01/observe-ant?band=g3-4');
    const canvas = page.getByTestId('specimen-workspace').locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('hotspot-marker').first()).toBeVisible({ timeout: 15_000 });

    await expect
      .poll(async () => sampleNonBgPercent(page, canvas), { timeout: 15_000, intervals: [300, 500, 800] })
      .toBeGreaterThan(0.5);
    const beforePct = await sampleNonBgPercent(page, canvas);

    const ctxInfo = await page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('[data-testid="specimen-workspace"] canvas');
      const gl = c?.getContext('webgl2') ?? c?.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_lose_context') ?? null;
      (window as unknown as { __qaLoseExt?: WEBGL_lose_context | null }).__qaLoseExt = ext;
      if (!ext) return 'no-ext';
      ext.loseContext();
      return gl instanceof WebGL2RenderingContext ? 'webgl2' : 'webgl1';
    });
    expect(ctxInfo).toBe('webgl2');

    // Specimen context-loss overlay must appear
    const overlay = page.getByTestId('specimen-context-lost');
    await expect(overlay).toBeVisible({ timeout: 5_000 });
    await expect(overlay).toContainText('3D 화면이 잠시 멈췄어요. 다시 그리는 중이에요…');

    if (browserName === 'chromium') {
      mkdirSync(SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'context-lost-specimen.png') });
    }

    // Restore context
    await page.evaluate(() => {
      (window as unknown as { __qaLoseExt?: WEBGL_lose_context | null }).__qaLoseExt?.restoreContext();
    });

    await expect(overlay).toBeHidden({ timeout: 10_000 });
    await expect
      .poll(async () => sampleNonBgPercent(page, canvas), { timeout: 15_000, intervals: [300, 500, 800] })
      .toBeGreaterThan(0.5);
    const afterPct = await sampleNonBgPercent(page, canvas);

    test.info().annotations.push({
      type: 'context-loss-specimen',
      description: `${browserName}: ${ctxInfo}, before=${beforePct}%, after=${afterPct}%`,
    });
    expect(errors).toEqual([]);
  });
});

test.describe('Stage 6 — A01-12 Touch tap-select, drag, and pinch zoom on part (WebKit, hasTouch)', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test('WebKit touch: pinch starting with finger 1 on a part zooms without moving part; tap-select and 1-finger drag still work', async ({ page, browserName }) => {
    test.skip(browserName !== 'webkit', 'Scoped to WebKit touch (iPad Safari proxy)');
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    const canvas = page.getByTestId('workspace').locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('parts-tray').getByRole('button').first()).toBeEnabled({ timeout: 15_000 });

    const toolbar = page.getByTestId('part-toolbar');
    const undoBtn = page.getByTestId('teacher-controls').getByRole('button', { name: '되돌리기' });
    await expect(undoBtn).toBeDisabled();

    // Wait for initial front-camera framing to settle (beam-9 centered at world [4, 0.5, 0], lift = 0.5)
    await page.waitForTimeout(800);
    const box = (await canvas.boundingBox())!;
    const aspect = box.width / box.height;
    const dist = (Math.sqrt(83) / 2 / Math.sin((20 * Math.PI) / 180)) * 1.05;
    const el = (15 * Math.PI) / 180;
    const tanHalfFov = Math.tan((20 * Math.PI) / 180);
    const projectFront = (px: number, py: number, pz: number) => {
      const dx = px - 4;
      const dy = py - 0.5;
      const dz = pz;
      const zDepth = dist - dy * Math.sin(el) - dz * Math.cos(el);
      const yCam = dy * Math.cos(el) - dz * Math.sin(el);
      const halfH = zDepth * tanHalfFov;
      const ndcX = dx / (halfH * aspect);
      const ndcY = yCam / halfH;
      return {
        x: box.x + box.width * (0.5 + ndcX / 2),
        y: box.y + box.height * (0.5 - ndcY / 2),
      };
    };

    const bottomCenter = projectFront(4, 0.5, 0);

    // Measure assembly pixel coverage before pinch zoom
    const beforePct = await sampleNonBgPercent(page, canvas);
    expect(beforePct).toBeGreaterThan(0.3);

    // 1. Two-finger pinch-out starting with finger 1 DIRECTLY ON the pre-placed bottom beam mesh
    //    (even after moving finger 1 past DRAG_THRESHOLD_PX so drag preview activates first).
    await page.evaluate(
      async ({ partX, partY }) => {
        const target = document.querySelector<HTMLCanvasElement>('[data-testid="workspace"] canvas')!;
        const makeEvt = (type: string, pointerId: number, x: number, y: number, isPrimary: boolean) =>
          new PointerEvent(type, {
            pointerId,
            pointerType: 'touch',
            isPrimary,
            clientX: x,
            clientY: y,
            bubbles: true,
            cancelable: true,
          });

        // Finger 1 lands on the part mesh and nudges > 6px (enters drag preview)
        target.dispatchEvent(makeEvt('pointerdown', 101, partX, partY, true));
        target.dispatchEvent(makeEvt('pointermove', 101, partX + 12, partY, true));
        await new Promise((r) => requestAnimationFrame(r));

        // Finger 2 lands nearby -> must cancel part drag and turn gesture into CameraControls pinch
        target.dispatchEvent(makeEvt('pointerdown', 102, partX - 40, partY - 30, false));
        await new Promise((r) => requestAnimationFrame(r));

        // Spread fingers apart across multiple frames -> zoom IN
        const steps = 12;
        for (let i = 1; i <= steps; i++) {
          target.dispatchEvent(makeEvt('pointermove', 101, partX + 12 + i * 18, partY + i * 6, true));
          target.dispatchEvent(makeEvt('pointermove', 102, partX - 40 - i * 18, partY - 30 - i * 6, false));
          await new Promise((r) => requestAnimationFrame(r));
        }

        target.dispatchEvent(makeEvt('pointerup', 102, partX - 256, partY - 102, false));
        target.dispatchEvent(makeEvt('pointerup', 101, partX + 228, partY + 72, true));
      },
      { partX: bottomCenter.x, partY: bottomCenter.y },
    );

    // Allow CameraControls damping to settle
    await page.waitForTimeout(600);
    const afterPinchPct = await sampleNonBgPercent(page, canvas);

    test.info().annotations.push({
      type: 'webkit-pinch-on-part',
      description: `non-bg pixels before=${beforePct}%, after pinch-out from part=${afterPinchPct}%`,
    });
    expect(afterPinchPct, 'Pinch-out starting on part mesh should zoom camera in').toBeGreaterThan(beforePct * 1.25);
    // No part moved, nothing dispatched to engine, and selection was not toggled
    await expect(undoBtn, 'Engine history must stay clean after pinch-on-part').toBeDisabled();
    await expect(toolbar, 'Pinch-on-part must not toggle part selection').toHaveCount(0);
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'webkit-pinch-on-part.png') });

    // Reset camera back to front preset; beam must still be at its exact original location
    await page.keyboard.press('KeyC');
    await page.waitForTimeout(700);

    // 2. Single-finger tap-select on the original bottomCenter -> part-toolbar opens (proves beam didn't move & tap-select works)
    await page.touchscreen.tap(bottomCenter.x, bottomCenter.y);
    await expect(toolbar).toBeVisible({ timeout: 10_000 });

    // Deselect by tapping empty upper canvas area
    await page.touchscreen.tap(box.x + box.width * 0.15, box.y + box.height * 0.15);
    await expect(toolbar).toHaveCount(0, { timeout: 5_000 });
    await page.waitForTimeout(200);

    // 3. One-finger touch drag on the bottom beam -> moves part and dispatches movePart (enables Undo)
    await page.evaluate(
      async ({ partX, partY }) => {
        const target = document.querySelector<HTMLCanvasElement>('[data-testid="workspace"] canvas')!;
        const makeEvt = (type: string, pointerId: number, x: number, y: number) =>
          new PointerEvent(type, {
            pointerId,
            pointerType: 'touch',
            isPrimary: true,
            clientX: x,
            clientY: y,
            bubbles: true,
            cancelable: true,
          });

        target.dispatchEvent(makeEvt('pointerdown', 201, partX, partY));
        for (let i = 1; i <= 8; i++) {
          target.dispatchEvent(makeEvt('pointermove', 201, partX + i * 16, partY));
          await new Promise((r) => requestAnimationFrame(r));
        }
        target.dispatchEvent(makeEvt('pointerup', 201, partX + 128, partY));
      },
      { partX: bottomCenter.x, partY: bottomCenter.y },
    );

    expect(errors, 'No uncaught pageerror during touch gestures / drag commit').toEqual([]);
    await expect(undoBtn, 'One-finger touch drag on part must commit movePart and enable Undo').toBeEnabled({ timeout: 5_000 });
    await expect(toolbar, 'One-finger drag should commit move rather than toggle selection').toHaveCount(0);
  });

  test('WebKit touch: pointercancel mid-drag aborts without committing movePart and a later tap still selects', async ({ page, browserName }) => {
    test.skip(browserName !== 'webkit', 'Scoped to WebKit touch (iPad Safari proxy)');
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    const canvas = page.getByTestId('workspace').locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('parts-tray').getByRole('button').first()).toBeEnabled({ timeout: 15_000 });

    const toolbar = page.getByTestId('part-toolbar');
    const undoBtn = page.getByTestId('teacher-controls').getByRole('button', { name: '되돌리기' });
    await expect(undoBtn).toBeDisabled();
    await expect(toolbar).toHaveCount(0);

    await page.waitForTimeout(800);
    const box = (await canvas.boundingBox())!;
    const aspect = box.width / box.height;
    const dist = (Math.sqrt(83) / 2 / Math.sin((20 * Math.PI) / 180)) * 1.05;
    const el = (15 * Math.PI) / 180;
    const tanHalfFov = Math.tan((20 * Math.PI) / 180);
    const projectFront = (px: number, py: number, pz: number) => {
      const dx = px - 4;
      const dy = py - 0.5;
      const dz = pz;
      const zDepth = dist - dy * Math.sin(el) - dz * Math.cos(el);
      const yCam = dy * Math.cos(el) - dz * Math.sin(el);
      const halfH = zDepth * tanHalfFov;
      const ndcX = dx / (halfH * aspect);
      const ndcY = yCam / halfH;
      return {
        x: box.x + box.width * (0.5 + ndcX / 2),
        y: box.y + box.height * (0.5 - ndcY / 2),
      };
    };
    const bottomCenter = projectFront(4, 0.5, 0);

    // Start 1-finger touch drag past DRAG_THRESHOLD_PX, ignore an unrelated pointercancel, then cancel active pointer
    await page.evaluate(
      async ({ partX, partY }) => {
        const target = document.querySelector<HTMLCanvasElement>('[data-testid="workspace"] canvas')!;
        const makeEvt = (type: string, pointerId: number, x: number, y: number, isPrimary = true) =>
          new PointerEvent(type, {
            pointerId,
            pointerType: 'touch',
            isPrimary,
            clientX: x,
            clientY: y,
            bubbles: true,
            cancelable: true,
          });

        target.dispatchEvent(makeEvt('pointerdown', 301, partX, partY));
        for (let i = 1; i <= 6; i++) {
          target.dispatchEvent(makeEvt('pointermove', 301, partX + i * 16, partY));
          await new Promise((r) => requestAnimationFrame(r));
        }
        // Unrelated pointercancel must be ignored while active drag continues
        target.dispatchEvent(makeEvt('pointercancel', 999, partX - 30, partY - 30, false));
        await new Promise((r) => requestAnimationFrame(r));
        // OS cancels the active drag pointer (palm rejection / edge swipe)
        target.dispatchEvent(makeEvt('pointercancel', 301, partX + 96, partY));
        await new Promise((r) => requestAnimationFrame(r));
        // A stray pointerup for the cancelled pointer must not commit anything
        target.dispatchEvent(makeEvt('pointerup', 301, partX + 96, partY));
      },
      { partX: bottomCenter.x, partY: bottomCenter.y },
    );

    await page.waitForTimeout(200);
    expect(errors, 'No uncaught pageerror on mid-drag pointercancel').toEqual([]);
    await expect(undoBtn, 'Cancelled drag must not commit movePart').toBeDisabled();
    await expect(toolbar, 'Cancelled drag must not toggle selection').toHaveCount(0);

    // Later single-finger tap at the original part location selects cleanly (proves part did not move and drag state reset)
    await page.touchscreen.tap(bottomCenter.x, bottomCenter.y);
    await expect(toolbar, 'Tap after pointercancel must select the unmoved part').toBeVisible({ timeout: 10_000 });
    expect(errors).toEqual([]);
  });

  test('mouse drag on a placed part commits movePart and enables Undo with 0 page errors', async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    const canvas = page.getByTestId('workspace').locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('parts-tray').getByRole('button').first()).toBeEnabled({ timeout: 15_000 });

    const undoBtn = page.getByTestId('teacher-controls').getByRole('button', { name: '되돌리기' });
    await expect(undoBtn).toBeDisabled();
    await page.waitForTimeout(800);

    const box = (await canvas.boundingBox())!;
    const cx = box.x + box.width * 0.5;
    const cy = box.y + box.height * 0.5;

    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 110, cy, { steps: 10 });
    await page.mouse.up();

    expect(errors, 'No uncaught pageerror on mouse part drag').toEqual([]);
    await expect(undoBtn, 'Mouse drag on placed part must commit movePart and enable Undo').toBeEnabled({ timeout: 5_000 });
  });

  test('dragging a placed part onto a colliding spot shows collision feedback and does not move the part', async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    const canvas = page.getByTestId('workspace').locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    const beamBtn = page.getByTestId('parts-tray').getByRole('button', { name: /짧은 막대/ });
    await expect(beamBtn).toBeEnabled({ timeout: 15_000 });

    const undoBtn = page.getByTestId('teacher-controls').getByRole('button', { name: '되돌리기' });
    await expect(undoBtn).toBeDisabled();
    await page.waitForTimeout(800);

    // Switch to Top ("위") preset so both beams' horizontal planes project onto the same screen (x, y)
    await page.getByTestId('camera-menu-button').click();
    await page.getByTestId('camera-menu').getByRole('button', { name: '위', exact: true }).click();
    await page.waitForTimeout(700);

    const box = (await canvas.boundingBox())!;
    const cx = box.x + box.width * 0.5;
    const cy = box.y + box.height * 0.5;

    // Place a beam-7 cleanly below the pre-placed bottom beam-9 (no compatible ports between beams)
    await beamBtn.focus();
    await page.keyboard.press('Enter');
    const placeX = cx - 80;
    const placeY = cy + 110;
    await page.mouse.move(placeX, placeY);
    await page.mouse.down();
    await page.mouse.up();

    // Placement succeeded -> 1 undo entry (addPart), part is selected
    await expect(undoBtn).toBeEnabled({ timeout: 5_000 });
    await expect(page.getByTestId('part-toolbar')).toBeVisible({ timeout: 5_000 });
    await page.waitForTimeout(250);

    // Grab the newly placed beam-7 (extends right from placeX, so (cx, placeY) hits its body)
    // and drag directly onto the pre-placed bottom beam-9 at (cx, cy) -> blocked collision
    await page.mouse.move(cx, placeY);
    await page.mouse.down();
    await page.mouse.move(cx, cy, { steps: 10 });
    await page.mouse.up();

    // Collision feedback toast appears, 0 page errors
    await expect(page.getByText('다른 부품과 부딪혀요.')).toBeVisible({ timeout: 5_000 });
    expect(errors, 'No uncaught pageerror on blocked part drag').toEqual([]);

    // Confirm the part did not move: a single Undo reverts addPart and disables Undo
    // (if movePart had been dispatched, a second undo entry would remain and Undo would stay enabled).
    await undoBtn.click();
    await expect(undoBtn, 'Blocked drag must not push a movePart command onto undo history').toBeDisabled({ timeout: 5_000 });
  });
});

test.describe('Stage 6 — Production build smoke (dist/ excludes drafts) & dist-e2e parity', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  const content = loadContentManifest();
  let distServer: Server;
  let distUrl: string;

  test.beforeAll(async () => {
    const started = await startDistServer();
    distServer = started.server;
    distUrl = started.url;
  });

  test.afterAll(async () => {
    await new Promise<void>((r) => distServer.close(() => r()));
  });

  test('dist/: home labs, lab pages list only published lessons, and seeded draft vs published resume', async ({ page, browserName }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    expect(content.publishedLabs.length, 'At least one published lab in content/').toBeGreaterThan(0);
    expect(content.publishedLessons.length, 'At least one published lesson in content/').toBeGreaterThan(0);

    // 1. Home page with clean storage: published labs are enabled links; others show "곧 만나요"
    await page.goto(`${distUrl}#/`);
    await expect(page.getByRole('heading', { name: 'SciencePlay Lab' })).toBeVisible({ timeout: 10_000 });
    for (const lab of content.publishedLabs) {
      await expect(page.getByRole('link', { name: lab.titleKo }), `Published lab "${lab.id}" must be available on home`).toBeVisible();
    }
    await expect(page.getByText('곧 만나요')).toHaveCount(content.comingSoonLabs.length);
    for (const lab of content.comingSoonLabs) {
      await expect(page.locator(`[aria-disabled="true"][aria-label="${lab.titleKo} — 곧 만나요"]`)).toBeVisible();
    }

    // 2. Seeded draft resume entry MUST be hidden on home
    if (content.draftLessons.length > 0) {
      const sampleDraft = content.draftLessons[0]!;
      const draftPrefs = makeSeededPrefsJson(sampleDraft, sampleDraft.secondStepId ?? sampleDraft.firstStepId, 2);
      await page.evaluate((raw) => window.localStorage.setItem('tw:prefs:v1', raw), draftPrefs);
      await page.reload();
      await expect(page.getByRole('heading', { name: 'SciencePlay Lab' })).toBeVisible({ timeout: 10_000 });
      await expect(page.getByText('이어서 하기')).toHaveCount(0);
      await expect(page.getByText(sampleDraft.titleKo)).toHaveCount(0);
      if (browserName === 'chromium') {
        mkdirSync(SCREENSHOT_DIR, { recursive: true });
        await page.screenshot({ path: join(SCREENSHOT_DIR, 'prod-home-seeded-resume-hidden.png') });
      }
    }

    // 3. Seeded published resume entry MUST be shown on home
    const samplePub = content.publishedLessons[0]!;
    const pubPrefs = makeSeededPrefsJson(samplePub, samplePub.secondStepId ?? samplePub.firstStepId, 2);
    await page.evaluate((raw) => window.localStorage.setItem('tw:prefs:v1', raw), pubPrefs);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'SciencePlay Lab' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('이어서 하기')).toBeVisible();
    await expect(page.getByText(`${samplePub.titleKo} · 2단계`)).toBeVisible();
    if (browserName === 'chromium') {
      mkdirSync(SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'prod-home-published-resume.png') });
    }

    // Clear prefs so lastGrade/taught do not carry over to lab pages
    await page.evaluate(() => window.localStorage.removeItem('tw:prefs:v1'));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'SciencePlay Lab' })).toBeVisible({ timeout: 10_000 });

    // 4. Each published lab page lists ONLY its published lessons, with no draft titles or draft badges
    let listedTotal = 0;
    for (const lab of content.publishedLabs) {
      const expected = content.publishedLessons.filter((l) => l.labId === lab.id);
      await page.goto(`${distUrl}#/labs/${lab.id}`);
      await expect(page.getByRole('heading', { level: 1, name: lab.titleKo })).toBeVisible({ timeout: 10_000 });
      const cards = page.locator('main a[href*="/lessons/"]');
      await expect(cards, `Lab "${lab.id}" must list exactly ${expected.length} published lesson(s)`).toHaveCount(expected.length);
      for (const lesson of expected) {
        await expect(page.getByRole('heading', { level: 2, name: lesson.titleKo })).toBeVisible();
      }
      await expect(page.getByText('초안', { exact: true })).toHaveCount(0);
      await expect(page.getByText('검토 중', { exact: true })).toHaveCount(0);
      for (const draft of content.draftLessons) {
        await expect(page.getByText(draft.titleKo), `Draft "${draft.id}" title must not appear on lab "${lab.id}"`).toHaveCount(0);
      }
      listedTotal += await cards.count();
    }
    expect(listedTotal, 'Total published lessons listed across published labs').toBe(content.publishedLessons.length);

    // 5. Unpublished/coming-soon lab routes show coming-soon state
    for (const lab of content.comingSoonLabs) {
      await page.goto(`${distUrl}#/labs/${lab.id}`);
      await expect(page.getByText('실험실을 찾을 수 없어요.')).toBeVisible({ timeout: 10_000 });
    }

    // 6. Dev route & unknown route -> 404 page
    await page.goto(`${distUrl}#/dev/workspace`);
    await expect(page.getByText('페이지를 찾을 수 없어요.')).toBeVisible({ timeout: 10_000 });
    await page.goto(`${distUrl}#/definitely-not-a-route`);
    await expect(page.getByText('페이지를 찾을 수 없어요.')).toBeVisible({ timeout: 10_000 });

    expect(consoleErrors, 'Production dist/ must produce 0 console errors').toEqual([]);
    expect(pageErrors, 'Production dist/ must produce 0 page errors').toEqual([]);
  });

  test('dist/: every published lesson opens from overview into first step and insect observe step renders specimen', async ({ page, browserName }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    let specimenChecked = 0;
    for (const lesson of content.publishedLessons) {
      // Open overview and start lesson into first step
      await page.goto(`${distUrl}#/labs/${lesson.labId}/lessons/${lesson.slug}`);
      await expect(page.getByRole('heading', { level: 1, name: lesson.titleKo })).toBeVisible({ timeout: 10_000 });
      const startLink = page.getByRole('link', { name: '수업 시작' });
      await expect(startLink).toBeVisible();
      await startLink.click();

      await expect(page.getByTestId('player')).toBeVisible({ timeout: 10_000 });
      await expect(page).toHaveURL(new RegExp(`/labs/${lesson.labId}/lessons/${lesson.slug}/${lesson.firstStepId}\\b`));
      await expect(page.getByText(new RegExp(`^1단계 / ${lesson.stepCount}$`))).toBeVisible();
      await expect(page.locator('#step-title')).toHaveText(lesson.firstStepTitleKo);

      // If this published lesson has 3D specimen observe steps, verify every specimen actually renders
      for (const observeStepId of lesson.specimenObserveStepIds) {
        await page.goto(`${distUrl}#/labs/${lesson.labId}/lessons/${lesson.slug}/${observeStepId}?band=${lesson.defaultBand}`);
        const canvas = page.getByTestId('specimen-workspace').locator('canvas').first();
        await expect(canvas).toBeVisible({ timeout: 20_000 });
        await expect(page.getByTestId('hotspot-marker').first()).toBeVisible({ timeout: 15_000 });
        await expect
          .poll(async () => sampleNonBgPercent(page, canvas), { timeout: 15_000, intervals: [300, 500, 800] })
          .toBeGreaterThan(0.5);
        if (browserName === 'chromium' && specimenChecked === 0) {
          mkdirSync(SCREENSHOT_DIR, { recursive: true });
          await page.screenshot({ path: join(SCREENSHOT_DIR, `prod-specimen-${lesson.slug}.png`) });
        }
        specimenChecked++;
      }
    }

    expect(specimenChecked, 'Published specimen observe step must be verified').toBeGreaterThan(0);
    expect(consoleErrors, 'Published lessons in dist/ must produce 0 console errors').toEqual([]);
    expect(pageErrors, 'Published lessons in dist/ must produce 0 page errors').toEqual([]);
  });

  test('dist/: every draft lesson gives not-found on direct overview and player URLs', async ({ page, browserName }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    for (let i = 0; i < content.draftLessons.length; i++) {
      const draft = content.draftLessons[i]!;

      // Direct overview URL -> "레슨을 찾을 수 없어요."
      await page.goto(`${distUrl}#/labs/${draft.labId}/lessons/${draft.slug}`);
      await expect(page.getByRole('heading', { name: '레슨을 찾을 수 없어요.' }), `Draft overview "${draft.id}" must show not found`).toBeVisible({ timeout: 10_000 });
      await expect(page.getByText(draft.titleKo)).toHaveCount(0);
      await expect(page.getByRole('link', { name: '수업 시작' })).toHaveCount(0);
      if (browserName === 'chromium' && i === 0) {
        mkdirSync(SCREENSHOT_DIR, { recursive: true });
        await page.screenshot({ path: join(SCREENSHOT_DIR, 'prod-draft-overview-not-found.png') });
      }

      // Direct player URL -> "레슨을 찾을 수 없어요."
      await page.goto(`${distUrl}#/labs/${draft.labId}/lessons/${draft.slug}/${draft.firstStepId}?band=${draft.defaultBand}`);
      await expect(page.getByRole('heading', { name: '레슨을 찾을 수 없어요.' }), `Draft player "${draft.id}" must show not found`).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId('player')).toHaveCount(0);
      await expect(page.getByText(draft.titleKo)).toHaveCount(0);
      if (browserName === 'chromium' && i === 0) {
        mkdirSync(SCREENSHOT_DIR, { recursive: true });
        await page.screenshot({ path: join(SCREENSHOT_DIR, 'prod-draft-player-not-found.png') });
      }
    }

    expect(consoleErrors, 'Draft routes in dist/ must produce 0 console errors').toEqual([]);
    expect(pageErrors, 'Draft routes in dist/ must produce 0 page errors').toEqual([]);
  });

  test('dist/ vs dist-e2e/: wrap-up nextLessonId pointing to draft is hidden in dist/ and shown in dist-e2e/', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const publishedWithNext = content.publishedLessons.filter((l) => l.wrapUpStepId && l.nextLessonId);
    for (const lesson of publishedWithNext) {
      const target = content.byId.get(lesson.nextLessonId!);
      expect(target, `nextLessonId "${lesson.nextLessonId}" from "${lesson.id}" must exist in content/`).toBeDefined();
      const wrapRoute = `#/labs/${lesson.labId}/lessons/${lesson.slug}/${lesson.wrapUpStepId!}?band=${lesson.defaultBand}`;

      // Production dist/
      await page.goto(`${distUrl}${wrapRoute}`);
      await expect(page.getByTestId('player')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByRole('heading', { name: '오늘 배운 것' })).toBeVisible();
      if (target!.isPublished) {
        const nextLink = page.getByRole('link', { name: `다음 레슨: ${target!.titleKo}` });
        await expect(nextLink, `Published nextLessonId "${target!.id}" should show in dist/`).toBeVisible();
      } else {
        await expect(page.getByRole('link', { name: /다음 레슨/ }), `Draft nextLessonId "${target!.id}" must be hidden in dist/`).toHaveCount(0);
        await expect(page.getByText(target!.titleKo), `Draft target title "${target!.titleKo}" must not appear in dist/ wrap-up`).toHaveCount(0);
        await expect(page.locator(`a[href*="${target!.slug}"]`)).toHaveCount(0);
      }

      // Drafts-included dist-e2e/
      await page.goto(`./${wrapRoute}`);
      await expect(page.getByTestId('player')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByRole('heading', { name: '오늘 배운 것' })).toBeVisible();
      const e2eNextLink = page.getByRole('link', { name: `다음 레슨: ${target!.titleKo}` });
      await expect(e2eNextLink, `nextLessonId "${target!.id}" must still show in dist-e2e/`).toBeVisible();
      await expect(e2eNextLink).toHaveAttribute('href', new RegExp(`/labs/${target!.labId}/lessons/${target!.slug}\\b`));
      test.info().annotations.push({
        type: 'wrapup-next-link',
        description: `${lesson.id} -> ${target!.id} (${target!.isPublished ? 'published' : 'draft'})`,
      });
    }

    expect(consoleErrors, 'Wrap-up nextLessonId checks must produce 0 console errors').toEqual([]);
    expect(pageErrors, 'Wrap-up nextLessonId checks must produce 0 page errors').toEqual([]);
  });

  test('dist-e2e/: drafts build still serves draft labs, lessons, player, and seeded resume card', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const sampleDraft = content.byId.get('making/gear-car-01') ?? content.draftLessons[0] ?? content.publishedLessons[0]!;
    const seededStep = sampleDraft.secondStepId ?? sampleDraft.firstStepId;
    const seededPrefs = makeSeededPrefsJson(sampleDraft, seededStep, 3);
    await page.addInitScript((raw) => {
      window.localStorage.setItem('tw:prefs:v1', raw);
    }, seededPrefs);

    // Home shows resume card + enabled making & insect labs
    await page.goto('./#/');
    await expect(page.getByText('이어서 하기')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(`${sampleDraft.titleKo} · 3단계`)).toBeVisible();
    for (const lab of content.labs) {
      await expect(page.getByRole('link', { name: lab.titleKo })).toBeVisible();
    }

    // Direct draft overview & player URLs work in dist-e2e
    await page.goto(`./#/labs/${sampleDraft.labId}/lessons/${sampleDraft.slug}`);
    await expect(page.getByRole('heading', { name: sampleDraft.titleKo })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('link', { name: '수업 시작' })).toBeVisible();

    await page.goto(`./#/labs/${sampleDraft.labId}/lessons/${sampleDraft.slug}/${sampleDraft.firstStepId}?band=${sampleDraft.defaultBand}`);
    await expect(page.getByTestId('player')).toBeVisible({ timeout: 10_000 });

    const samplePub = content.publishedLessons[0]!;
    await page.goto(`./#/labs/${samplePub.labId}/lessons/${samplePub.slug}`);
    await expect(page.getByRole('link', { name: '수업 시작' })).toBeVisible({ timeout: 10_000 });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

test.describe('Stage 6 — Esc & Fullscreen presentation behaviour (all 3 browsers)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('overview "발표 모드로 시작" and F key enter presentation; Esc closes top overlay first', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // 1. Overview "발표 모드로 시작" click enters presentation
    await page.goto('./#/labs/making/lessons/stable-tower-01');
    const startPresentBtn = page.getByRole('link', { name: '발표 모드로 시작' });
    await expect(startPresentBtn).toBeVisible({ timeout: 10_000 });
    await startPresentBtn.click();

    const player = page.getByTestId('player');
    await expect(player).toHaveAttribute('data-present', 'true', { timeout: 10_000 });
    await expect(page).toHaveURL(/present=1/);

    // Stack overlays: Timer (T) -> Spotlight (Z) -> Blank (B)
    await page.keyboard.press('KeyT');
    await expect(page.getByTestId('timer-panel')).toBeVisible();
    await page.keyboard.press('KeyZ');
    await expect(page.getByTestId('spotlight')).toBeVisible();
    await page.keyboard.press('KeyB');
    await expect(page.getByTestId('blank-screen')).toBeVisible();

    // Esc 1: closes Blank (topmost), stays in presentation
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('blank-screen')).toHaveCount(0);
    await expect(page.getByTestId('spotlight')).toBeVisible();
    await expect(page.getByTestId('timer-panel')).toBeVisible();
    await expect(player).toHaveAttribute('data-present', 'true');

    // Esc 2: closes Spotlight, stays in presentation
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('spotlight')).toHaveCount(0);
    await expect(page.getByTestId('timer-panel')).toBeVisible();
    await expect(player).toHaveAttribute('data-present', 'true');

    // Esc 3: closes Timer, stays in presentation
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('timer-panel')).toHaveCount(0);
    await expect(player).toHaveAttribute('data-present', 'true');

    // Esc 4: nothing open -> exits presentation
    await page.keyboard.press('Escape');
    await expect(player).toHaveAttribute('data-present', 'false');
    await expect(page).not.toHaveURL(/present=1/);

    // 2. F key enters presentation; Help (?) opens; Esc closes Help first, then exits presentation
    await page.keyboard.press('KeyF');
    await expect(player).toHaveAttribute('data-present', 'true');
    await page.keyboard.press('Shift+Slash');
    await expect(page.getByTestId('shortcut-table')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('shortcut-table')).toHaveCount(0);
    await expect(player).toHaveAttribute('data-present', 'true');

    await page.keyboard.press('Escape');
    await expect(player).toHaveAttribute('data-present', 'false');

    expect(errors).toEqual([]);
  });
});

test.describe('Stage 6 — A02 UI checks: SimControls at 1366x768 & 150%, reduced motion, callout transforms', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('SimControls fits inside 1366x768 at 150% font scale and reduced motion sets transition: none', async ({ page, browserName }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.addInitScript(() => {
      window.localStorage.setItem(
        'tw:prefs:v1',
        JSON.stringify({
          state: {
            fontScale: 150,
            highContrast: false,
            motion: 'reduced',
            quality: 'low',
            sound: false,
            unlockMethod: 'longPress',
            unlockPin: null,
            lastGrade: null,
            panelCollapsed: false,
            positions: {},
            taught: [],
          },
          version: 1,
        }),
      );
    });

    await page.goto('./#/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6&present=1');
    const simControls = page.getByTestId('sim-controls');
    await expect(simControls).toBeVisible({ timeout: 20_000 });
    await expect(simControls.getByRole('button', { name: '실행' })).toBeEnabled({ timeout: 15_000 });

    const box = (await simControls.boundingBox())!;
    expect(box.x, 'SimControls left edge within viewport').toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, 'SimControls right edge within 1366px viewport').toBeLessThanOrEqual(1366);
    expect(box.y + box.height, 'SimControls does not cover bottom caption').toBeLessThan(768);

    // Check reduced motion CSS rule applies transition: none
    const transitionProp = await simControls.evaluate((el) => getComputedStyle(el).transitionProperty);
    expect(transitionProp).toBe('none');

    if (browserName === 'chromium') {
      mkdirSync(SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'sim-controls-1366x768-150pct.png') });
    }

    expect(errors).toEqual([]);
  });
});
