import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const APP_VERSION = (JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }).version;

async function wakeDock(page: Page) {
  await page.mouse.move(960, 540);
  await page.mouse.move(970, 540);
  await expect(page.getByTestId('control-dock')).toHaveAttribute('data-visible', 'true');
  await page.waitForTimeout(350);
}

async function seedPrefs(page: Page, overrides: Record<string, unknown> = {}) {
  await page.addInitScript((ov) => {
    const payload = {
      state: {
        fontScale: 100,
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
        ...ov,
      },
      version: 1,
    };
    window.localStorage.setItem('tw:prefs:v1', JSON.stringify(payload));
  }, overrides);
}

const SCENE_CLIP = { x: 480, y: 260, width: 960, height: 480 } as const;

async function waitCanvasSettled(page: Page): Promise<Buffer> {
  let prev = await page.screenshot({ clip: SCENE_CLIP });
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(200);
    const next = await page.screenshot({ clip: SCENE_CLIP });
    if (Buffer.compare(prev, next) === 0) return next;
    prev = next;
  }
  return prev;
}

test.describe('Stage 4 — Keys, Remote, Debounce & Repeat (§4)', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test('navigation keys: PageDown/PageUp, ArrowRight/ArrowLeft, Space, N/P, Home/End, 1–7', async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedPrefs(page);

    // gear-car-01 g5-6:
    // 1:intro, 2:observe-gears, 3:build-01, 4:build-02, ..., 10:exp-gear-pair, 11:explain, 12:quiz, 13:wrap
    await page.goto('./#/labs/making/lessons/gear-car-01/intro?band=g5-6&present=1');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true', { timeout: 20_000 });

    const waitDebounce = () => page.waitForTimeout(280);

    // PageDown -> step 2 (observe-gears)
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/\/observe-gears\?band=g5-6&present=1$/);
    await waitDebounce();

    // ArrowRight -> step 3 (build-01)
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/build-01\?band=g5-6&present=1$/);
    await waitDebounce();

    // Space -> step 4 (build-02)
    await page.keyboard.press('Space');
    await expect(page).toHaveURL(/\/build-02\?band=g5-6&present=1$/);
    await waitDebounce();

    // N -> step 5 (build-03)
    await page.keyboard.press('KeyN');
    await expect(page).toHaveURL(/\/build-03\?band=g5-6&present=1$/);
    await waitDebounce();

    // P -> step 4 (build-02)
    await page.keyboard.press('KeyP');
    await expect(page).toHaveURL(/\/build-02\?band=g5-6&present=1$/);
    await waitDebounce();

    // ArrowLeft -> step 3 (build-01)
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/\/build-01\?band=g5-6&present=1$/);
    await waitDebounce();

    // PageUp -> step 2 (observe-gears)
    await page.keyboard.press('PageUp');
    await expect(page).toHaveURL(/\/observe-gears\?band=g5-6&present=1$/);
    await waitDebounce();

    // End -> last step (wrap)
    await page.keyboard.press('End');
    await expect(page).toHaveURL(/\/wrap\?band=g5-6&present=1$/);
    await waitDebounce();

    // Home -> first step (intro)
    await page.keyboard.press('Home');
    await expect(page).toHaveURL(/\/intro\?band=g5-6&present=1$/);
    await waitDebounce();

    // 1–7 phase jump
    const phaseTargets: readonly [string, RegExp][] = [
      ['Digit2', /\/observe-gears\?/],
      ['Digit3', /\/build-01\?/],
      ['Digit4', /\/exp-gear-pair\?/],
      ['Digit5', /\/explain\?/],
      ['Digit6', /\/quiz\?/],
      ['Digit7', /\/wrap\?/],
      ['Digit1', /\/intro\?/],
    ];
    for (const [code, rx] of phaseTargets) {
      await page.keyboard.press(code);
      await expect(page, `Phase jump ${code}`).toHaveURL(rx);
      await waitDebounce();
    }

    expect(errors).toEqual([]);
  });

  test('250 ms debounce and e.repeat rules (ignored except zoom)', async ({ page }) => {
    test.setTimeout(60_000);
    await seedPrefs(page, { motion: 'full' });
    await page.goto('./#/labs/making/lessons/gear-car-01/intro?band=g5-6&present=1');
    await expect(page.getByTestId('player')).toBeVisible({ timeout: 20_000 });

    // Two PageDowns within 100ms must advance only ONE step (intro -> observe-gears)
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(50);
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(150);
    await expect(page).toHaveURL(/\/observe-gears\?band=g5-6&present=1$/);

    // Wait past debounce window, then send synthetic repeat=true PageDown -> must NOT advance
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', code: 'PageDown', repeat: true, bubbles: true, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', code: 'KeyB', repeat: true, bubbles: true, cancelable: true }));
    });
    await page.waitForTimeout(100);
    await expect(page).toHaveURL(/\/observe-gears\?band=g5-6&present=1$/);
    await expect(page.getByTestId('blank-screen')).toHaveCount(0);

    // On a 3D step with visible parts (build-02), zoom repeat IS allowed whereas Q orbit repeat is ignored
    await page.goto('./#/labs/making/lessons/gear-car-01/build-02?band=g5-6&present=1');
    const canvas = page.getByTestId('workspace').locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    const settled1 = await waitCanvasSettled(page);

    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', code: 'KeyQ', repeat: true, bubbles: true, cancelable: true }));
    });
    await page.waitForTimeout(350);
    const afterRepeatQ = await page.screenshot({ clip: SCENE_CLIP });
    expect(Buffer.compare(settled1, afterRepeatQ), 'e.repeat=true on Q must be ignored').toBe(0);

    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '-', code: 'Minus', repeat: true, bubbles: true, cancelable: true }));
    });
    await page.waitForTimeout(350);
    const afterRepeatZoom = await page.screenshot({ clip: SCENE_CLIP });
    expect(Buffer.compare(settled1, afterRepeatZoom), 'e.repeat=true on zoom (-) must be handled and re-render canvas').not.toBe(0);
  });

  test('overlay, mode, action, and side-panel keys: H, S, Enter, R, L, T, Shift+T, Z, B, ., F, F5, Shift+F5, Esc, \\, ?', async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedPrefs(page);

    // Start on assemble step build-02 (has 2 hints, supports S solution, R reset)
    await page.goto('./#/labs/making/lessons/gear-car-01/build-02?band=g5-6&present=1');
    await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(300);

    // H reveals hint card
    await page.keyboard.press('KeyH');
    await expect(page.getByTestId('hint-card')).toBeVisible();

    // S toggles solution ghost without errors
    await page.keyboard.press('KeyS');
    await page.waitForTimeout(150);

    // R opens confirm reset dialog; Esc closes it
    await page.keyboard.press('KeyR');
    const resetDialog = page.getByRole('dialog');
    await expect(resetDialog).toBeVisible();
    await expect(resetDialog).toContainText('처음 상태로 되돌릴까요?');
    await page.keyboard.press('Escape');
    await expect(resetDialog).toBeHidden();

    // T toggles timer panel; Shift+T starts and pauses timer
    await page.keyboard.press('KeyT');
    await expect(page.getByTestId('timer-panel')).toBeVisible();
    await page.keyboard.press('KeyT');
    await expect(page.getByTestId('timer-panel')).toBeHidden();

    await page.keyboard.press('Shift+KeyT');
    await expect(page.getByTestId('timer-badge')).toBeVisible();
    // Wait >1s so remaining ticks below durationSec, then pause with Shift+T
    await page.waitForTimeout(1150);
    await page.keyboard.press('Shift+KeyT');
    await expect(page.getByTestId('timer-badge')).toBeVisible();
    const pausedText = (await page.getByTestId('timer-badge').textContent())?.trim();
    await page.waitForTimeout(1150);
    expect((await page.getByTestId('timer-badge').textContent())?.trim(), 'Timer must stay paused after second Shift+T').toBe(pausedText);

    // Z toggles spotlight
    await page.keyboard.press('KeyZ');
    await expect(page.getByTestId('spotlight')).toBeVisible();
    await page.keyboard.press('KeyZ');
    await expect(page.getByTestId('spotlight')).toBeHidden();

    // B and . toggle blank screen
    await page.keyboard.press('KeyB');
    await expect(page.getByTestId('blank-screen')).toBeVisible();
    await page.keyboard.press('KeyB');
    await expect(page.getByTestId('blank-screen')).toBeHidden();

    await page.keyboard.press('Period');
    await expect(page.getByTestId('blank-screen')).toBeVisible();
    await page.keyboard.press('Period');
    await expect(page.getByTestId('blank-screen')).toBeHidden();

    // ? (Shift+Slash) opens shortcut help overlay; Esc closes it
    await page.keyboard.press('Shift+Slash');
    await expect(page.getByTestId('shortcut-table')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('shortcut-table')).toBeHidden();

    // Esc closes topmost overlay first: open timer panel (bottom), spotlight (middle), blank screen (top)
    await page.keyboard.press('KeyT');
    await expect(page.getByTestId('timer-panel')).toBeVisible();
    await page.keyboard.press('KeyZ');
    await expect(page.getByTestId('spotlight')).toBeVisible();
    await page.keyboard.press('KeyB');
    await expect(page.getByTestId('blank-screen')).toBeVisible();
    // Topmost visible overlay is blank-screen -> spotlight -> timer-panel
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('blank-screen'), 'Esc must close visually topmost overlay (blank-screen) first').toBeHidden();
    await expect(page.getByTestId('spotlight')).toBeVisible();
    await expect(page.getByTestId('timer-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('spotlight'), 'Second Esc must close spotlight before timer-panel').toBeHidden();
    await expect(page.getByTestId('timer-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('timer-panel')).toBeHidden();

    // Esc with no overlay open exits presentation mode
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'false');

    // \ toggles side panel in normal mode
    await expect(page.getByTestId('side-panel')).toBeVisible();
    await page.keyboard.press('Backslash');
    await expect(page.getByTestId('side-panel')).toHaveCount(0);
    await page.keyboard.press('Backslash');
    await expect(page.getByTestId('side-panel')).toBeVisible();

    // F, F5, Shift+F5 toggle presentation mode
    await page.keyboard.press('KeyF');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true');
    await page.keyboard.press('KeyF');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'false');

    await page.keyboard.press('F5');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'false');

    await page.keyboard.press('Shift+F5');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true');

    // Enter & S reveal quiz answer on quiz step
    await page.goto('./#/labs/making/lessons/gear-car-01/quiz?band=g5-6&present=1');
    await expect(page.getByTestId('quiz-question')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-testid="quiz-tile"][data-state="correct"]')).toHaveCount(1);
    await page.keyboard.press('KeyS');
    await expect(page.locator('[data-testid="quiz-tile"][data-state="correct"]')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('camera keys in presentation: Q/E orbit, +/- zoom, 0/C reset', async ({ page }) => {
    test.setTimeout(60_000);
    // Use default motion ('full') on build-02 (has visible 3D parts in scene)
    await seedPrefs(page, { motion: 'full' });
    await page.goto('./#/labs/making/lessons/gear-car-01/build-02?band=g5-6&present=1');
    const canvas = page.getByTestId('workspace').locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(700);

    const initial = await waitCanvasSettled(page);

    // Q rotates camera 45 deg
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(350);
    const afterQ = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(initial, afterQ), 'Q key must orbit camera and re-render canvas').not.toBe(0);

    // E rotates back 45 deg
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    const afterE = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(afterQ, afterE), 'E key must orbit camera back and re-render canvas').not.toBe(0);

    // - zooms out
    await page.keyboard.press('Minus');
    await page.waitForTimeout(350);
    const afterMinus = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(afterE, afterMinus), '- key must zoom out and re-render canvas').not.toBe(0);

    // Shift+- zooms out
    await page.keyboard.press('Shift+Minus');
    await page.waitForTimeout(350);
    const afterShiftMinus = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(afterMinus, afterShiftMinus), 'Shift+- must zoom out and re-render canvas').not.toBe(0);

    // + (Shift+Equal on standard keyboard) zooms in (camera is settled before pressing)
    await page.keyboard.press('Shift+Equal');
    await page.waitForTimeout(350);
    const afterShiftPlus = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(afterShiftMinus, afterShiftPlus), '+ (Shift+Equal) must zoom in and re-render canvas').not.toBe(0);

    // NumpadAdd zooms in
    await page.keyboard.press('NumpadAdd');
    await page.waitForTimeout(350);
    const afterNumpadAdd = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(afterShiftPlus, afterNumpadAdd), 'NumpadAdd must zoom in and re-render canvas').not.toBe(0);

    // NumpadSubtract zooms out
    await page.keyboard.press('NumpadSubtract');
    await page.waitForTimeout(350);
    const afterNumpadSub = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(afterNumpadAdd, afterNumpadSub), 'NumpadSubtract must zoom out and re-render canvas').not.toBe(0);

    // 0 resets camera
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(350);
    const moved = await waitCanvasSettled(page);
    await page.keyboard.press('Digit0');
    await page.waitForTimeout(350);
    const afterZero = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(moved, afterZero), '0 must reset camera and re-render canvas').not.toBe(0);

    // C resets camera
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    const moved2 = await waitCanvasSettled(page);
    await page.keyboard.press('KeyC');
    await page.waitForTimeout(350);
    const afterC = await waitCanvasSettled(page);
    expect.soft(Buffer.compare(moved2, afterC), 'C must reset camera and re-render canvas').not.toBe(0);
  });

  test('camera ops (keys, presets, focus) still re-render canvas with reducedMotion enabled (frameloop="demand")', async ({ page }) => {
    test.setTimeout(60_000);
    await seedPrefs(page, { motion: 'reduced' });
    await page.goto('./#/labs/making/lessons/gear-car-01/build-02?band=g5-6&present=1');
    const canvas = page.getByTestId('workspace').locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    const initial = await waitCanvasSettled(page);

    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(250);
    const afterQ = await page.screenshot({ clip: SCENE_CLIP });
    expect(Buffer.compare(initial, afterQ), 'Q key must re-render canvas with reducedMotion').not.toBe(0);

    await page.keyboard.press('Minus');
    await page.waitForTimeout(250);
    const afterZoom = await page.screenshot({ clip: SCENE_CLIP });
    expect(Buffer.compare(afterQ, afterZoom), '- zoom must re-render canvas with reducedMotion').not.toBe(0);

    await page.keyboard.press('Digit0');
    await page.waitForTimeout(250);
    const afterReset = await page.screenshot({ clip: SCENE_CLIP });
    expect(Buffer.compare(afterZoom, afterReset), '0 reset must re-render canvas with reducedMotion').not.toBe(0);

    // Camera preset ("위") and focus-on-step ("이번 단계 부품 보기")
    await wakeDock(page);
    await page.getByTestId('camera-menu-button').click();
    await page.getByTestId('camera-menu').getByRole('button', { name: '위', exact: true }).click();
    await page.waitForTimeout(250);
    const afterTop = await page.screenshot({ clip: SCENE_CLIP });
    expect(Buffer.compare(afterReset, afterTop), 'camera preset ("위") must re-render canvas with reducedMotion').not.toBe(0);

    // Zoom out, select a newly placed part, and click "이 부품 보기" (api.camera.focus) -> must re-render with reducedMotion
    const trayBtn = page.getByTestId('parts-tray').getByRole('button').first();
    await expect(trayBtn).toBeEnabled({ timeout: 15_000 });
    await trayBtn.focus();
    await page.keyboard.press('Enter');
    const wsBox = (await page.getByTestId('workspace').boundingBox())!;
    await page.mouse.click(wsBox.x + wsBox.width * 0.35, wsBox.y + wsBox.height * 0.45);
    const toolbar = page.getByTestId('part-toolbar');
    await expect(toolbar).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('Minus');
    await page.keyboard.press('Minus');
    await page.waitForTimeout(250);
    const zoomedOut = await page.screenshot({ clip: SCENE_CLIP });
    await toolbar.getByRole('button', { name: '이 부품 보기' }).click();
    await page.waitForTimeout(250);
    const afterFocus = await page.screenshot({ clip: SCENE_CLIP });
    expect(Buffer.compare(zoomedOut, afterFocus), 'focus-on-part ("이 부품 보기") must re-render canvas with reducedMotion').not.toBe(0);
  });

  test('compact SimControls in presentation (3+ trials): A/B/C/D buttons keep accessible names and show selected trial name', async ({ page }) => {
    test.setTimeout(60_000);
    await seedPrefs(page, { fontScale: 150 });
    await page.goto('./#/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6&present=1');
    await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('html')).toHaveAttribute('data-scale', '150');

    const simControls = page.getByTestId('sim-controls');
    await expect(simControls).toBeVisible();
    const trialGroup = simControls.getByRole('group', { name: '실험 고르기' });
    const trialName = simControls.getByTestId('trial-name');
    await expect(trialName).toBeVisible();

    const expected = [
      { letter: 'A', full: 'A: 24톱니 → 24톱니' },
      { letter: 'B', full: 'B: 40톱니 → 8톱니' },
      { letter: 'C', full: 'C: 8톱니 → 40톱니' },
      { letter: 'D', full: 'D: 가운데 톱니바퀴 넣기' },
    ] as const;

    // Verify compact letter text and full accessible name (aria-label) on all 4 buttons
    const btns = trialGroup.getByRole('button');
    await expect(btns).toHaveCount(4);
    for (let i = 0; i < expected.length; i++) {
      await expect(btns.nth(i)).toHaveText(expected[i]!.letter);
      await expect(trialGroup.getByRole('button', { name: expected[i]!.full, exact: true })).toBeVisible();
    }

    // Initially A is selected and its full name is visible
    await expect(trialName).toHaveText(expected[0].full);
    await expect(trialGroup.getByRole('button', { name: expected[0].full, exact: true })).toHaveAttribute('aria-pressed', 'true');

    // Click B, C, D, then A and verify visible trial-name + aria-pressed update
    for (const tr of [expected[1], expected[2], expected[3], expected[0]]) {
      const btn = trialGroup.getByRole('button', { name: tr.full, exact: true });
      await btn.click();
      await expect(btn).toHaveAttribute('aria-pressed', 'true');
      await expect(trialName).toHaveText(tr.full);
    }

    // Confirm SimControls bar stays compact above the 3D scene center at 150% scale
    const simBox = (await simControls.boundingBox())!;
    const simBottom = simBox.y + simBox.height;
    expect(simBottom, `SimControls bottom (${simBottom.toFixed(0)}px) must not occlude central 3D car region`).toBeLessThan(360);
  });

  test('keys do nothing while focused in inputs', async ({ page }) => {
    await seedPrefs(page);
    // Normal mode experiment step has record table <input> and <select>
    await page.goto('./#/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6');
    const recordTable = page.getByTestId('record-table');
    await expect(recordTable).toBeVisible({ timeout: 20_000 });
    const input = recordTable.locator('input[type="number"]').first();
    await expect(input).toBeVisible();
    await input.focus();

    await page.keyboard.press('KeyB');
    await page.keyboard.press('KeyN');
    await page.keyboard.press('KeyL');
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(150);

    await expect(page).toHaveURL(/\/exp-gear-pair\?band=g5-6$/);
    await expect(page.getByTestId('blank-screen')).toHaveCount(0);
    await expect(page.getByTestId('lock-badge')).toHaveCount(0);
  });
});

