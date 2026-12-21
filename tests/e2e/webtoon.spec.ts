import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

// Lesson webtoon pages (plans 2026-12-14-lesson-webtoon + seesaw webtoon). Student-facing, opened at home on phones.
// Title, page count and credit come from the lesson JSON so the checks follow the content.
/** `<lab>/<slug>` of every lesson with a webtoon. */
const WEBTOON_LESSONS = ['making/gear-spinner-01', 'making/seesaw-01', 'making/stable-tower-01', 'making/lever-lift-01', 'animal/fish-bird-01', 'plant/bean-life-01', 'insect/insect-body-01', 'making/toy-motorcycle-01', 'cooking/fried-egg-01', 'cooking/mini-pizza-01', 'cooking/egg-soup-01', 'cooking/carrot-egg-01', 'cooking/enoki-jeon-01', 'cooking/squid-strips-01', 'cooking/spinach-namul-01', 'cooking/quail-eggs-01', 'cooking/dakbokkeumtang-01'] as const;

interface WebtoonCase {
  slug: string;
  route: string;
  /** h1 text when the title is a plain string; null when it is band-specific. */
  title: string | null;
  pageCount: number;
  credit: string | null;
}

function loadCase(id: string): WebtoonCase {
  const [lab, slug] = id.split('/') as [string, string];
  const lesson = JSON.parse(readFileSync(join(process.cwd(), 'content/labs', lab, `${slug}.json`), 'utf8')) as {
    webtoon?: { title: unknown; pages: unknown[]; credit?: string };
  };
  if (!lesson.webtoon) throw new Error(`${slug} has no webtoon in its lesson JSON`);
  const { title, pages, credit } = lesson.webtoon;
  return {
    slug,
    route: `./#/labs/${lab}/lessons/${slug}/webtoon`,
    title: typeof title === 'string' ? title : null,
    pageCount: pages.length,
    credit: credit ?? null,
  };
}

const CASES = WEBTOON_LESSONS.map(loadCase);
const GEAR = CASES[0]!;
const OVERVIEW_ROUTE = './#/labs/making/lessons/gear-spinner-01';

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

for (const wc of CASES) {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 360, height: 740 },
  ]) {
    test.describe(`${wc.slug} webtoon on a phone ${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport, hasTouch: true, isMobile: true });

      test('page 1 loads and the page does not scroll horizontally', async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(wc.route);
        const h1 = page.getByRole('heading', { level: 1 });
        await expect(h1).toBeVisible();
        if (wc.title) await expect(h1).toHaveText(wc.title);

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

  test(`${wc.slug}: all webtoon images load`, async ({ page }) => {
    await page.goto(wc.route);
    await expect(pageButton(page, wc.pageCount)).toBeAttached();
    await expect(page.getByRole('button', { name: /^\d+쪽$/ })).toHaveCount(wc.pageCount);
    for (let n = 1; n <= wc.pageCount; n += 1) {
      const img = pageImage(page, n);
      await img.scrollIntoViewIfNeeded();
      await expectLoaded(img);
      expect(await img.getAttribute('alt')).toBeTruthy();
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    if (wc.credit) await expect(page.getByText(wc.credit)).toBeVisible();
  });
}

/** The full-screen webtoon popup is a native <dialog> named after the webtoon title. */
function popup(page: Page, title: string): Locator {
  return page.getByRole('dialog', { name: title, exact: true });
}

test('header button on the overview opens the webtoon popup without changing the URL', async ({ page }) => {
  await page.goto(OVERVIEW_ROUTE);
  const url = page.url();
  await page.getByRole('banner').getByRole('button', { name: '복습 웹툰 보기' }).click();
  const dlg = popup(page, GEAR.title!);
  await expect(dlg).toBeVisible();
  expect(page.url()).toBe(url);
  await expect(dlg.getByRole('button', { name: '1쪽', exact: true })).toBeVisible();
  await expect(dlg.getByRole('button', { name: /^\d+쪽$/ })).toHaveCount(GEAR.pageCount);
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  expect(page.url()).toBe(url);
});

test('popup close button closes it', async ({ page }) => {
  await page.goto(OVERVIEW_ROUTE);
  await page.getByRole('banner').getByRole('button', { name: '복습 웹툰 보기' }).click();
  const dlg = popup(page, GEAR.title!);
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: '닫기' }).first().click();
  await expect(dlg).toBeHidden();
});

test('zoom inside the popup: first Escape closes only the zoom, second closes the popup', async ({ page }) => {
  await page.goto(OVERVIEW_ROUTE);
  await page.getByRole('banner').getByRole('button', { name: '복습 웹툰 보기' }).click();
  const dlg = popup(page, GEAR.title!);
  await expect(dlg).toBeVisible();
  const third = dlg.getByRole('button', { name: '3쪽', exact: true });
  await third.scrollIntoViewIfNeeded();
  const alt = await third.locator('img').getAttribute('alt');
  expect(alt).toBeTruthy();
  await third.click();
  const zoom = page.getByRole('dialog', { name: '3쪽', exact: true });
  await expect(zoom).toBeVisible();
  await expect(zoom.locator('img')).toHaveAttribute('alt', alt!);
  await page.keyboard.press('Escape');
  await expect(zoom).toBeHidden();
  await expect(dlg).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});

test('lesson list webtoon buttons open the popup and the card still links to the overview', async ({ page }) => {
  const seesaw = CASES.find((c) => c.slug === 'seesaw-01')!;
  const listCases = [
    { button: '빙글빙글 톱니바퀴 웹툰 보기', title: GEAR.title! },
    { button: '균형 잡는 시소 웹툰 보기', title: seesaw.title! },
  ];
  await page.goto('./#/labs/making');
  const listUrl = page.url();
  for (const lc of listCases) {
    await page.getByRole('button', { name: lc.button, exact: true }).click();
    const dlg = popup(page, lc.title);
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole('button', { name: '1쪽', exact: true }).locator('img')).toBeVisible();
    expect(page.url()).toBe(listUrl);
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
  }
  // Exactly the five lessons with a webtoon get a button (gear-car-01 has none).
  await expect(page.getByRole('button', { name: /웹툰 보기$/ })).toHaveCount(5);
  // The card itself still navigates to the overview.
  await page.getByRole('link', { name: /빙글빙글 톱니바퀴/ }).first().click();
  await expect(page).toHaveURL(/#\/labs\/making\/lessons\/gear-spinner-01$/);
});

test.describe('zoom dialog', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('tapping page 3 opens a dialog and Escape closes it', async ({ page }) => {
    await page.goto(GEAR.route);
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
