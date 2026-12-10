import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_ROOT = 'docs/qa/stage2-screenshots';

const VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1180x820', width: 1180, height: 820 },
] as const;

for (const vp of VIEWPORTS) {
  test.describe(`Stage 2 visual screenshots @ ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test(`assemble step (${vp.name})`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));

      await page.goto('./#/labs/making/lessons/stable-tower-01/build-04?band=g1-2');
      await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('parts-tray').getByRole('button').first()).toBeEnabled({ timeout: 15_000 });

      // Play solution so the full rectangular frame is rendered in 3D (4 chunks × 1.05s = 4.2s)
      await page.getByRole('button', { name: '조립 시연' }).click();
      await expect(page.getByTestId('goal-progress')).toContainText('완성했어요! 잘했어요.', { timeout: 15_000 });
      await page.waitForTimeout(4500);
      await page.evaluate(() => document.fonts.ready);

      const dir = join(SCREENSHOT_ROOT, vp.name);
      mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: join(dir, 'assemble.png'), fullPage: false });

      expect(errors).toEqual([]);
    });

    test(`experiment step sim running & record table (${vp.name})`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));

      await page.goto('./#/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6');
      await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });

      const simControls = page.getByTestId('sim-controls');
      const runBtn = simControls.getByRole('button', { name: '실행' });
      await expect(runBtn).toBeEnabled({ timeout: 15_000 });

      // Fill trial A into the record table, verify 24T->24T values, then run simulation
      const recordTable = page.getByTestId('record-table');
      await recordTable.getByRole('button', { name: '시뮬레이션 값 넣기' }).click();
      await expect(recordTable.getByLabel('A: 24톱니 → 24톱니 · 크랭크 1바퀴에 바퀴가 도는 횟수')).toHaveValue('1');
      await expect(recordTable.getByLabel('A: 24톱니 → 24톱니 · 바퀴가 도는 방향')).toHaveValue('opposite');

      await runBtn.click();
      await expect(simControls.getByRole('status')).toContainText('움직이는 중');
      await page.waitForTimeout(700);
      await page.evaluate(() => document.fonts.ready);

      // Scroll side panel to show the record table as well as capture main view
      const dir = join(SCREENSHOT_ROOT, vp.name);
      mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: join(dir, 'experiment-sim.png'), fullPage: false });

      await recordTable.scrollIntoViewIfNeeded();
      await page.waitForTimeout(200);

      // Layout check: no record-table control clipped outside side-panel, and trial labels stay horizontal
      const panelBox = (await page.getByTestId('side-panel').boundingBox())!;
      const controls = recordTable.locator('input, select, button');
      const controlCount = await controls.count();
      expect(controlCount).toBeGreaterThan(0);
      for (let i = 0; i < controlCount; i++) {
        const box = (await controls.nth(i).boundingBox())!;
        expect(box.x, `record control ${i} left >= panel left`).toBeGreaterThanOrEqual(panelBox.x - 1);
        expect(box.x + box.width, `record control ${i} right <= panel right`).toBeLessThanOrEqual(panelBox.x + panelBox.width + 1);
      }

      const trialLabels = recordTable.locator('[data-testid="record-row"] p.font-bold');
      const labelCount = await trialLabels.count();
      expect(labelCount).toBe(4);
      for (let i = 0; i < labelCount; i++) {
        const box = (await trialLabels.nth(i).boundingBox())!;
        expect(box.width / box.height, `trial label ${i} horizontal aspect ratio`).toBeGreaterThanOrEqual(2);
      }

      await page.screenshot({ path: join(dir, 'experiment-record.png'), fullPage: false });

      expect(errors).toEqual([]);
    });

    test(`dev perf page (${vp.name})`, async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));

      await page.goto('./#/dev/workspace?perf=60');
      await expect(page.getByTestId('workspace-demo')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(1500);
      await page.evaluate(() => document.fonts.ready);

      const readout = ((await page.getByTestId('perf-fps').textContent()) ?? '').trim();
      testInfo.annotations.push({ type: 'swiftshader-fps', description: `${vp.name}: ${readout} (SwiftShader, not reference hardware)` });

      const dir = join(SCREENSHOT_ROOT, vp.name);
      mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: join(dir, 'dev-perf.png'), fullPage: false });

      expect(errors).toEqual([]);
    });
  });
}

test.describe('Stage 2 trial camera evidence (1366x768)', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('stable-tower exp-push switches camera from overview (trial a) to front (trial b and c)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/exp-push?band=g3-4');
    const canvas = page.getByTestId('workspace').locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 20_000 });

    const simControls = page.getByTestId('sim-controls');
    await expect(simControls.getByRole('button', { name: '실행' })).toBeEnabled({ timeout: 15_000 });
    await page.waitForTimeout(900);
    await page.evaluate(() => document.fonts.ready);

    mkdirSync(SCREENSHOT_ROOT, { recursive: true });
    const trialACanvas = await canvas.screenshot();
    await page.screenshot({ path: join(SCREENSHOT_ROOT, 'exp-push-trial-a-overview.png'), fullPage: false });

    // Switch to Trial B ("대각선 있음", setupGoal.camera = "front")
    await simControls.getByRole('button', { name: '대각선 있음' }).click();
    await page.waitForTimeout(1000);
    const trialBCanvas = await canvas.screenshot();
    await page.screenshot({ path: join(SCREENSHOT_ROOT, 'exp-push-trial-b-front.png'), fullPage: false });
    expect(Buffer.compare(trialACanvas, trialBCanvas)).not.toBe(0);

    // Switch to Trial C ("반대쪽 대각선", setupGoal.camera = "front")
    await simControls.getByRole('button', { name: '반대쪽 대각선' }).click();
    await page.waitForTimeout(1000);
    const trialCCanvas = await canvas.screenshot();
    await page.screenshot({ path: join(SCREENSHOT_ROOT, 'exp-push-trial-c-front.png'), fullPage: false });
    expect(Buffer.compare(trialACanvas, trialCCanvas)).not.toBe(0);

    expect(errors).toEqual([]);
  });
});
