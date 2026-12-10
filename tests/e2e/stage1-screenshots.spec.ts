import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const SCREENSHOT_ROOT = 'docs/qa/stage1-screenshots';

const VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1180x820', width: 1180, height: 820 },
] as const;

const SCREENS = [
  {
    name: 'home',
    url: './',
    ready: (page: Page) => expect(page.getByRole('heading', { name: 'SciencePlay Lab' })).toBeVisible(),
  },
  {
    name: 'lesson-list',
    url: './#/labs/making',
    ready: (page: Page) => expect(page.getByRole('heading', { name: '흔들흔들 네모, 튼튼한 세모' })).toBeVisible(),
  },
  {
    name: 'player-intro',
    url: './#/labs/making/lessons/stable-tower-01/intro?band=g1-2',
    ready: (page: Page) => expect(page.getByRole('heading', { name: '튼튼한 모양을 찾아라' })).toBeVisible(),
  },
  {
    name: 'player-assemble',
    url: './#/labs/making/lessons/stable-tower-01/build-02?band=g1-2',
    ready: async (page: Page) => {
      await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('heading', { name: '왼쪽 막대 잇기' })).toBeVisible();
      // Let the CameraControls preset transition settle before capturing the screenshot.
      await page.waitForTimeout(700);
    },
  },
  {
    name: 'player-quiz',
    url: './#/labs/making/lessons/gear-car-01/quiz?band=g5-6',
    ready: (page: Page) => expect(page.getByText('40톱니 바퀴로 8톱니 바퀴를 돌렸어요.')).toBeVisible(),
  },
] as const;

for (const vp of VIEWPORTS) {
  test.describe(`Stage 1 visual screenshots @ ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const screen of SCREENS) {
      test(`${screen.name} (${vp.name})`, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));

        await page.goto(screen.url);
        await screen.ready(page);
        await page.evaluate(() => document.fonts.ready);

        // Verify no horizontal document overflow
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

        const dir = join(SCREENSHOT_ROOT, vp.name);
        mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: join(dir, `${screen.name}.png`), fullPage: false });

        expect(errors).toEqual([]);
      });
    }
  });
}
