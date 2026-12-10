import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const SCREENSHOT_DIR = 'docs/qa/stage3-screenshots';

async function waitForSimReady(page: Page) {
  await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
  const simControls = page.getByTestId('sim-controls');
  await expect(simControls).toBeVisible({ timeout: 15_000 });
  await expect(simControls.getByRole('button', { name: '실행' })).toBeEnabled({ timeout: 15_000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => document.fonts.ready);
  return simControls;
}

async function selectTrial(page: Page, label: string) {
  const simControls = page.getByTestId('sim-controls');
  await simControls.getByRole('button', { name: label, exact: true }).click();
  await expect(simControls.getByRole('button', { name: '실행' })).toBeEnabled({ timeout: 10_000 });
  await page.waitForTimeout(800);
}

async function captureRestAndMidRun(page: Page, name: string, runWaitMs = 900) {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const simControls = page.getByTestId('sim-controls');
  await page.screenshot({ path: join(SCREENSHOT_DIR, `${name}-rest.png`), fullPage: false });

  await simControls.getByRole('button', { name: '실행' }).click();
  await page.waitForTimeout(runWaitMs);
  await page.screenshot({ path: join(SCREENSHOT_DIR, `${name}-midrun.png`), fullPage: false });

  const resetBtn = simControls.getByRole('button', { name: '처음으로' });
  if (await resetBtn.isEnabled()) {
    await resetBtn.click();
    await page.waitForTimeout(300);
  }
}

test.describe('Stage 3 visual inspection screenshots @ 1366x768', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('seesaw-01 (level d4 + tilted d3)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/seesaw-01/exp-balance?band=g3-4');
    await waitForSimReady(page);
    await captureRestAndMidRun(page, 'seesaw-d4', 800);

    await selectTrial(page, '3칸');
    await captureRestAndMidRun(page, 'seesaw-d3', 900);

    expect(errors).toEqual([]);
  });

  test('crank-winch-01 (short & long crank)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/crank-winch-01/exp-arm?band=g5-6');
    await waitForSimReady(page);
    await captureRestAndMidRun(page, 'crank-winch-short', 1500);

    await selectTrial(page, '긴 손잡이');
    await captureRestAndMidRun(page, 'crank-winch-long', 1500);

    expect(errors).toEqual([]);
  });

  test('pulley-crane-01 (fixed & movable)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/pulley-crane-01/exp-pulley?band=g5-6');
    await waitForSimReady(page);

    await selectTrial(page, '고정도르래');
    await captureRestAndMidRun(page, 'pulley-crane-fixed', 1200);

    await selectTrial(page, '움직도르래');
    await captureRestAndMidRun(page, 'pulley-crane-movable', 1200);

    expect(errors).toEqual([]);
  });

  test('cam-toy-01 (all 3 hub trials: hub-0, hub-1, hub-2)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/cam-toy-01/exp-offset?band=g5-6');
    await waitForSimReady(page);

    await selectTrial(page, '가운데');
    await captureRestAndMidRun(page, 'cam-toy-hub0', 800);

    await selectTrial(page, '1칸');
    await captureRestAndMidRun(page, 'cam-toy-hub1', 800);

    await selectTrial(page, '2칸');
    await captureRestAndMidRun(page, 'cam-toy-hub2', 800);

    expect(errors).toEqual([]);
  });

  test('strong-bridge-01 (flat vs truss under load)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/strong-bridge-01/exp-bridge?band=g3-4');
    await waitForSimReady(page);

    await selectTrial(page, '평평한 다리');
    await captureRestAndMidRun(page, 'strong-bridge-flat', 1200);

    await selectTrial(page, '세모 뼈대 다리');
    await captureRestAndMidRun(page, 'strong-bridge-truss', 1200);

    expect(errors).toEqual([]);
  });

  test('rubber-car-01 (10 winds rest & mid-run + energy bar)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/rubber-car-01/exp-winds?band=g5-6');
    await waitForSimReady(page);
    await expect(page.getByTestId('energy-bar')).toBeVisible();

    await selectTrial(page, '10번');
    await captureRestAndMidRun(page, 'rubber-car-10w', 1200);

    expect(errors).toEqual([]);
  });
});