test.describe('Stage 4 — Full Presentation Flow (gear-car-01 g5-6)', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test('walk all 13 steps in presentation mode checking caption, dock auto-hide, hints, solution, reset, camera, timer, quiz', async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedPrefs(page);

    const steps = [
      { id: 'intro', kind: 'intro' },
      { id: 'observe-gears', kind: 'observe' },
      { id: 'build-01', kind: 'assemble' },
      { id: 'build-02', kind: 'assemble' },
      { id: 'build-03', kind: 'assemble' },
      { id: 'build-04', kind: 'assemble' },
      { id: 'build-05', kind: 'assemble' },
      { id: 'build-06', kind: 'assemble' },
      { id: 'build-07', kind: 'assemble' },
      { id: 'exp-gear-pair', kind: 'experiment' },
      { id: 'explain', kind: 'explain' },
      { id: 'quiz', kind: 'quiz' },
      { id: 'wrap', kind: 'wrapUp' },
    ] as const;

    await page.goto('./#/labs/making/lessons/gear-car-01/intro?band=g5-6&present=1');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true', { timeout: 20_000 });

    // Check ControlDock auto-hides after 3s idle and reappears on pointer move
    const dock = page.getByTestId('control-dock');
    await expect(dock).toHaveAttribute('data-visible', 'true');
    await page.waitForTimeout(3300);
    await expect(dock, 'ControlDock must auto-hide after 3s idle').toHaveAttribute('data-visible', 'false');
    await page.mouse.move(960, 540);
    await expect(dock, 'ControlDock must reappear on pointer move').toHaveAttribute('data-visible', 'true');

    // Also test reappear on keypress
    await page.waitForTimeout(3300);
    await expect(dock).toHaveAttribute('data-visible', 'false');
    await page.keyboard.press('Shift');
    await expect(dock, 'ControlDock must reappear on keypress').toHaveAttribute('data-visible', 'true');

    for (let i = 0; i < steps.length; i++) {
      const s = steps[i]!;
      await expect(page, `Step ${i + 1} (${s.id})`).toHaveURL(new RegExp(`/${s.id}\\?band=g5-6&present=1$`), { timeout: 15_000 });
      await expect(page.getByTestId('phase-chip')).toContainText(`${i + 1}/13`);

      if (s.kind === 'assemble' || s.kind === 'experiment') {
        const canvas = page.getByTestId('workspace').locator('canvas');
        await expect(canvas).toBeVisible({ timeout: 20_000 });
        const captionP = page.getByTestId('caption').locator('p');
        await expect(captionP).toBeVisible();
        const captionFs = await captionP.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
        expect(captionFs, `${s.id} caption >= 40px`).toBeGreaterThanOrEqual(40);
      } else {
        await expect(page.locator('#step-title')).toBeVisible();
      }

      if (s.id === 'build-02') {
        // Hint reveal
        await page.keyboard.press('KeyH');
        await expect(page.getByTestId('hint-card')).toBeVisible();

        // Solution ghost + Reset confirm
        await page.keyboard.press('KeyS');
        await page.waitForTimeout(150);
        await page.keyboard.press('KeyR');
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await dialog.getByRole('button', { name: '확인' }).click();
        await expect(dialog).toBeHidden();

        // Camera popover: 6 presets + "이번 단계 부품 보기"
        await wakeDock(page);
        const camBtn = page.getByTestId('camera-menu-button');
        await camBtn.click();
        const camMenu = page.getByTestId('camera-menu');
        await expect(camMenu).toBeVisible();
        for (const presetLabel of ['전체', '앞', '왼쪽', '오른쪽', '뒤', '위']) {
          await expect(camMenu.getByRole('button', { name: presetLabel, exact: true })).toBeVisible();
        }
        await camMenu.getByRole('button', { name: '앞', exact: true }).click();
        await expect(camMenu).toBeHidden();

        await wakeDock(page);
        await camBtn.click();
        await expect(page.getByTestId('camera-focus-step')).toBeVisible();
        await page.getByTestId('camera-focus-step').click();
        await expect(camMenu).toBeHidden();

        // Place a part from tray to bring up PartToolbar and test "이 부품 보기"
        const trayBtn = page.getByTestId('parts-tray').getByRole('button').first();
        await expect(trayBtn).toBeEnabled({ timeout: 15_000 });
        await trayBtn.focus();
        await page.keyboard.press('Enter');
        const box = await page.getByTestId('workspace').boundingBox();
        if (box) {
          await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.52);
          await page.mouse.down();
          await page.mouse.up();
          await page.waitForTimeout(300);
        }
        const toolbar = page.getByTestId('part-toolbar');
        if ((await toolbar.count()) > 0) {
          const focusPartBtn = toolbar.getByRole('button', { name: '이 부품 보기' });
          await expect(focusPartBtn).toBeVisible();
          await focusPartBtn.click();
        }
      }

      if (s.kind === 'experiment') {
        const simControls = page.getByTestId('sim-controls');
        await expect(simControls).toBeVisible();
        const runBtn = simControls.getByRole('button', { name: '실행' });
        await expect(runBtn).toBeEnabled({ timeout: 15_000 });
        await runBtn.click();
        await page.waitForTimeout(350);
      }

      if (s.kind === 'quiz') {
        for (let q = 0; q < 5; q++) {
          await page.keyboard.press(q % 2 === 0 ? 'KeyS' : 'Enter');
          await expect(page.locator('[data-testid="quiz-tile"][data-state="correct"]').first()).toBeVisible();
          await expect(page.getByTestId('player').getByRole('status')).toBeVisible();
          if (q < 4) {
            await page.waitForTimeout(280);
            await page.keyboard.press('PageDown');
          }
        }
      }

      if (i < steps.length - 1) {
        await page.waitForTimeout(280);
        await page.keyboard.press('PageDown');
      }
    }

    // Timer counts down to TimeUpOverlay
    await page.evaluate(() => {
      window.sessionStorage.setItem(
        'tw:session:v1',
        JSON.stringify({
          state: {
            lessons: {},
            locked: false,
            timer: { durationSec: 60, endsAt: Date.now() + 700, remainingSec: 60 },
          },
          version: 1,
        }),
      );
    });
    await page.reload();
    await expect(page.getByTestId('time-up')).toBeVisible({ timeout: 5_000 });
    await page.getByTestId('time-up').click();
    await expect(page.getByTestId('time-up')).toBeHidden();

    expect(errors).toEqual([]);
  });
});

