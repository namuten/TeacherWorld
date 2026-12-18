import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * Draft lesson making/toy-motorcycle-01: every band steps through all 18 steps without page errors;
 * on each assemble step the 조립 시연 completes the goal. (Production exclusion is a unit test:
 * src/content-loader/toy-motorcycle-production.test.ts.)
 */
type Band = 'g1-2' | 'g3-4' | 'g5-6';
const ERROR_TITLES = ['문제가 생겼어요', '페이지를 찾을 수 없어요', '3D 작업 공간을 불러오지 못했어요'] as const;
interface StepDef {
  id: string;
  kind: string;
  bands?: Band[];
  items?: { bands?: Band[] }[];
  subject?: { type: string };
}
const lesson = JSON.parse(
  readFileSync(join(process.cwd(), 'content/labs/making/toy-motorcycle-01.json'), 'utf8'),
) as { gradeBands: Band[]; steps: StepDef[] };

test('toy-motorcycle-01 has 18 steps and all three bands', () => {
  expect(lesson.steps).toHaveLength(18);
  expect(lesson.gradeBands).toEqual(['g1-2', 'g3-4', 'g5-6']);
});

test.describe('making/toy-motorcycle-01', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  for (const band of ['g1-2', 'g3-4', 'g5-6'] as const) {
    test(`steps through every step @ ${band}`, async ({ page }) => {
      test.setTimeout(180_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const steps = lesson.steps.filter((s) => !s.bands || s.bands.includes(band));

      await page.goto(`./#/labs/making/lessons/toy-motorcycle-01/${steps[0]!.id}?band=${band}`);
      await expect(page.getByTestId('player')).toBeVisible({ timeout: 20_000 });

      for (let i = 0; i < steps.length; i++) {
        const step = steps[i]!;
        const ctx = `${band}/${step.id}`;
        await expect(page, `${ctx} URL`).toHaveURL(new RegExp(`/toy-motorcycle-01/${step.id}\\?band=${band}$`), { timeout: 15_000 });
        await expect(page.getByTestId('player'), `${ctx} player`).toBeVisible();
        for (const title of ERROR_TITLES) {
          await expect(page.getByText(title, { exact: true }), `${ctx}: unexpected "${title}"`).toHaveCount(0);
        }
        if (step.kind === 'observe' && step.subject?.type === 'assembly') {
          // CR-12: the 3D test drive — the build so far with the switch controls.
          await expect(page.getByTestId('workspace').locator('canvas'), `${ctx} canvas`).toBeVisible({ timeout: 20_000 });
          await expect(page.getByTestId('run-controls').getByRole('button', { name: '스위치 켜기' }), `${ctx} 스위치 켜기`).toBeEnabled({ timeout: 15_000 });
        } else if (step.kind === 'observe' && step.id.startsWith('build-')) {
          const img = page.getByTestId('player').locator('img').first();
          await expect(img, `${ctx} image`).toBeVisible({ timeout: 10_000 });
          await expect
            .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth), { message: `${ctx} naturalWidth` })
            .toBeGreaterThan(0);
        }

        if (step.kind === 'assemble') {
          await expect(page.getByTestId('workspace').locator('canvas'), `${ctx} canvas`).toBeVisible({ timeout: 20_000 });
          await expect(page.getByTestId('parts-tray').getByRole('button').first(), `${ctx} tray`).toBeEnabled({ timeout: 15_000 });
          const progress = page.getByTestId('goal-progress');
          await expect(progress.getByRole('progressbar'), `${ctx} starts at 0`).toHaveAttribute('aria-valuenow', '0', { timeout: 10_000 });
          const play = page.getByRole('button', { name: '조립 시연' });
          await expect(play, `${ctx} 조립 시연`).toBeEnabled({ timeout: 10_000 });
          await play.click();
          await expect(progress, `${ctx} done`).toContainText('완성했어요! 잘했어요.', { timeout: 35_000 });
        }

        if (step.kind === 'quiz') {
          // The quiz gates "다음" until every question has been answered: reveal each answer.
          const count = (step.items ?? []).filter((it) => !it.bands || it.bands.includes(band)).length;
          expect(count, `${ctx} items`).toBeGreaterThan(0);
          for (let q = 0; q < count; q++) {
            await page.getByRole('button', { name: /정답 공개/ }).click();
            await expect(page.getByTestId('player').getByRole('status'), `${ctx} feedback ${q}`).toBeVisible();
            if (q < count - 1) await page.getByRole('button', { name: '다음 문제' }).click();
          }
        }

        if (i < steps.length - 1) {
          await page.waitForTimeout(300); // NAV_DEBOUNCE_MS (250ms)
          const next = page.getByTestId('teacher-controls').getByRole('button', { name: /다음/ });
          await expect(next, `${ctx} 다음`).toBeEnabled();
          await next.click();
        }
      }
      expect(errors, `${band} page errors`).toEqual([]);
    });
  }

  test('build-14 test drive: switch on, off, back to start, restart after auto-stop; leaving while driving', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'chromium only');
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('./#/labs/making/lessons/toy-motorcycle-01/build-14-test-drive?band=g1-2');
    await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
    const controls = page.getByTestId('run-controls');
    const on = controls.getByRole('button', { name: '스위치 켜기' });
    const off = controls.getByRole('button', { name: '스위치 끄기' });
    const status = controls.getByRole('status');
    await expect(on).toBeEnabled({ timeout: 15_000 });
    await page.waitForTimeout(1500); // let the camera frame the motorcycle
    await page.screenshot({ path: 'docs/qa/toy-motorcycle-test-drive-start.png' });

    await on.click();
    await expect(off).toBeVisible();
    await expect(status).toHaveText('움직이는 중');
    await off.click();
    await expect(on).toBeVisible();
    await expect(status).toHaveText('멈춤');
    // 처음 자리로: back to the start, idle.
    await controls.getByRole('button', { name: '처음 자리로' }).click();
    await expect(status).toHaveText('준비');
    await expect(on).toBeEnabled();

    // On again continues, then the scenario stops by itself at its limit.
    await on.click();
    await expect(status).toHaveText('움직이는 중');
    await expect(status).toHaveText('멈춤', { timeout: 10_000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/qa/toy-motorcycle-test-drive-end.png' });

    // After the auto-stop, on restarts from the start instead of staying stuck (still driving 0.5 s later).
    await on.click();
    await expect(status).toHaveText('움직이는 중');
    await page.waitForTimeout(500);
    await expect(status).toHaveText('움직이는 중');

    // Leaving while it drives: step 13 still loads its own assembly and replays.
    await page.waitForTimeout(300);
    await page.getByTestId('teacher-controls').getByRole('button', { name: /이전/ }).click();
    await expect(page).toHaveURL(/\/toy-motorcycle-01\/build-13-front-axle\?band=g1-2$/, { timeout: 15_000 });
    await expect(page.getByTestId('parts-tray').getByRole('button').first()).toBeEnabled({ timeout: 15_000 });
    // Step 13 must start from its own (11-part) start, not the 15-part build left by a failed load.
    const progress = page.getByTestId('goal-progress');
    await expect(progress.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0', { timeout: 10_000 });
    await expect(progress).not.toContainText('완성했어요');
    const play = page.getByRole('button', { name: '조립 시연' });
    await expect(play).toBeEnabled({ timeout: 10_000 });
    await play.click();
    await expect(progress).toContainText('완성했어요! 잘했어요.', { timeout: 35_000 });
    await expect(page.getByText('조립 상태를 불러오지 못했어요.')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
