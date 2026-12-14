import { expect, test, type Locator, type Page } from '@playwright/test';

// Lesson webtoon page (plan 2026-12-14-lesson-webtoon, Task 5). Student-facing, opened at home on phones.
const WEBTOON_ROUTE = './#/labs/making/lessons/gear-spinner-01/webtoon';
const OVERVIEW_ROUTE = './#/labs/making/lessons/gear-spinner-01';
const PAGE_COUNT = 5;

/** The page buttons are labelled `{n}쪽` (string key `webtoon.pageLabel`). */
function pageButton(page: Page, n: number): Locator {
  return page.getByRole('button', { name: `${n}쪽`, exact: true });
}

function pageImage(page: Page, n: number): Locator {
  return pageButton(page, n).locator('img');
}

async function naturalWidth(img: Locator): Promise<number> {
  return img.evaluate((el) => (el as HTMLImageElement).naturalWidth);
}

async function expectLoaded(img: Locator): Promise<void> {
  await expect.poll(() => naturalWidth(img), { timeout: 15_000 }).toBeGreaterThan(0);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 740 },
]) {
  test.describe(`webtoon page on a phone ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('page 1 loads and the page does not scroll horizontally', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(WEBTOON_ROUTE);
      await expect(page.getByRole('heading', { level: 1, name: '세 번째 톱니바퀴의 비밀' })).toBeVisible();

      const first = pageImage(page, 1);
      await expect(first).toBeVisible();
      await expectLoaded(first);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

      // Image fits the viewport width.
      const box = await first.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 0.5);
      expect(errors).toEqual([]);
    });
  });
}

test('all webtoon images load', async ({ page }) => {
  await page.goto(WEBTOON_ROUTE);
  await expect(pageButton(page, PAGE_COUNT)).toBeAttached();
  for (let n = 1; n <= PAGE_COUNT; n += 1) {
    const img = pageImage(page, n);
    await img.scrollIntoViewIfNeeded();
    await expectLoaded(img);
    expect(await img.getAttribute('alt')).toBeTruthy();
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.getByText('그림: AI 도구로 제작')).toBeVisible();
});

test('header button on the overview opens the webtoon', async ({ page }) => {
  await page.goto(OVERVIEW_ROUTE);
  await page.getByRole('banner').getByRole('link', { name: '복습 웹툰 보기' }).click();
  await expect(page).toHaveURL(/\/webtoon$/);
  await expect(pageButton(page, 1)).toBeVisible();
});

test.describe('zoom dialog', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('tapping page 3 opens a dialog and Escape closes it', async ({ page }) => {
    await page.goto(WEBTOON_ROUTE);
    const third = pageButton(page, 3);
    await third.scrollIntoViewIfNeeded();
    // Read alt before opening: a modal may hide the background from the accessibility tree.
    const alt = await pageImage(page, 3).getAttribute('alt');
    expect(alt).toBeTruthy();
    await third.tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('img')).toHaveAttribute('alt', alt!);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});