test.describe('Stage 4 — Student Mode Lock & Unlock (§4.1)', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test('lock with L blocks controls, nav keys, Back shows "선생님께 말씀하세요", beforeunload guarded; 2s long-press unlocks (short press does not)', async ({ page }) => {
    test.setTimeout(60_000);
    await seedPrefs(page);

    // Visit step 1 then step 2 so browser history has a Back entry
    await page.goto('./#/labs/making/lessons/gear-car-01/intro?band=g5-6&present=1');
    await expect(page.getByTestId('player')).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/\/observe-gears\?band=g5-6&present=1$/);

    // Lock with L
    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toBeVisible();
    await expect(page.getByTestId('teacher-controls')).toHaveCount(0);

    // Navigation & teacher keys are blocked
    for (const code of ['ArrowRight', 'PageDown', 'PageUp', 'Space', 'KeyN', 'KeyP', 'KeyH', 'KeyS', 'KeyR', 'KeyT', 'KeyZ', 'KeyB', 'Digit1', 'Shift+Slash']) {
      await page.keyboard.press(code);
    }
    await page.waitForTimeout(200);
    await expect(page).toHaveURL(/\/observe-gears\?band=g5-6&present=1$/);
    await expect(page.getByTestId('blank-screen')).toHaveCount(0);
    await expect(page.getByTestId('timer-panel')).toHaveCount(0);
    await expect(page.getByTestId('shortcut-table')).toHaveCount(0);

    // beforeunload guard prevents default
    const beforeUnloadBlocked = await page.evaluate(() => {
      const ev = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    expect(beforeUnloadBlocked, 'beforeunload must be prevented while locked').toBe(true);

    // Browser Back is intercepted and shows "선생님께 말씀하세요"
    await page.evaluate(() => window.history.back());
    await expect(page.getByText('선생님께 말씀하세요')).toBeVisible({ timeout: 5_000 });
    await expect(page).toHaveURL(/\/observe-gears\?band=g5-6&present=1$/);

    // Short press (~700ms) on LockBadge must NOT unlock
    const badge = page.getByTestId('lock-badge');
    const box = await badge.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await expect(badge, 'Short press must not unlock').toBeVisible();

    // 2s long-press unlocks
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(2250);
    await page.mouse.up();
    await expect(badge).toHaveCount(0);
    await expect(page.getByTestId('teacher-controls')).toBeVisible();
  });

  test('PIN unlock: configure PIN in settings, wrong PIN keeps lock, right PIN unlocks', async ({ page }) => {
    test.setTimeout(60_000);
    await seedPrefs(page);

    await page.goto('./#/settings');
    await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
    // Verify shortcuts table and version number exist in settings
    await expect(page.getByTestId('shortcut-table')).toBeVisible();
    await expect(page.getByText(`버전 ${APP_VERSION}`)).toBeVisible();

    await page.getByRole('button', { name: 'PIN 4자리' }).click();
    await page.getByTestId('settings-pin').fill('2468');
    await page.getByRole('button', { name: 'PIN 저장' }).click();
    await expect(page.getByText('PIN을 저장했어요.')).toBeVisible();

    // Navigate to player and lock with L
    await page.goto('./#/labs/making/lessons/gear-car-01/intro?band=g5-6&present=1');
    await expect(page.getByTestId('player')).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toBeVisible();

    // Tap lock badge -> opens PIN dialog
    await page.getByTestId('lock-badge').click();
    const pinInput = page.getByTestId('pin-input');
    await expect(pinInput).toBeVisible();

    // Wrong PIN keeps lock
    await pinInput.fill('9999');
    await page.getByRole('button', { name: '풀기' }).click();
    await expect(page.getByText('PIN이 맞지 않아요. 다시 입력해요.')).toBeVisible();
    await expect(page.getByTestId('lock-badge')).toBeVisible();

    // Right PIN unlocks
    await pinInput.fill('2468');
    await page.getByRole('button', { name: '풀기' }).click();
    await expect(page.getByTestId('lock-badge')).toHaveCount(0);
    await expect(page.getByTestId('teacher-controls')).toBeVisible();
  });
});

