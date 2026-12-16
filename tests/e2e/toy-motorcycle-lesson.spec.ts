import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * Draft lesson making/toy-motorcycle-01: every band steps through all 19 steps without page errors;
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
}
const lesson = JSON.parse(
  readFileSync(join(process.cwd(), 'content/labs/making/toy-motorcycle-01.json'), 'utf8'),
) as { gradeBands: Band[]; steps: StepDef[] };

test('toy-motorcycle-01 has 19 steps and all three bands', () => {
  expect(lesson.steps).toHaveLength(19);
  expect(lesson.gradeBands).toEqual(['g1-2', 'g3-4', 'g5-6']);
});

test.describe('making/toy-motorcycle-01 (draft build)', () => {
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
        if (step.kind === 'observe' && step.id.startsWith('build-')) {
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
});
