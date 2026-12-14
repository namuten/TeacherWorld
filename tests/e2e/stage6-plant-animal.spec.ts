import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * Smoke for the draft plant and animal labs (spec 2026-12-14-plant-animal-labs-design.md):
 * every observe step renders its procedural specimen, every hotspot anchor resolves (a missing
 * anchor hides its marker, so marker count == hotspot count), V reveals each label in order, and
 * only the fish gets the water backdrop. Screenshots: normal, high contrast and 150 % font scale.
 */
const SCREENSHOT_DIR = join(process.cwd(), 'docs/qa/stage6-plant-animal-screenshots');

interface ObserveStep {
  readonly id: string;
  readonly specimen: 'bean' | 'fish' | 'bird';
  /** Hotspot labels (g3-4) in content order. */
  readonly labels: readonly string[];
}
interface Lesson {
  readonly lab: string;
  readonly slug: string;
  readonly labTitle: string;
  readonly lessonTitle: string;
  readonly steps: readonly string[];
  readonly observe: readonly ObserveStep[];
}

const LESSONS: readonly Lesson[] = [
  {
    lab: 'plant',
    slug: 'bean-life-01',
    labTitle: '식물 실험실',
    lessonTitle: '강낭콩이 자라요',
    steps: ['intro', 'observe-seed', 'observe-germinating', 'observe-sprout', 'observe-seedling', 'observe-flowering', 'observe-fruiting', 'explain', 'quiz', 'wrap'],
    observe: [
      { id: 'observe-seed', specimen: 'bean', labels: ['씨', '씨껍질', '배꼽'] },
      { id: 'observe-germinating', specimen: 'bean', labels: ['씨껍질', '뿌리', '흙'] },
      { id: 'observe-sprout', specimen: 'bean', labels: ['떡잎', '줄기', '씨껍질', '뿌리', '흙'] },
      { id: 'observe-seedling', specimen: 'bean', labels: ['본잎', '떡잎', '줄기', '뿌리', '흙'] },
      { id: 'observe-flowering', specimen: 'bean', labels: ['꽃', '본잎', '줄기', '뿌리', '흙'] },
      { id: 'observe-fruiting', specimen: 'bean', labels: ['꼬투리', '씨', '본잎', '줄기', '흙'] },
    ],
  },
  {
    lab: 'animal',
    slug: 'fish-bird-01',
    labTitle: '동물 실험실',
    lessonTitle: '물고기와 새, 어떻게 다를까?',
    steps: ['intro', 'observe-fish', 'observe-bird', 'explain', 'quiz', 'wrap'],
    observe: [
      { id: 'observe-fish', specimen: 'fish', labels: ['머리', '눈', '입', '아가미', '몸', '비늘', '지느러미', '꼬리지느러미'] },
      { id: 'observe-bird', specimen: 'bird', labels: ['머리', '눈', '부리', '깃털', '날개', '꼬리', '다리', '발'] },
    ],
  },
];

async function setPrefs(page: Page, opts: { fontScale?: 100 | 150; highContrast?: boolean } = {}) {
  const { fontScale = 100, highContrast = false } = opts;
  await page.addInitScript(
    ({ s, hc }) => {
      const payload = {
        state: {
          fontScale: s,
          highContrast: hc,
          motion: 'reduced',
          quality: 'low',
          sound: false,
          unlockMethod: 'longPress',
          unlockPin: null,
          lastGrade: null,
          panelCollapsed: false,
          positions: {},
          taught: [],
        },
        version: 1,
      };
      window.localStorage.setItem('tw:prefs:v1', JSON.stringify(payload));
    },
    { s: fontScale, hc: highContrast },
  );
}

