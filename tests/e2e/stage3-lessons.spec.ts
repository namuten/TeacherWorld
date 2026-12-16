import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

type Band = 'g1-2' | 'g3-4' | 'g5-6';
type LocalizedText = string | { all?: string; 'g1-2'?: string; 'g3-4'?: string; 'g5-6'?: string };

interface VariableDef {
  id: string;
  bands?: Band[];
  label: LocalizedText;
  simOutput?: { key: string; target?: string; transform?: string };
}

interface TrialDef {
  id: string;
  bands?: Band[];
  label: LocalizedText;
  expected: { variableId: string; value?: string | number; tolerance?: number }[];
}

interface QuizItemDef {
  id: string;
  bands?: Band[];
  feedback: { correct: LocalizedText };
}

interface StepDef {
  id: string;
  kind: 'intro' | 'observe' | 'assemble' | 'experiment' | 'explain' | 'quiz' | 'wrapUp';
  title?: LocalizedText;
  bands?: Band[];
  goal?: { addParts: unknown[]; connections: unknown[] };
  variables?: { dependent: VariableDef[] };
  trials?: TrialDef[];
  recordTable?: boolean;
  items?: QuizItemDef[];
}

interface LessonDef {
  id: string;
  gradeBands: Band[];
  steps: StepDef[];
}

const LESSONS_DIR = join(process.cwd(), 'content/labs/making');
const LESSONS: LessonDef[] = readdirSync(LESSONS_DIR)
  // toy-motorcycle-01 (draft, no simulation) has its own spec: toy-motorcycle-lesson.spec.ts.
  .filter((f) => f.endsWith('.json') && f !== 'lab.json' && f !== 'toy-motorcycle-01.json')
  .sort()
  .map((f) => JSON.parse(readFileSync(join(LESSONS_DIR, f), 'utf8')) as LessonDef);

const ERROR_TITLES = ['문제가 생겼어요', '페이지를 찾을 수 없어요', '3D 작업 공간을 불러오지 못했어요'] as const;

function resolveText(text: LocalizedText, band: Band): string {
  if (typeof text === 'string') return text;
  return text[band] ?? text.all ?? Object.values(text)[0] ?? '';
}

function forBand<T extends { bands?: Band[] }>(items: readonly T[], band: Band): T[] {
  return items.filter((item) => !item.bands || item.bands.includes(band));
}

async function assertNoErrorBoundary(page: Page, context: string) {
  for (const title of ERROR_TITLES) {
    await expect(page.getByText(title, { exact: true }), `${context}: unexpected "${title}"`).toHaveCount(0);
  }
}

test('Making lab contains all Stage 3 lessons plus lever-lift-01 on disk', () => {
  expect(LESSONS.map((l) => l.id)).toEqual([
    'making/cam-toy-01',
    'making/crank-winch-01',
    'making/gear-car-01',
    'making/gear-spinner-01',
    'making/lever-lift-01',
    'making/pulley-crane-01',
    'making/rolling-car-01',
    'making/rubber-car-01',
    'making/seesaw-01',
    'making/stable-tower-01',
    'making/strong-bridge-01',
  ]);
});

