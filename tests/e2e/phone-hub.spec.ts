import { expect, test } from '@playwright/test';

// Phone review hub (plan 2026-12-16-phone-review-hub): below 768px every AppShell address shows the
// student review hub instead of teacher screens; it links only to lesson webtoons.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('home on a phone shows the hub with 8 webtoon links, no 3D and no horizontal scroll', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./#/');
  await expect(page.getByRole('heading', { level: 1, name: '복습하기' })).toBeVisible();
  const links = page.getByRole('link', { name: /웹툰 보기/ });
  await expect(links).toHaveCount(8);
  for (const link of await links.all()) {
    expect(await link.getAttribute('href')).toMatch(/\/webtoon$/);
    const box = await link.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(48);
  }
  await expect(page.locator('canvas')).toHaveCount(0);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(sw).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test('a shared lesson link focuses that lesson; webtoon and back link round-trip', async ({ page }) => {
  await page.goto('./#/labs/plant/lessons/bean-life-01');
  const focus = page.getByRole('region', { name: '오늘 배운 수업' });
  await expect(focus).toBeVisible();
  await focus.getByRole('link').tap();
  await expect(page).toHaveURL(/#\/labs\/plant\/lessons\/bean-life-01\/webtoon$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('link', { name: '다른 수업 복습하기' }).tap();
  await expect(page.getByRole('heading', { level: 1, name: '복습하기' })).toBeVisible();
});

test('a player link on a phone never starts the 3D player', async ({ page }) => {
  await page.goto('./#/labs/making/lessons/seesaw-01/1');
  await expect(page.getByRole('region', { name: '오늘 배운 수업' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.getByTestId('player')).toHaveCount(0);
});

test('a webtoon opened from far down the hub starts at the top, even on a second visit', async ({ page }) => {
  await page.goto('./#/');
  const links = page.getByRole('link', { name: /웹툰 보기/ });
  const back = page.getByRole('link', { name: '다른 수업 복습하기' });
  // First visit loads the webtoon chunk; the second is the in-app case with no loading screen.
  await links.first().tap();
  await expect(back).toBeVisible();
  await back.tap();
  await expect(page.getByRole('heading', { level: 1, name: '복습하기' })).toBeVisible();
  await links.last().scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await links.last().tap();
  await expect(page).toHaveURL(/\/webtoon$/);
  await expect(back).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
