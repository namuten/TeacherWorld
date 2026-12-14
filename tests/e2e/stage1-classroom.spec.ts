import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

// The e2e build includes drafts (VITE_INCLUDE_DRAFTS), so a planned lab card shows 「곧 만나요」 only
// while the lab has no content at all (derived from content/labs, like stage6-qa's manifest).
const PLANNED_LAB_IDS = ['making', 'insect', 'plant', 'animal'] as const;
const COMING_SOON_LAB_COUNT = PLANNED_LAB_IDS.filter((id) => !existsSync(join(process.cwd(), 'content/labs', id, 'lab.json'))).length;

const NAV_WAIT_MS = 300; // exceeds NAV_DEBOUNCE_MS (250ms) in use-player-controls.ts

test.describe('Stage 1 Classroom Foundation', () => {
  test('navigation: home -> Making -> grade filter -> overview -> player first step', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'SciencePlay Lab' })).toBeVisible();

    // Making and Insect labs enabled; labs without content are disabled with "곧 만나요"
    const makingLink = page.getByRole('link', { name: '만들기 실험실' });
    await expect(makingLink).toBeVisible();
    const insectLink = page.getByRole('link', { name: '곤충 실험실' });
    await expect(insectLink).toBeVisible();
    await expect(insectLink).toHaveAttribute('href', /#\/labs\/insect$/);
    await expect(page.locator('[aria-disabled="true"]')).toHaveCount(COMING_SOON_LAB_COUNT);
    await expect(page.getByText('곧 만나요')).toHaveCount(COMING_SOON_LAB_COUNT);

    // Home -> Making lesson list
    await makingLink.click();
    await expect(page).toHaveURL(/#\/labs\/making$/);
    await expect(page.getByRole('heading', { name: '만들기 실험실' })).toBeVisible();

    // Grade 1 filter shows stable-tower-01 only
    await page.getByRole('button', { name: '1학년' }).click();
    await expect(page).toHaveURL(/#\/labs\/making\?grade=1$/);
    await expect(page.getByRole('heading', { name: '흔들흔들 네모, 튼튼한 세모' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '톱니바퀴 자동차' })).toHaveCount(0);

    // Grade 5 filter shows gear-car-01 only
    await page.getByRole('button', { name: '5학년' }).click();
    await expect(page).toHaveURL(/#\/labs\/making\?grade=5$/);
    await expect(page.getByRole('heading', { name: '톱니바퀴 자동차' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '흔들흔들 네모, 튼튼한 세모' })).toHaveCount(0);

    // Lesson list -> overview
    await page.getByRole('link', { name: /톱니바퀴 자동차/ }).click();
    await expect(page).toHaveURL(/#\/labs\/making\/lessons\/gear-car-01\?band=g5-6$/);
    await expect(page.getByRole('heading', { name: '톱니바퀴 자동차' })).toBeVisible();
    await expect(page.getByText('학습 목표')).toBeVisible();

    // Overview -> player first step
    await page.getByRole('link', { name: '수업 시작' }).click();
    await expect(page).toHaveURL(/#\/labs\/making\/lessons\/gear-car-01\/intro\?band=g5-6$/);
    await expect(page.getByTestId('player')).toBeVisible();
    await expect(page.getByRole('heading', { name: '페달 한 바퀴의 비밀' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('deep link loads specific step and unknown stepId redirects to first step', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // Direct deep link to a mid-lesson step
    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    await expect(page).toHaveURL(/#\/labs\/making\/lessons\/stable-tower-01\/build-02\?band=g1-2$/);
    await expect(page.getByRole('heading', { name: '왼쪽 막대 잇기' })).toBeVisible();

    // Unknown stepId redirects to first step (intro)
    await page.goto('./#/labs/making/lessons/stable-tower-01/nonexistent-step?band=g1-2');
    await expect(page).toHaveURL(/#\/labs\/making\/lessons\/stable-tower-01\/intro\?band=g1-2$/);
    await expect(page.getByRole('heading', { name: '튼튼한 모양을 찾아라' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('keyboard shortcuts: Arrow/PageUp/PageDown, H hint, F presentation, L student lock', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/intro?band=g1-2');
    await expect(page.getByRole('heading', { name: '튼튼한 모양을 찾아라' })).toBeVisible();

    // ArrowRight -> observe-parts
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/stable-tower-01\/observe-parts\?band=g1-2$/);

    // PageDown -> build-01
    await page.waitForTimeout(NAV_WAIT_MS);
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/\/stable-tower-01\/build-01\?band=g1-2$/);

    // ArrowLeft -> observe-parts
    await page.waitForTimeout(NAV_WAIT_MS);
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/\/stable-tower-01\/observe-parts\?band=g1-2$/);

    // PageUp -> intro
    await page.waitForTimeout(NAV_WAIT_MS);
    await page.keyboard.press('PageUp');
    await expect(page).toHaveURL(/\/stable-tower-01\/intro\?band=g1-2$/);

    // Navigate to build-02 (has 2 hints) and reveal hint with H
    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    await expect(page.getByTestId('side-panel')).toBeVisible();
    await page.keyboard.press('KeyH');
    const hintList = page.getByTestId('hint-list');
    await expect(hintList).toBeVisible();
    await expect(hintList.getByText('막대 끝 구멍끼리 겹쳐요.')).toBeVisible();

    // F toggles presentation mode (?present=1) and back
    await page.keyboard.press('KeyF');
    await expect(page).toHaveURL(/\/stable-tower-01\/build-02\?band=g1-2&present=1$/);
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true');

    await page.keyboard.press('KeyF');
    await expect(page).toHaveURL(/\/stable-tower-01\/build-02\?band=g1-2$/);
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'false');

    // L engages student mode and blocks step navigation keys
    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toBeVisible();
    await expect(page.getByTestId('teacher-controls')).toHaveCount(0);

    await page.waitForTimeout(NAV_WAIT_MS);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(NAV_WAIT_MS);
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/\/stable-tower-01\/build-02\?band=g1-2$/);

    // Unlock with L and confirm navigation works again
    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('teacher-controls')).toBeVisible();
    await page.waitForTimeout(NAV_WAIT_MS);
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/stable-tower-01\/build-03\?band=g1-2$/);

    expect(errors).toEqual([]);
  });

  test('assemble and experiment steps mount 3D workspace without page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-01?band=g1-2');
    const workspace = page.getByTestId('workspace');
    await expect(workspace).toBeVisible({ timeout: 15_000 });
    await expect(workspace.locator('canvas')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('workspace-fallback')).toHaveCount(0);

    // Experiment step also mounts workspace in view-only mode
    await page.goto('./#/labs/making/lessons/gear-car-01/exp-gear-pair?band=g5-6');
    const expWorkspace = page.getByTestId('workspace');
    await expect(expWorkspace).toBeVisible({ timeout: 15_000 });
    await expect(expWorkspace).toHaveAttribute('data-interaction', 'view-only');
    await expect(expWorkspace.locator('canvas')).toBeVisible({ timeout: 15_000 });

    expect(errors).toEqual([]);
  });

  test('all non-3D step kinds render real exemplar content without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // intro
    await page.goto('./#/labs/making/lessons/stable-tower-01/intro?band=g1-2');
    await expect(page.getByText('어떻게 하면 네모 틀이 찌그러지지 않을까요?')).toBeVisible();

    // observe
    await page.goto('./#/labs/making/lessons/stable-tower-01/observe-parts?band=g1-2');
    await expect(page.getByRole('heading', { name: '부품 살펴보기' })).toBeVisible();
    await expect(page.getByText('네모 틀과 세모가 들어간 틀 중에서 어느 것이 더 튼튼할까요?')).toBeVisible();

    // explain
    await page.goto('./#/labs/making/lessons/stable-tower-01/explain?band=g3-4');
    await expect(page.getByRole('heading', { name: '왜 세모가 튼튼할까요?' })).toBeVisible();
    await expect(page.getByText('대각선', { exact: true })).toBeVisible();

    // quiz + teacher answer reveal via S
    await page.goto('./#/labs/making/lessons/gear-car-01/quiz?band=g5-6');
    await expect(page.getByText('40톱니 바퀴로 8톱니 바퀴를 돌렸어요.')).toBeVisible();
    await page.keyboard.press('KeyS');
    await expect(page.getByText('맞아요! 실험에서 크랭크 1바퀴에 바퀴가 5바퀴나 돌았어요.')).toBeVisible();

    // wrapUp
    await page.goto('./#/labs/making/lessons/stable-tower-01/wrap?band=g1-2');
    await expect(page.getByRole('heading', { name: '오늘 알게 된 것' })).toBeVisible();
    await expect(page.getByText('정리 정돈해요')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('PhaseStepper at 1180x820 keeps active step dot fully inside visible stepper box on 13-step lesson', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1180, height: 820 });

    for (const stepId of ['quiz', 'wrap', 'build-07'] as const) {
      await page.goto(`./#/labs/making/lessons/gear-car-01/${stepId}?band=g5-6`);
      const stepper = page.getByTestId('phase-stepper');
      const activeStep = stepper.locator('[aria-current="step"]');
      await expect(stepper).toBeVisible();
      await expect(activeStep).toBeVisible();

      const stepperBox = await stepper.boundingBox();
      const activeBox = await activeStep.boundingBox();
      const dotBox = await activeStep.locator('span').boundingBox();
      expect(stepperBox).not.toBeNull();
      expect(activeBox).not.toBeNull();
      expect(dotBox).not.toBeNull();

      // Active step button and its dot must be fully inside the stepper's visible viewport
      expect(activeBox!.x).toBeGreaterThanOrEqual(stepperBox!.x - 1);
      expect(activeBox!.x + activeBox!.width).toBeLessThanOrEqual(stepperBox!.x + stepperBox!.width + 1);
      expect(dotBox!.x).toBeGreaterThanOrEqual(stepperBox!.x);
      expect(dotBox!.x + dotBox!.width).toBeLessThanOrEqual(stepperBox!.x + stepperBox!.width);
    }

    // Below 1280px, inactive phases collapse to 1 dot each (7 visible buttons on quiz: 6 collapsed phases + 1 quiz step)
    await page.goto('./#/labs/making/lessons/gear-car-01/quiz?band=g5-6');
    const visibleButtons = await page
      .getByTestId('phase-stepper')
      .locator('button')
      .evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== 'none').length);
    expect(visibleButtons).toBe(7);

    expect(errors).toEqual([]);
  });

  test('student mode lock hides TopBar navigation, disables stepper, and hides teacher tab and hint reveal', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/labs/making/lessons/stable-tower-01/build-02?band=g1-2');
    const header = page.locator('header[data-locked]');
    await expect(header).toHaveAttribute('data-locked', 'false');

    // Pre-check unlocked controls exist
    await expect(page.getByRole('link', { name: '레슨 소개로' })).toBeVisible();
    await expect(page.getByRole('group', { name: '수준' })).toBeVisible();
    await expect(page.getByRole('button', { name: /단축키/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /발표 모드/ })).toBeVisible();
    await expect(page.getByRole('link', { name: '설정' })).toBeVisible();
    await expect(page.getByRole('tab', { name: '교사용' })).toBeVisible();

    // Select teacher tab before locking to verify lock switches away from it
    await page.getByRole('tab', { name: '교사용' }).click();
    await expect(page.getByRole('tab', { name: '교사용' })).toHaveAttribute('aria-selected', 'true');

    // Lock student mode
    await page.keyboard.press('KeyL');
    await expect(header).toHaveAttribute('data-locked', 'true');
    await expect(page.getByTestId('lock-badge')).toBeVisible();

    // TopBar navigation/settings controls hidden
    await expect(page.getByRole('link', { name: '레슨 소개로' })).toHaveCount(0);
    await expect(page.getByRole('group', { name: '수준' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /단축키/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /발표 모드/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: '설정' })).toHaveCount(0);

    // PhaseStepper buttons are all disabled while locked
    const stepperButtons = page.getByTestId('phase-stepper').locator('button');
    const btnCount = await stepperButtons.count();
    expect(btnCount).toBeGreaterThan(0);
    for (let i = 0; i < btnCount; i++) {
      await expect(stepperButtons.nth(i)).toBeDisabled();
    }

    // SidePanel hides 교사용 tab and hint reveal button
    await expect(page.getByRole('tab', { name: '교사용' })).toHaveCount(0);
    await page.getByRole('tab', { name: /힌트/ }).click();
    await expect(page.getByRole('tabpanel').getByRole('button', { name: /힌트/ })).toHaveCount(0);

    // Unlock restores TopBar, stepper, teacher tab, and hint reveal
    await page.keyboard.press('KeyL');
    await expect(header).toHaveAttribute('data-locked', 'false');
    await expect(page.getByRole('link', { name: '설정' })).toBeVisible();
    await expect(page.getByRole('tab', { name: '교사용' })).toBeVisible();
    await expect(page.getByRole('tabpanel').getByRole('button', { name: /힌트 1\/2/ })).toBeVisible();
    await expect(stepperButtons.first()).toBeEnabled();

    expect(errors).toEqual([]);
  });
});
