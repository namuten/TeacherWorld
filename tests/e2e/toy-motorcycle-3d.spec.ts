import { expect, test } from '@playwright/test';

test.describe('Toy motorcycle 3D parts (dev workspace)', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('#/dev/workspace?assembly=toy-motorcycle shows the 15-part motorcycle', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'chromium only');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/dev/workspace?assembly=toy-motorcycle');
    await expect(page.getByTestId('workspace-demo')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('perf-fps')).toContainText('parts 15');
    await page.waitForTimeout(2000); // let the camera frame and the scene settle

    await page.screenshot({ path: 'docs/qa/toy-motorcycle-3d.png' });
    // Side silhouette: view along the axles (the plates' normal).
    await page.getByRole('button', { name: 'front', exact: true }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'docs/qa/toy-motorcycle-3d-side.png' });
    expect(errors).toEqual([]);
  });
});