test.describe('Stage 3 full play-through (all 10 lessons × supported bands)', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  for (const lesson of LESSONS) {
    const slug = lesson.id.split('/')[1]!;
    for (const band of lesson.gradeBands) {
      test(`${lesson.id} @ ${band}`, async ({ page }) => {
        test.setTimeout(150_000);
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));

        const steps = forBand(lesson.steps, band);
        expect(steps.length).toBeGreaterThan(0);

        await page.goto(`./#/labs/making/lessons/${slug}/${steps[0]!.id}?band=${band}`);
        await expect(page.getByTestId('player')).toBeVisible({ timeout: 20_000 });

        for (let i = 0; i < steps.length; i++) {
          const step = steps[i]!;
          const ctx = `${lesson.id}@${band}/${step.id}`;
          await expect(page, `${ctx} URL`).toHaveURL(new RegExp(`/${slug}/${step.id}\\?band=${band}$`), { timeout: 15_000 });
          if (step.title) {
            await expect(page.getByRole('heading', { name: resolveText(step.title, band) }).first(), `${ctx} heading`).toBeVisible({ timeout: 15_000 });
          }
          await assertNoErrorBoundary(page, ctx);

          if (step.kind === 'assemble') {
            await expect(page.getByTestId('workspace').locator('canvas'), `${ctx} canvas`).toBeVisible({ timeout: 20_000 });
            const hasBuild = (step.goal?.addParts.length ?? 0) > 0 || (step.goal?.connections.length ?? 0) > 0;
            const playSolBtn = page.getByRole('button', { name: '조립 시연' });

            if (!hasBuild) {
              await expect(page.getByTestId('goal-progress'), `${ctx} progress visible`).toBeVisible({ timeout: 10_000 });
              await expect(playSolBtn, `${ctx} hides 조립 시연`).toHaveCount(0);
              await page.waitForTimeout(200);
            } else {
              await expect(page.getByTestId('parts-tray').getByRole('button').first(), `${ctx} tray ready`).toBeEnabled({ timeout: 15_000 });
              const progress = page.getByTestId('goal-progress');
              const bar = progress.getByRole('progressbar');
              await expect(progress, `${ctx} progress visible`).toBeVisible();
              await expect(bar, `${ctx} starts at 0`).toHaveAttribute('aria-valuenow', '0', { timeout: 10_000 });

              await expect(playSolBtn, `${ctx} 조립 시연 enabled`).toBeEnabled({ timeout: 10_000 });
              await playSolBtn.click();
              await expect(progress, `${ctx} completion message`).toContainText('완성했어요! 잘했어요.', { timeout: 35_000 });
              const maxVal = Number(await bar.getAttribute('aria-valuemax'));
              expect(maxVal, `${ctx} maxVal`).toBeGreaterThan(0);
              await expect(bar, `${ctx} completed count`).toHaveAttribute('aria-valuenow', String(maxVal));

              await page.getByTestId('teacher-controls').getByRole('button', { name: /처음부터/ }).click();
              const dialog = page.getByRole('dialog');
              await expect(dialog, `${ctx} reset dialog`).toBeVisible();
              await dialog.getByRole('button', { name: '확인' }).click();
              await expect(dialog).toBeHidden();
              await expect(bar, `${ctx} reset to 0`).toHaveAttribute('aria-valuenow', '0', { timeout: 10_000 });
              await expect(progress, `${ctx} reset clears completion`).not.toContainText('완성했어요! 잘했어요.');
              await expect(progress, `${ctx} reset text 0/n`).toContainText(`0/${maxVal}`);
            }
          } else if (step.kind === 'experiment') {
            await expect(page.getByTestId('workspace').locator('canvas'), `${ctx} canvas`).toBeVisible({ timeout: 20_000 });
            const simControls = page.getByTestId('sim-controls');
            await expect(simControls, `${ctx} sim-controls`).toBeVisible();
            const runBtn = simControls.getByRole('button', { name: '실행' });
            await expect(runBtn, `${ctx} 실행 enabled`).toBeEnabled({ timeout: 15_000 });

            if (lesson.id === 'making/rubber-car-01') {
              await expect(page.getByTestId('energy-bar'), `${ctx} energy-bar`).toBeVisible();
            }

            const trials = forBand(step.trials ?? [], band);
            const depVars = forBand(step.variables?.dependent ?? [], band);
            const recordTable = page.getByTestId('record-table');
            const fillBtn = recordTable.getByRole('button', { name: '시뮬레이션 값 넣기' });

            for (const tr of trials) {
              const trialLabel = resolveText(tr.label, band);
              const trialBtn = simControls.getByRole('button', { name: trialLabel, exact: true });
              if ((await trialBtn.count()) > 0) {
                await trialBtn.click();
              }
              await expect(runBtn, `${ctx}/${tr.id} 실행 enabled`).toBeEnabled({ timeout: 10_000 });
              await runBtn.click();
              await page.waitForTimeout(450);

              if (step.recordTable && (await fillBtn.count()) > 0) {
                await expect(fillBtn, `${ctx}/${tr.id} fill enabled`).toBeEnabled({ timeout: 10_000 });
                await fillBtn.click();

                for (const exp of tr.expected) {
                  const v = depVars.find((d) => d.id === exp.variableId);
                  if (!v?.simOutput || exp.value === undefined) continue;
                  const varLabel = resolveText(v.label, band);
                  const field = recordTable.getByLabel(`${trialLabel} · ${varLabel}`);
                  const rawVal = await field.inputValue();
                  if (typeof exp.value === 'number') {
                    const numVal = Number(rawVal);
                    const tol = exp.tolerance ?? 0.01;
                    expect.soft(
                      Math.abs(numVal - exp.value),
                      `${ctx}/${tr.id}/${v.id}: got ${rawVal}, expected ${exp.value} (±${tol})`,
                    ).toBeLessThanOrEqual(tol + 1e-6);
                  } else {
                    expect.soft(rawVal, `${ctx}/${tr.id}/${v.id}`).toBe(exp.value);
                  }
                }
              }
            }
          } else if (step.kind === 'quiz') {
            const items = forBand(step.items ?? [], band);
            for (let q = 0; q < items.length; q++) {
              const item = items[q]!;
              await page.getByRole('button', { name: /정답 공개/ }).click();
              const status = page.getByTestId('player').getByRole('status');
              await expect(status, `${ctx}/${item.id} feedback`).toBeVisible();
              await expect(status, `${ctx}/${item.id} feedback text`).toContainText(resolveText(item.feedback.correct, band));
              if (q < items.length - 1) {
                await page.getByRole('button', { name: '다음 문제' }).click();
              }
            }
          }

          if (i < steps.length - 1) {
            await page.waitForTimeout(300); // Respect NAV_DEBOUNCE_MS (250ms) between consecutive steps
            const nextBtn = page.getByTestId('teacher-controls').getByRole('button', { name: /다음/ });
            await expect(nextBtn, `${ctx} 다음 enabled`).toBeEnabled();
            await nextBtn.click();
          }
        }

        expect(errors, `${lesson.id}@${band} pageerrors`).toEqual([]);
      });
    }
  }
});
