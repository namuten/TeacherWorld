import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

async function waitForWorkspace(page: Page) {
  await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
}

test.describe('Stage 2 Reusable 3D Assembly Engine', () => {
  test('assemble step (stable-tower g1-2): mount, ghost, playSolution, goal complete, reset', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    await waitForWorkspace(page);
    await expect(page.getByRole('heading', { name: '왼쪽 막대 잇기' })).toBeVisible();

    const tray = page.getByTestId('parts-tray');
    await expect(tray).toBeVisible();
    await expect(tray.getByRole('button').first()).toBeEnabled({ timeout: 15_000 });

    const progress = page.getByTestId('goal-progress');
    await expect(progress).toBeVisible();
    const bar = progress.getByRole('progressbar');
    const maxVal = Number(await bar.getAttribute('aria-valuemax'));
    expect(maxVal).toBeGreaterThan(0);
    expect(Number(await bar.getAttribute('aria-valuenow'))).toBeLessThan(maxVal);

    // Toggle "정답 보기" (ghost) on and off
    const solutionBtn = page.getByTestId('teacher-controls').getByRole('button', { name: /정답 보기/ });
    await solutionBtn.click();
    await page.waitForTimeout(200);
    await solutionBtn.click();

    // Run "조립 시연" (playSolution) and wait for goal completion
    await page.getByRole('button', { name: '조립 시연' }).click();
    await expect(progress).toContainText('완성했어요! 잘했어요.', { timeout: 15_000 });
    await expect(bar).toHaveAttribute('aria-valuenow', String(maxVal));

    // "처음부터" resets the step back to start state
    await page.getByTestId('teacher-controls').getByRole('button', { name: /처음부터/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '확인' }).click();
    await expect(dialog).toBeHidden();
    await expect(bar).toHaveAttribute('aria-valuenow', '0', { timeout: 10_000 });

    expect(errors).toEqual([]);
  });

  test('assemble steps with parts to add start at 0/n, complete after playSolution, and reset to 0/n (stable-tower build-04, gear-car build-03)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    const cases = [
      { url: './#/labs/making/lessons/stable-tower-01/build-04?band=g1-2', ownGoals: 7 },
      { url: './#/labs/making/lessons/gear-car-01/build-03?band=g5-6', ownGoals: 3 },
    ] as const;

    for (const { url, ownGoals } of cases) {
      await page.goto(url);
      await waitForWorkspace(page);
      await expect(page.getByTestId('parts-tray').getByRole('button').first()).toBeEnabled({ timeout: 15_000 });

      const progress = page.getByTestId('goal-progress');
      const bar = progress.getByRole('progressbar');
      await expect(progress).toBeVisible();

      // 1. Starts at 0 / n with no completion message
      await expect(progress).toContainText(`0/${ownGoals}`);
      await expect(progress).not.toContainText('완성했어요! 잘했어요.');
      await expect(bar).toHaveAttribute('aria-valuemax', String(ownGoals));
      await expect(bar).toHaveAttribute('aria-valuenow', '0');

      // 2. After "조립 시연" finishes, step shows complete (n / n + completion message)
      await page.getByRole('button', { name: '조립 시연' }).click();
      await expect(progress).toContainText('완성했어요! 잘했어요.', { timeout: 15_000 });
      await expect(progress).toContainText(`${ownGoals}/${ownGoals}`);
      await expect(bar).toHaveAttribute('aria-valuenow', String(ownGoals));

      // 3. After "처음부터", step returns to 0 / n with no completion message
      await page.getByTestId('teacher-controls').getByRole('button', { name: /처음부터/ }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: '확인' }).click();
      await expect(dialog).toBeHidden();
      await expect(progress).toContainText(`0/${ownGoals}`, { timeout: 10_000 });
      await expect(progress).not.toContainText('완성했어요! 잘했어요.');
      await expect(bar).toHaveAttribute('aria-valuenow', '0');
    }

    expect(errors).toEqual([]);
  });

  test('undo/redo via buttons and Ctrl+Z / Ctrl+Shift+Z, and step boundary blocks cross-step undo', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    await waitForWorkspace(page);
    await expect(page.getByTestId('parts-tray').getByRole('button').first()).toBeEnabled({ timeout: 15_000 });

    const controls = page.getByTestId('teacher-controls');
    const undoBtn = controls.getByRole('button', { name: '되돌리기' });
    const redoBtn = controls.getByRole('button', { name: '다시 하기' });
    const bar = page.getByTestId('goal-progress').getByRole('progressbar');

    // Initially nothing to undo/redo on step entry
    await expect(undoBtn).toBeDisabled();
    await expect(redoBtn).toBeDisabled();

    // Play solution so history entries are created on this step
    await page.getByRole('button', { name: '조립 시연' }).click();
    const maxVal = Number(await bar.getAttribute('aria-valuemax'));
    await expect(bar).toHaveAttribute('aria-valuenow', String(maxVal), { timeout: 15_000 });
    await expect(undoBtn).toBeEnabled();

    // Undo via button
    await undoBtn.click();
    await expect(redoBtn).toBeEnabled();
    const afterUndoVal = Number(await bar.getAttribute('aria-valuenow'));
    expect(afterUndoVal).toBeLessThan(maxVal);

    // Redo via button
    await redoBtn.click();
    await expect(bar).toHaveAttribute('aria-valuenow', String(maxVal));

    // Undo via Ctrl+Z
    await page.keyboard.press('Control+KeyZ');
    await expect(redoBtn).toBeEnabled();
    expect(Number(await bar.getAttribute('aria-valuenow'))).toBeLessThan(maxVal);

    // Redo via Ctrl+Shift+Z
    await page.keyboard.press('Control+Shift+KeyZ');
    await expect(bar).toHaveAttribute('aria-valuenow', String(maxVal));

    // Move to the next step (build-03) and press Ctrl+Z: must NOT revert to previous step's build
    await page.waitForTimeout(300);
    await controls.getByRole('button', { name: /다음/ }).click();
    await expect(page).toHaveURL(/\/stable-tower-01\/build-03\?band=g1-2$/);
    await expect(page.getByRole('heading', { name: '오른쪽 막대 잇기' })).toBeVisible();
    await expect(undoBtn).toBeDisabled();

    const step3Before = await bar.getAttribute('aria-valuenow');
    await page.keyboard.press('Control+KeyZ');
    await page.waitForTimeout(200);
    await expect(page).toHaveURL(/\/stable-tower-01\/build-03\?band=g1-2$/);
    await expect(undoBtn).toBeDisabled();
    await expect(bar).toHaveAttribute('aria-valuenow', step3Before ?? '0');

    expect(errors).toEqual([]);
  });

  test('experiment step (gear-car g5-6): trial switch and "시뮬레이션 값 넣기" fills expected ratios/directions', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6');
    await waitForWorkspace(page);

    const simControls = page.getByTestId('sim-controls');
    await expect(simControls).toBeVisible();
    await expect(simControls.getByRole('button', { name: '실행' })).toBeEnabled({ timeout: 15_000 });

    // Change speed control across range
    const speedSelect = simControls.getByLabel('속도');
    await speedSelect.selectOption('0.5');
    await expect(speedSelect).toHaveValue('0.5');
    await speedSelect.selectOption('2');
    await expect(speedSelect).toHaveValue('2');

    // Verify Trial A is loaded initially (24T->24T) before clicking any trial switcher
    const recordTable = page.getByTestId('record-table');
    await expect(recordTable).toBeVisible();
    const fillBtn = recordTable.getByRole('button', { name: '시뮬레이션 값 넣기' });
    await expect(fillBtn).toBeEnabled({ timeout: 10_000 });
    await fillBtn.click();
    await expect(recordTable.getByLabel('A: 24톱니 → 24톱니 · 크랭크 1바퀴에 바퀴가 도는 횟수')).toHaveValue('1');
    await expect(recordTable.getByLabel('A: 24톱니 → 24톱니 · 바퀴가 도는 방향')).toHaveValue('opposite');

    // Verify "시뮬레이션 값 넣기" fills expected ratio and direction for every trial B, C, D, and back to A
    const expectedTrials = [
      { label: 'B: 40톱니 → 8톱니', ratio: '5', dir: 'opposite' },
      { label: 'C: 8톱니 → 40톱니', ratio: '0.2', dir: 'opposite' },
      { label: 'D: 가운데 톱니바퀴 넣기', ratio: '1', dir: 'same' },
      { label: 'A: 24톱니 → 24톱니', ratio: '1', dir: 'opposite' },
    ] as const;

    for (const tr of expectedTrials) {
      await simControls.getByRole('button', { name: tr.label }).click();
      await expect(fillBtn).toBeEnabled({ timeout: 10_000 });
      await fillBtn.click();

      const turnsInput = recordTable.getByLabel(`${tr.label} · 크랭크 1바퀴에 바퀴가 도는 횟수`);
      const dirSelect = recordTable.getByLabel(`${tr.label} · 바퀴가 도는 방향`);
      await expect(turnsInput).toHaveValue(tr.ratio);
      await expect(dirSelect).toHaveValue(tr.dir);
    }

    expect(errors).toEqual([]);
  });

  test('experiment step (stable-tower g3-4): Trial A gives "changes" and braced trials give "stays"', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/exp-push?band=g3-4');
    await waitForWorkspace(page);

    const simControls = page.getByTestId('sim-controls');
    const recordTable = page.getByTestId('record-table');
    const fillBtn = recordTable.getByRole('button', { name: '시뮬레이션 값 넣기' });
    await expect(simControls.getByRole('button', { name: '실행' })).toBeEnabled({ timeout: 15_000 });
    await expect(fillBtn).toBeEnabled({ timeout: 10_000 });

    // Initial Trial A (no setupGoal) must load unbraced frame -> "changes"
    await fillBtn.click();
    await expect(recordTable.getByLabel('대각선 없음 · 틀의 모양')).toHaveValue('changes');

    // Trial B & C (braced) -> "stays"
    for (const label of ['대각선 있음', '반대쪽 대각선'] as const) {
      await simControls.getByRole('button', { name: label }).click();
      await expect(fillBtn).toBeEnabled({ timeout: 10_000 });
      await fillBtn.click();
      await expect(recordTable.getByLabel(`${label} · 틀의 모양`)).toHaveValue('stays');
    }

    expect(errors).toEqual([]);
  });

  test('experiment step (gear-car g5-6): run, pause, and reset returns status to idle ("준비")', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6');
    await waitForWorkspace(page);

    const simControls = page.getByTestId('sim-controls');
    const runBtn = simControls.getByRole('button', { name: '실행' });
    const resetBtn = simControls.getByRole('button', { name: '처음으로' });

    await expect(runBtn).toBeEnabled({ timeout: 15_000 });
    await expect(simControls.getByRole('status')).toContainText('준비');

    // Run -> Pause -> Reset
    await runBtn.click();
    await expect(simControls.getByRole('status')).toContainText('움직이는 중');
    await page.waitForTimeout(300);
    await simControls.getByRole('button', { name: '멈춤' }).click();
    await expect(simControls.getByRole('status')).toContainText('멈춤');
    await resetBtn.click();
    await expect(simControls.getByRole('status')).toContainText('준비');

    // Run again after reset to confirm lock was released, then reset back to idle
    await runBtn.click();
    await expect(simControls.getByRole('status')).toContainText('움직이는 중');
    await resetBtn.click();
    await expect(simControls.getByRole('status')).toContainText('준비');

    expect(errors).toEqual([]);
  });

  test('student lock (L) blocks assembly interaction, scene keys, sim controls, and record inputs; unlock restores them', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // 1. Assemble step lock check
    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    await waitForWorkspace(page);
    const tray = page.getByTestId('parts-tray');
    const firstTile = tray.getByRole('button').first();
    await expect(firstTile).toBeEnabled({ timeout: 15_000 });

    // Place one part via click-to-place so a part is selected and part-toolbar is visible
    await firstTile.click();
    const wsBox = (await page.getByTestId('workspace').boundingBox())!;
    await page.mouse.click(wsBox.x + wsBox.width * 0.35, wsBox.y + wsBox.height * 0.35);
    const toolbar = page.getByTestId('part-toolbar');
    const undoBtn = page.getByTestId('teacher-controls').getByRole('button', { name: '되돌리기' });
    const playSolBtn = page.getByRole('button', { name: '조립 시연' });
    await expect(toolbar).toBeVisible({ timeout: 10_000 });
    await expect(undoBtn).toBeEnabled();
    await expect(playSolBtn).toBeEnabled();

    // Engage student lock (L)
    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toBeVisible();

    // Workspace must report locked interaction; tray & toolbar hidden; playSolution disabled
    await expect(page.getByTestId('workspace')).toHaveAttribute('data-interaction', 'locked');
    await expect(tray).toHaveCount(0);
    await expect(toolbar).toHaveCount(0);
    await expect(playSolBtn).toBeDisabled();

    // Pressing ] or Delete while locked must change nothing
    await page.keyboard.press('BracketRight');
    await page.keyboard.press('Delete');
    await page.waitForTimeout(150);

    // Unlock: tray & toolbar reappear (part was NOT deleted), playSolution enabled, scene keys work again
    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toHaveCount(0);
    await expect(page.getByTestId('workspace')).toHaveAttribute('data-interaction', 'full');
    await expect(tray).toBeVisible();
    await expect(toolbar).toBeVisible();
    await expect(playSolBtn).toBeEnabled();

    // Delete now works after unlock, and only 2 history entries exist (addPart + removePart; ] while locked added 0)
    await page.keyboard.press('Delete');
    await expect(toolbar).toHaveCount(0);
    await undoBtn.click(); // undo removePart
    await expect(undoBtn).toBeEnabled();
    await undoBtn.click(); // undo addPart
    await expect(undoBtn).toBeDisabled();

    // 2. Experiment step lock check
    await page.goto('./#/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6');
    await waitForWorkspace(page);
    const simControls = page.getByTestId('sim-controls');
    const recordTable = page.getByTestId('record-table');
    const runBtn = simControls.getByRole('button', { name: '실행' });
    await expect(runBtn).toBeEnabled({ timeout: 15_000 });

    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toBeVisible();
    await expect(page.getByTestId('workspace')).toHaveAttribute('data-interaction', 'locked');

    // All sim controls and record-table controls must be disabled
    await expect(runBtn).toBeDisabled();
    await expect(simControls.getByRole('button', { name: '처음으로' })).toBeDisabled();
    await expect(simControls.getByLabel('속도')).toBeDisabled();
    const simInputs = simControls.locator('input');
    for (let i = 0; i < (await simInputs.count()); i++) {
      await expect(simInputs.nth(i)).toBeDisabled();
    }
    const recordControls = recordTable.locator('input, select, button');
    const recordControlCount = await recordControls.count();
    expect(recordControlCount).toBeGreaterThan(0);
    for (let i = 0; i < recordControlCount; i++) {
      await expect(recordControls.nth(i)).toBeDisabled();
    }

    // Unlock: sim controls and record inputs work again
    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toHaveCount(0);
    await expect(page.getByTestId('workspace')).toHaveAttribute('data-interaction', 'view-only');
    await expect(runBtn).toBeEnabled();
    const fillBtn = recordTable.getByRole('button', { name: '시뮬레이션 값 넣기' });
    await expect(fillBtn).toBeEnabled();
    await fillBtn.click();
    await expect(recordTable.getByLabel('A: 24톱니 → 24톱니 · 크랭크 1바퀴에 바퀴가 도는 횟수')).toHaveValue('1');

    expect(errors).toEqual([]);
  });

  test('dev route #/dev/workspace?perf=60 renders ~60 parts and reports FPS (SwiftShader)', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/dev/workspace?perf=60');
    await expect(page.getByTestId('workspace-demo')).toBeVisible({ timeout: 15_000 });
    await waitForWorkspace(page);

    const fpsBadge = page.getByTestId('perf-fps');
    await expect(fpsBadge).toBeVisible();
    await expect(fpsBadge).toContainText(/parts \d+/);

    // Wait >1s so the requestAnimationFrame 1-second FPS counter populates
    await page.waitForTimeout(1500);
    const readout = (await fpsBadge.textContent())?.trim() ?? '';
    testInfo.annotations.push({ type: 'swiftshader-fps', description: `${readout} (SwiftShader, not reference hardware)` });
    expect(readout).toMatch(/parts (5\d|6\d) · \d+ fps/);

    expect(errors).toEqual([]);
  });
});