async function waitForSpecimenReady(page: Page) {
  await expect(page.getByTestId('specimen-host')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('specimen-workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('specimen-fallback')).toHaveCount(0);
  await expect(page.getByTestId('hotspot-marker').first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(350);
}

/** Collects page errors and console errors (an unresolved anchor or a failed build would surface here). */
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test.describe('Stage 6 — Plant and animal labs', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test('Lab picker shows both new labs as links that open their lesson', async ({ page }) => {
    const errors = trackErrors(page);
    await setPrefs(page);
    for (const L of LESSONS) {
      await page.goto('./');
      const link = page.getByRole('link', { name: L.labTitle });
      await expect(link).toBeVisible();
      await link.click();
      await expect(page).toHaveURL(new RegExp(`#/labs/${L.lab}$`));
      await expect(page.getByRole('heading', { name: L.labTitle })).toBeVisible();
      await expect(page.getByRole('link', { name: new RegExp(L.lessonTitle.replace(/[?]/g, '\\?')) })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  for (const L of LESSONS) {
    const BASE = `./#/labs/${L.lab}/lessons/${L.slug}`;

    test(`${L.slug}: every step renders in g1-2 and g3-4; observe steps show the right specimen`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackErrors(page);
      await setPrefs(page);
      for (const band of ['g1-2', 'g3-4'] as const) {
        for (const stepId of L.steps) {
          await page.goto(`${BASE}/${stepId}?band=${band}`);
          await expect(page.getByTestId('player')).toBeVisible({ timeout: 20_000 });
          await expect(page.getByTestId('parts-tray')).toHaveCount(0);
          const obs = L.observe.find((o) => o.id === stepId);
          if (!obs) continue;
          await waitForSpecimenReady(page);
          const ws = page.getByTestId('specimen-workspace');
          await expect(ws).toHaveAttribute('data-specimen', obs.specimen);
          if (obs.specimen === 'fish') await expect(ws).toHaveAttribute('data-backdrop', 'water');
          else await expect(ws).not.toHaveAttribute('data-backdrop', 'water');
          // Every anchor resolves: a missing anchor hides its marker.
          await expect(page.getByTestId('hotspot-item')).toHaveCount(obs.labels.length);
          await expect(page.getByTestId('hotspot-marker')).toHaveCount(obs.labels.length);
        }
      }
      expect(errors).toEqual([]);
    });

    test(`${L.slug}: V reveals each hotspot in order (presentation, g3-4)`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors = trackErrors(page);
      await setPrefs(page);
      for (const obs of L.observe) {
        await page.goto(`${BASE}/${obs.id}?band=g3-4&present=1`);
        await waitForSpecimenReady(page);
        const items = page.getByTestId('hotspot-item');
        const markers = page.getByTestId('hotspot-marker');
        await expect(items).toHaveCount(obs.labels.length);
        for (let i = 0; i < obs.labels.length; i++) {
          await expect(markers.nth(i)).toBeVisible();
          await expect(items.nth(i)).toHaveAttribute('data-revealed', 'false');
        }
        for (let i = 0; i < obs.labels.length; i++) {
          await page.keyboard.press('KeyV');
          await expect(items.nth(i)).toHaveAttribute('data-revealed', 'true');
          await expect(page.getByTestId('hotspot-detail')).toContainText(obs.labels[i]!);
        }
        await expect(page.locator('[data-testid="hotspot-item"][data-revealed="true"]')).toHaveCount(obs.labels.length);
      }
      expect(errors).toEqual([]);
    });

    for (const variant of [
      { name: 'normal', fontScale: 100, highContrast: false },
      { name: 'hc', fontScale: 100, highContrast: true },
      { name: '150', fontScale: 150, highContrast: false },
    ] as const) {
      test(`${L.slug}: screenshots (${variant.name})`, async ({ page }) => {
        test.setTimeout(120_000);
        mkdirSync(SCREENSHOT_DIR, { recursive: true });
        const errors = trackErrors(page);
        await setPrefs(page, { fontScale: variant.fontScale, highContrast: variant.highContrast });
        for (const obs of L.observe) {
          await page.goto(`${BASE}/${obs.id}?band=g3-4&present=1`);
          await waitForSpecimenReady(page);
          await page.keyboard.press('KeyS'); // reveal all labels
          await expect(page.locator('[data-testid="hotspot-item"][data-revealed="true"]')).toHaveCount(obs.labels.length);
          await page.waitForTimeout(400);
          await page.screenshot({ path: join(SCREENSHOT_DIR, `${obs.id}-present-${variant.name}.png`) });
        }
        expect(errors).toEqual([]);
      });
    }
  }
});