test.describe('Stage 4 — Persistence, Resume Offer, Corrupt Storage & Clear All', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test('font scale & high contrast persist across reload', async ({ page }) => {
    await page.goto('./#/settings');
    await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();

    await page.getByRole('button', { name: '150%' }).click();
    await page.getByRole('group', { name: '고대비 (프로젝터용)' }).getByRole('button', { name: '켜기' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-scale', '150');
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-scale', '150');
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await expect(page.getByRole('button', { name: '150%' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('group', { name: '고대비 (프로젝터용)' }).getByRole('button', { name: '켜기' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('step 6 + band g3-4 + trial selected -> reload -> resume offer (no auto-jump) -> accept restores step, band, trial -> clear all wipes positions', async ({ page }) => {
    test.setTimeout(90_000);
    // seesaw-01 g3-4 step 6 is exp-balance (3 trials)
    await page.goto('./#/labs/making/lessons/seesaw-01/exp-balance?band=g3-4');
    await expect(page.getByTestId('sim-controls')).toBeVisible({ timeout: 20_000 });

    const trialGroup = page.getByTestId('sim-controls').getByRole('group', { name: '실험 고르기' });
    const secondTrialBtn = trialGroup.getByRole('button').nth(1);
    const secondTrialName = (await secondTrialBtn.textContent())?.trim() ?? '';
    expect(secondTrialName.length).toBeGreaterThan(0);
    await secondTrialBtn.click();
    await expect(secondTrialBtn).toHaveAttribute('aria-pressed', 'true');

    // Clear sessionStorage to simulate a fresh browser session while keeping localStorage
    await page.evaluate(() => window.sessionStorage.clear());

    // Open lesson at step 1 (default/different band) -> must NOT auto-jump, must show "이어서 하기" offer
    await page.goto('./#/labs/making/lessons/seesaw-01/intro');
    await expect(page.getByTestId('player')).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(300);
    await expect(page, 'Must stay on step 1 without auto-jumping').toHaveURL(/\/seesaw-01\/intro/);

    const banner = page.getByTestId('resume-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('6단계');

    // Accept "이어서 하기" -> restores step 6, band g3-4, and selected trial
    await banner.getByRole('button', { name: '이어서 하기' }).click();
    await expect(page).toHaveURL(/\/seesaw-01\/exp-balance\?band=g3-4$/);
    await expect(page.getByTestId('sim-controls')).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByTestId('sim-controls').getByRole('group', { name: '실험 고르기' }).getByRole('button', { name: secondTrialName, exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Clear all data in settings -> stored positions gone
    await page.goto('./#/settings');
    await page.getByRole('button', { name: '저장된 위치와 설정 지우기' }).click();
    const confirm = page.getByRole('dialog');
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: '확인' }).click();
    await expect(page.getByText('지웠어요.')).toBeVisible();

    const storedAfterClear = await page.evaluate(() => {
      const raw = window.localStorage.getItem('tw:prefs:v1');
      return raw ? (JSON.parse(raw) as { state?: { positions?: Record<string, unknown> } }).state?.positions : null;
    });
    expect(storedAfterClear).toEqual({});

    await page.goto('./#/');
    await expect(page.getByText('이어서 하기')).toHaveCount(0);
  });

  test('corrupt localStorage (bad JSON, then valid JSON with bad fields) hydrates safely', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // 1. Invalid JSON
    await page.goto('./#/settings');
    await page.evaluate(() => {
      window.localStorage.setItem('tw:prefs:v1', '{not valid json!!!');
    });
    await page.reload();
    await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-scale', '100');
    await expect(page.locator('html')).not.toHaveAttribute('data-contrast', 'high');

    // 2. Valid JSON with mix of valid and invalid fields
    await page.evaluate(() => {
      window.localStorage.setItem(
        'tw:prefs:v1',
        JSON.stringify({
          state: {
            fontScale: 125, // valid -> keep
            highContrast: 'yes-please', // invalid -> drop (default false)
            quality: 'ultra-8k', // invalid -> drop (default auto)
            sound: true, // valid -> keep
            unlockMethod: 'biometric', // invalid -> drop (default longPress)
            unlockPin: 'abcd', // invalid -> drop (default null)
            positions: {
              'making/gear-car-01': {
                labId: 'making',
                lessonSlug: 'gear-car-01',
                stepId: 'build-02',
                stepNumber: 4,
                band: 'g5-6',
                at: Date.now(),
              },
              'making/corrupt': {
                labId: '',
                stepNumber: -5,
                band: 'invalid-band',
              },
            },
          },
          version: 1,
        }),
      );
    });
    await page.reload();
    await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
    // Valid fields kept
    await expect(page.locator('html')).toHaveAttribute('data-scale', '125');
    await expect(page.getByRole('group', { name: '효과음' }).getByRole('button', { name: '켜기' })).toHaveAttribute('aria-pressed', 'true');
    // Corrupt fields defaulted
    await expect(page.locator('html')).not.toHaveAttribute('data-contrast', 'high');
    await expect(page.getByRole('group', { name: '3D 품질' }).getByRole('button', { name: '자동' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('group', { name: '푸는 방법' }).getByRole('button', { name: '2초 길게 누르기' })).toHaveAttribute('aria-pressed', 'true');

    // Valid position kept, corrupt position dropped
    await page.goto('./#/');
    await expect(page.getByText('이어서 하기')).toBeVisible();
    await expect(page.getByText('4단계')).toBeVisible();

    expect(errors).toEqual([]);
  });
});

test.describe('Stage 4 — 3D Quality Badge & Overrides (#/dev/workspace?perf=60)', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test('auto resolves and ?quality=low / ?quality=high force resolved level', async ({ page, browserName }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // Auto mode: Chromium SwiftShader (< 10 fps) drops to low @<fps>; headless WebKit/Firefox GL
    // run faster (~60–110 fps) so auto legitimately resolves to high or low @<fps>.
    await page.goto('./#/dev/workspace?perf=60');
    const badge = page.getByTestId('perf-fps');
    await expect(badge).toBeVisible({ timeout: 20_000 });
    await expect(badge).toContainText('parts 60');
    const expectedAuto = browserName === 'chromium' ? /low @\d+/ : /(high|low) @\d+/;
    await expect(badge).toContainText(expectedAuto, { timeout: 10_000 });
    const autoText = (await badge.textContent())?.trim() ?? '';

    // Direct hashchange (no unmount via #/): WorkspaceDemo must re-read ?quality= on hashchange
    await page.evaluate(() => {
      window.location.hash = '#/dev/workspace?perf=60&quality=high';
    });
    await expect(badge).toContainText('high', { timeout: 10_000 });
    const highText = (await badge.textContent())?.trim() ?? '';
    expect(highText).toContain('high');

    await page.evaluate(() => {
      window.location.hash = '#/dev/workspace?perf=60&quality=low';
    });
    await expect(badge).toContainText('low', { timeout: 10_000 });
    const lowText = (await badge.textContent())?.trim() ?? '';
    expect(lowText).toContain('low');

    // Attach measured SwiftShader info to test annotations for QA report
    test.info().annotations.push(
      { type: 'quality-auto', description: autoText },
      { type: 'quality-low', description: lowText },
      { type: 'quality-high', description: highText },
    );

    expect(errors).toEqual([]);
  });
});