test.describe('Stage 2 Touch interaction (1180x820)', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test('tray horizontal swipe does not scroll page, tap places part, toolbar buttons >= 44x44', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    await waitForWorkspace(page);

    const tray = page.getByTestId('parts-tray');
    await expect(tray).toBeVisible();
    const firstTile = tray.getByRole('button').first();
    await expect(firstTile).toBeEnabled({ timeout: 15_000 });

    // Horizontal touch swipe across the tray must not scroll the document
    const trayBox = (await tray.boundingBox())!;
    const y = trayBox.y + trayBox.height / 2;
    await page.evaluate(
      ({ startX, endX, cy }) => {
        const target = document.elementFromPoint(startX, cy) ?? document.body;
        const init = (x: number) => ({
          pointerId: 11,
          pointerType: 'touch',
          isPrimary: true,
          clientX: x,
          clientY: cy,
          bubbles: true,
          cancelable: true,
        });
        target.dispatchEvent(new PointerEvent('pointerdown', init(startX)));
        for (let i = 1; i <= 5; i++) {
          const x = startX + ((endX - startX) * i) / 5;
          target.dispatchEvent(new PointerEvent('pointermove', init(x)));
        }
        target.dispatchEvent(new PointerEvent('pointerup', init(endX)));
      },
      { startX: trayBox.x + trayBox.width * 0.75, endX: trayBox.x + trayBox.width * 0.25, cy: y },
    );

    const scrollPos = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
    expect(scrollPos).toEqual({ x: 0, y: 0 });
    // Horizontal swipe must not have placed a part (undo still disabled)
    await expect(page.getByTestId('teacher-controls').getByRole('button', { name: '되돌리기' })).toBeDisabled();

    // Tap a tray tile: must enter tap-to-place mode and NOT create a part yet
    await firstTile.tap();
    await page.waitForTimeout(200);

    const undoBtn = page.getByTestId('teacher-controls').getByRole('button', { name: '되돌리기' });
    const toolbar = page.getByTestId('part-toolbar');
    await expect(undoBtn).toBeDisabled();
    await expect(toolbar).toHaveCount(0);

    // Second tap on the open canvas commits placement
    const wsBox = (await page.getByTestId('workspace').boundingBox())!;
    await page.touchscreen.tap(wsBox.x + wsBox.width * 0.35, wsBox.y + wsBox.height * 0.35);

    // Placement must result in an undoable addition and a visible selection toolbar
    await expect(undoBtn).toBeEnabled({ timeout: 10_000 });
    await expect(toolbar).toBeVisible({ timeout: 10_000 });

    // Every selection-toolbar button must be at least 44x44 px
    const buttons = toolbar.getByRole('button');
    const count = await buttons.count();
    expect(count).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < count; i++) {
      const box = (await buttons.nth(i).boundingBox())!;
      expect(box.width, `toolbar button ${i} width`).toBeGreaterThanOrEqual(44);
      expect(box.height, `toolbar button ${i} height`).toBeGreaterThanOrEqual(44);
    }

    expect(errors).toEqual([]);
  });

  test('touch tap-to-attach marker on occupied pin-long snaps beam-7, hides PartToolbar while placing, and completes stable-tower build-02 (g1-2)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    await waitForWorkspace(page);

    const tray = page.getByTestId('parts-tray');
    const pinTile = tray.getByRole('button', { name: /긴 핀/ });
    const beamTile = tray.getByRole('button', { name: /짧은 막대/ });
    const toolbar = page.getByTestId('part-toolbar');
    await expect(pinTile).toBeEnabled({ timeout: 15_000 });
    await expect(beamTile).toBeEnabled();

    const progress = page.getByTestId('goal-progress');
    const bar = progress.getByRole('progressbar');
    await expect(progress).toContainText('0/4');
    await expect(progress).not.toContainText('완성했어요! 잘했어요.');

    // Wait for initial front-camera framing to settle (beam-9 centered at world [4, 0.5, 0], lift = 0.5)
    await page.waitForTimeout(800);
    const canvas = page.getByTestId('workspace').locator('canvas');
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

    // 0. Check PartToolbar hides when selecting an existing placed part then tapping a tray part
    const bottomCenter = projectFront(4, 0.5, 0);
    await page.touchscreen.tap(bottomCenter.x, bottomCenter.y);
    await expect(toolbar).toBeVisible({ timeout: 10_000 });

    // 1. Tap "긴 핀" from tray -> PartToolbar must hide immediately while placing
    await pinTile.tap();
    await expect(toolbar).toHaveCount(0);
    await page.waitForTimeout(250);

    // Tap bottom.hole-1 blue marker (world [0, 0.5, +0.5]) to snap pin-long into bottom.hole-1
    const hole1 = projectFront(0, 0.5, 0.5);
    await page.touchscreen.tap(hole1.x, hole1.y);
    await expect(bar).toHaveAttribute('aria-valuenow', '2', { timeout: 10_000 });
    await expect(progress).toContainText('2/4');
    // Newly placed pin-long is selected -> PartToolbar reappears
    await expect(toolbar).toBeVisible({ timeout: 10_000 });

    // 2. Tap "짧은 막대(구멍 7개)" from tray -> PartToolbar must hide again while placing
    await beamTile.tap();
    await expect(toolbar).toHaveCount(0);
    await page.waitForTimeout(300);

    // Capture screenshot showing the blue attach marker at the free axial slot (world [0, 0.5, -0.5]) before tapping
    const screenshotDir = 'docs/qa/stage2-screenshots';
    mkdirSync(screenshotDir, { recursive: true });
    await page.screenshot({ path: join(screenshotDir, 'build-02-marker-free-slot.png'), fullPage: false });

    // Tap directly on the blue attach marker at the first free slot (axialOffset = 1 -> world [0, 0.5, -0.5])
    const pinFreeSlotMarker = projectFront(0, 0.5, -0.5);
    await page.touchscreen.tap(pinFreeSlotMarker.x, pinFreeSlotMarker.y);

    // Expect snap to commit (no collision error) and step to show complete (4/4)
    await expect(progress).toContainText('완성했어요! 잘했어요.', { timeout: 10_000 });
    await expect(progress).toContainText('4/4');
    await expect(bar).toHaveAttribute('aria-valuenow', '4');
    await expect(page.getByText('다른 부품과 겹쳐요')).toHaveCount(0);
    await expect(toolbar).toBeVisible({ timeout: 10_000 });

    expect(errors).toEqual([]);
  });
});