test.describe('Stage 3 touch base-plate tower build @ 1180x820', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  async function buildOneUprightTowerByTouch(page: Page, url: string, saveSequence: boolean, finalShotName?: string) {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    mkdirSync(SCREENSHOT_DIR, { recursive: true });

    await page.goto(url);
    const canvas = page.getByTestId('workspace').locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 20_000 });

    const tray = page.getByTestId('parts-tray');
    const baseTile = tray.getByRole('button', { name: /바닥판/ });
    const pinTile = tray.getByRole('button', { name: /연결 핀/ });
    const beamTile = tray.getByRole('button', { name: /7구멍 빔/ });
    await expect(baseTile).toBeEnabled({ timeout: 15_000 });

    const progress = page.getByTestId('goal-progress');
    const bar = progress.getByRole('progressbar');
    await expect(bar).toHaveAttribute('aria-valuenow', '0');

    // Step 1: Tap base-plate from tray and tap canvas center to place it
    const box = (await canvas.boundingBox())!;
    await baseTile.tap();
    await page.waitForTimeout(200);
    await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await expect(bar).toHaveAttribute('aria-valuenow', '1', { timeout: 10_000 });
    await page.waitForTimeout(400);
    if (saveSequence) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'touch-tower-01-base.png'), fullPage: false });
    }

    // Step 2: Tap pin from tray -> attach markers appear on base-plate rail holes; tap a-3 (3rd hole bottom row)
    await pinTile.tap();
    await page.waitForTimeout(350);
    if (saveSequence) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'touch-tower-02-pin-markers.png'), fullPage: false });
    }

    // Front rail holes in overview camera (1180x820): 3rd hole from left (a-3 bottom, a2-3 top)
    const a3 = { x: 488, y: 450 };
    const a23 = { x: 488, y: 405 };
    await page.touchscreen.tap(a3.x, a3.y);
    await expect(bar).toHaveAttribute('aria-valuenow', '3', { timeout: 10_000 });
    await page.waitForTimeout(300);

    // Step 3: Tap second pin from tray -> tap a2-3 (directly above a-3)
    await pinTile.tap();
    await page.waitForTimeout(350);
    await page.touchscreen.tap(a23.x, a23.y);
    await expect(bar).toHaveAttribute('aria-valuenow', '5', { timeout: 10_000 });
    await page.waitForTimeout(300);
    if (saveSequence) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'touch-tower-03-two-pins.png'), fullPage: false });
    }

    // Step 4: Tap beam-7 from tray -> attach markers appear on the 2 pins' free slots -> tap pin-1 marker
    await beamTile.tap();
    await page.waitForTimeout(350);
    if (saveSequence) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'touch-tower-04-beam-markers.png'), fullPage: false });
    }

    // Free axial slot of pin-1 is 1 U inside the rail (-Z), shifted slightly up-right in overview camera
    await page.touchscreen.tap(a3.x + 28, a3.y - 22);
    await page.waitForTimeout(400);
    if (saveSequence) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'touch-tower-05-after-beam.png'), fullPage: false });
    } else if (finalShotName) {
      await page.screenshot({ path: join(SCREENSHOT_DIR, finalShotName), fullPage: false });
    }

    const progressAfterBeam = Number(await bar.getAttribute('aria-valuenow'));
    // 1 upright tower on 2 pins = base(1) + pin1(2) + pin2(2) + beam(1) + 2 pin-to-beam conns(2) = 8/15
    expect(progressAfterBeam, `${url}: beam-7 should snap upright onto both pins a-3 and a2-3 (8/15)`).toBe(8);
    expect(errors).toEqual([]);
  }

  test('student-style touch build of base-plate + 2 pins + beam-7 tower in seesaw-01/build-01', async ({ page }) => {
    await buildOneUprightTowerByTouch(page, './#/labs/making/lessons/seesaw-01/build-01?band=g3-4', true);
  });

  test('student-style touch build of base-plate + 2 pins + beam-7 tower in crank-winch-01/build-01', async ({ page }) => {
    await buildOneUprightTowerByTouch(page, './#/labs/making/lessons/crank-winch-01/build-01?band=g5-6', false, 'touch-tower-crank-winch.png');
  });

  test('student-style touch build of base-plate + 2 pins + beam-7 tower in pulley-crane-01/build-01', async ({ page }) => {
    await buildOneUprightTowerByTouch(page, './#/labs/making/lessons/pulley-crane-01/build-01?band=g5-6', false, 'touch-tower-pulley-crane.png');
  });
});
