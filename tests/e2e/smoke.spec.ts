import { expect, test } from '@playwright/test';

// L1 pipeline smoke test (Leader). A04 owns and extends tests/e2e from Stage 1 QA onward.
test('app boots and renders the product title', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'SciencePlay Lab' })).toBeVisible();
  expect(errors).toEqual([]);
});
