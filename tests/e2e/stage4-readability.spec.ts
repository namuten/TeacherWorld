import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

type Band = 'g1-2' | 'g3-4' | 'g5-6';
type StepKind = 'intro' | 'observe' | 'assemble' | 'experiment' | 'explain' | 'quiz' | 'wrapUp';

interface SampleLesson {
  slug: string;
  band: Band;
  steps: Record<StepKind, string>;
}

const SAMPLES: readonly SampleLesson[] = [
  {
    slug: 'stable-tower-01',
    band: 'g1-2',
    steps: {
      intro: 'intro',
      observe: 'observe-parts',
      assemble: 'build-01',
      experiment: 'exp-push',
      explain: 'explain',
      quiz: 'quiz',
      wrapUp: 'wrap',
    },
  },
  {
    slug: 'gear-car-01',
    band: 'g5-6',
    steps: {
      intro: 'intro',
      observe: 'observe-gears',
      assemble: 'build-01',
      experiment: 'exp-gear-pair',
      explain: 'explain',
      quiz: 'quiz',
      wrapUp: 'wrap',
    },
  },
  {
    slug: 'seesaw-01',
    band: 'g3-4',
    steps: {
      intro: 'intro',
      observe: 'observe',
      assemble: 'build-01',
      experiment: 'exp-balance',
      explain: 'explain',
      quiz: 'quiz',
      wrapUp: 'wrap',
    },
  },
  {
    slug: 'pulley-crane-01',
    band: 'g5-6',
    steps: {
      intro: 'intro',
      observe: 'observe',
      assemble: 'build-01',
      experiment: 'exp-pulley',
      explain: 'explain',
      quiz: 'quiz',
      wrapUp: 'wrap',
    },
  },
];

const STEP_KINDS: readonly StepKind[] = ['intro', 'observe', 'assemble', 'experiment', 'explain', 'quiz', 'wrapUp'];
const SCREENSHOT_DIR = join(process.cwd(), 'docs/qa/stage4-screenshots');

interface Violation {
  rule: string;
  selector: string;
  detail: string;
}

interface StepAuditResult {
  violations: Violation[];
  metrics: {
    captionFontSize?: number;
    captionWeight?: number;
    captionLines?: number;
    captionMaxLineChars?: number;
    captionContrast?: number;
    captionBgAlpha?: number;
    titleFontSize?: number;
    titleWeight?: number;
    quizQuestionFontSize?: number;
    quizQuestionWeight?: number;
    minVisibleFontSize: number;
    minTargetSize: number;
    minTargetGap: number;
  };
}

async function wakeControlDock(page: Page) {
  await page.mouse.move(960, 540);
  await page.mouse.move(970, 540);
  await expect(page.getByTestId('control-dock')).toHaveAttribute('data-visible', 'true');
  await page.waitForTimeout(380);
}

async function waitForStepReady(page: Page, kind: StepKind) {
  await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true', { timeout: 20_000 });
  if (kind === 'assemble' || kind === 'experiment') {
    await expect(page.getByTestId('workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(300);
  }
  await wakeControlDock(page);
}

async function setScaleAndContrast(page: Page, scale: 100 | 150, highContrast = false) {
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
    { s: scale, hc: highContrast },
  );
}

async function auditStepReadability(
  page: Page,
  opts: { kind: StepKind; scale: 100 | 150; highContrast?: boolean },
): Promise<StepAuditResult> {
  return page.evaluate(({ kind, scale, highContrast }) => {
    const violations: Violation[] = [];

    // Reliable CSS color -> sRGB [r, g, b, a] via 2D canvas (supports oklch/oklab/color()/rgba).
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const probeCtx = probeCanvas.getContext('2d');

    function parseColor(cssColor: string): [number, number, number, number] {
      if (!probeCtx || !cssColor || cssColor === 'transparent' || cssColor === 'rgba(0, 0, 0, 0)') {
        return [0, 0, 0, 0];
      }
      probeCtx.clearRect(0, 0, 1, 1);
      probeCtx.fillStyle = cssColor;
      probeCtx.fillRect(0, 0, 1, 1);
      const d = probeCtx.getImageData(0, 0, 1, 1).data;
      return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0, (d[3] ?? 0) / 255];
    }

    function compositeOver(
      fg: [number, number, number, number],
      bg: [number, number, number],
    ): [number, number, number] {
      const a = fg[3];
      return [
        Math.round(fg[0] * a + bg[0] * (1 - a)),
        Math.round(fg[1] * a + bg[1] * (1 - a)),
        Math.round(fg[2] * a + bg[2] * (1 - a)),
      ];
    }

    function luminance([r, g, b]: [number, number, number]): number {
      const toLinear = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
    }

    function contrastRatio(fg: [number, number, number], bg: [number, number, number]): number {
      const l1 = luminance(fg);
      const l2 = luminance(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    function resolveBackground(el: Element): [number, number, number] {
      const layers: [number, number, number, number][] = [];
      let cur: Element | null = el;
      while (cur) {
        const bg = parseColor(getComputedStyle(cur).backgroundColor);
        if (bg[3] > 0) {
          layers.push(bg);
          if (bg[3] >= 0.999) break;
        }
        cur = cur.parentElement;
      }
      // Base canvas/page background (#e7ebf1 over 3D viewport, else #f5f7fa / #ffffff)
      let acc: [number, number, number] = document.querySelector('[data-testid="workspace"]')
        ? [231, 235, 241]
        : [255, 255, 255];
      for (let i = layers.length - 1; i >= 0; i--) {
        acc = compositeOver(layers[i]!, acc);
      }
      return acc;
    }

    function describeEl(el: Element): string {
      const tag = el.tagName.toLowerCase();
      const tid = el.getAttribute('data-testid');
      if (tid) return `${tag}[data-testid="${tid}"]`;
      if (el.id) return `${tag}#${el.id}`;
      const role = el.getAttribute('role');
      const aria = el.getAttribute('aria-label');
      if (aria) return `${tag}[aria-label="${aria}"]`;
      if (role) return `${tag}[role="${role}"]`;
      const parentTid = el.closest('[data-testid]')?.getAttribute('data-testid');
      const txt = (el.textContent ?? '').trim().slice(0, 24);
      return parentTid ? `[data-testid="${parentTid}"] ${tag}("${txt}")` : `${tag}("${txt}")`;
    }

    function isHiddenOrSrOnly(el: Element): boolean {
      let cur: Element | null = el;
      while (cur) {
        if (cur.getAttribute('aria-hidden') === 'true') return true;
        const cs = getComputedStyle(cur);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return true;
        if (
          cur.classList.contains('sr-only') ||
          (cs.position === 'absolute' && parseFloat(cs.width) <= 1 && parseFloat(cs.height) <= 1 && cs.overflow === 'hidden')
        ) {
          return true;
        }
        cur = cur.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width === 0 || r.height === 0;
    }

    const metrics: StepAuditResult['metrics'] = {
      minVisibleFontSize: Infinity,
      minTargetSize: Infinity,
      minTargetGap: Infinity,
    };

    // R1, R2, R3: Caption checks (assemble / experiment steps)
    const captionWrap = document.querySelector('[data-testid="caption"]');
    const captionP = captionWrap?.querySelector('p');
    if (kind === 'assemble' || kind === 'experiment') {
      if (!captionWrap || !captionP) {
        violations.push({ rule: 'R1', selector: '[data-testid="caption"]', detail: 'Missing caption bar on 3D step' });
      } else {
        const cs = getComputedStyle(captionP);
        const fontSize = parseFloat(cs.fontSize);
        const weight = parseInt(cs.fontWeight, 10) || 400;
        metrics.captionFontSize = fontSize;
        metrics.captionWeight = weight;
        if (fontSize < 40) {
          violations.push({ rule: 'R1', selector: '[data-testid="caption"] p', detail: `font-size ${fontSize.toFixed(1)}px < 40px` });
        }
        if (weight < 500) {
          violations.push({ rule: 'R1', selector: '[data-testid="caption"] p', detail: `font-weight ${weight} < 500` });
        }

        // R2: Measure exact rendered lines and characters per line using Range.getClientRects()
        const lineBuckets: { top: number; chars: string }[] = [];
        const walker = document.createTreeWalker(captionP, NodeFilter.SHOW_TEXT);
        let node: Node | null;
        while ((node = walker.nextNode())) {
          const text = node.textContent ?? '';
          for (let i = 0; i < text.length; i++) {
            const ch = text[i]!;
            if (ch === '\n' || ch === '\r') continue;
            const range = document.createRange();
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const rect = range.getClientRects()[0];
            if (!rect || rect.width === 0) continue;
            let bucket = lineBuckets.find((b) => Math.abs(b.top - rect.top) < fontSize * 0.45);
            if (!bucket) {
              bucket = { top: rect.top, chars: '' };
              lineBuckets.push(bucket);
            }
            bucket.chars += ch;
          }
        }
        lineBuckets.sort((a, b) => a.top - b.top);
        const lineCount = lineBuckets.length;
        const maxChars = lineBuckets.reduce((m, b) => Math.max(m, b.chars.trim().length), 0);
        metrics.captionLines = lineCount;
        metrics.captionMaxLineChars = maxChars;

        if (maxChars > 32) {
          violations.push({
            rule: 'R2',
            selector: '[data-testid="caption"] p',
            detail: `max rendered line length ${maxChars} chars > 32 (${lineBuckets.map((b) => `"${b.chars.trim()}"(${b.chars.trim().length})`).join(' / ')})`,
          });
        }
        const wrapCs = getComputedStyle(captionWrap);
        const scrollsGracefully = wrapCs.overflowY === 'auto' || wrapCs.overflowY === 'scroll';
        if (scale === 100 && lineCount > 3) {
          violations.push({
            rule: 'R2',
            selector: '[data-testid="caption"] p',
            detail: `rendered ${lineCount} lines > 3`,
          });
        }
        if (scale === 150 && lineCount > 3 && !scrollsGracefully) {
          violations.push({
            rule: 'R16',
            selector: '[data-testid="caption"] p',
            detail: `rendered ${lineCount} lines > 3 at 150% without scrollable container`,
          });
        }

        // R3: Caption contrast >= 7:1 and caption bar bg >= 90% opaque
        const wrapBgRaw = parseColor(wrapCs.backgroundColor);
        metrics.captionBgAlpha = wrapBgRaw[3];
        if (wrapBgRaw[3] < 0.9) {
          violations.push({
            rule: 'R3',
            selector: '[data-testid="caption"]',
            detail: `caption background opacity ${(wrapBgRaw[3] * 100).toFixed(1)}% < 90%`,
          });
        }
        const fg = parseColor(cs.color);
        const bg = resolveBackground(captionWrap);
        const ratio = contrastRatio(compositeOver(fg, bg), bg);
        metrics.captionContrast = Number(ratio.toFixed(2));
        if (ratio < 7) {
          violations.push({
            rule: 'R3',
            selector: '[data-testid="caption"] p',
            detail: `contrast ${ratio.toFixed(2)}:1 < 7:1`,
          });
        }
      }
    }

    // R4 & R5: Quiz checks
    if (kind === 'quiz') {
      const qEl = document.querySelector('[data-testid="quiz-question"]');
      if (!qEl) {
        violations.push({ rule: 'R4', selector: '[data-testid="quiz-question"]', detail: 'Missing quiz question' });
      } else {
        const cs = getComputedStyle(qEl);
        const fs = parseFloat(cs.fontSize);
        const fw = parseInt(cs.fontWeight, 10) || 400;
        metrics.quizQuestionFontSize = fs;
        metrics.quizQuestionWeight = fw;
        if (fs < 48) {
          violations.push({ rule: 'R4', selector: '[data-testid="quiz-question"]', detail: `font-size ${fs.toFixed(1)}px < 48px` });
        }
        if (fw < 700) {
          violations.push({ rule: 'R4', selector: '[data-testid="quiz-question"]', detail: `font-weight ${fw} < 700` });
        }
      }

      const tiles = [...document.querySelectorAll('[data-testid="quiz-tile"]')];
      if (tiles.length === 0) {
        violations.push({ rule: 'R5', selector: '[data-testid="quiz-tile"]', detail: 'No quiz tiles found' });
      }
      const marks: string[] = [];
      tiles.forEach((tile, idx) => {
        const rect = tile.getBoundingClientRect();
        const cs = getComputedStyle(tile);
        const fs = parseFloat(cs.fontSize);
        if (fs < 28) {
          violations.push({ rule: 'R5', selector: `[data-testid="quiz-tile"]:nth-of-type(${idx + 1})`, detail: `text ${fs.toFixed(1)}px < 28px` });
        }
        if (rect.height < 56) {
          violations.push({ rule: 'R5', selector: `[data-testid="quiz-tile"]:nth-of-type(${idx + 1})`, detail: `height ${rect.height.toFixed(1)}px < 56px` });
        }
        const markEl = tile.querySelector('span[aria-hidden]');
        if (markEl?.textContent) marks.push(markEl.textContent.trim());
      });
      // For multipleChoice/imageSelect (>=3 tiles or non O/X), check ①②③④ numbering
      if (marks.length > 0 && !(marks.length === 2 && marks[0] === 'O' && marks[1] === 'X')) {
        const expected = ['①', '②', '③', '④', '⑤'].slice(0, marks.length);
        if (marks.join('') !== expected.join('')) {
          violations.push({
            rule: 'R5',
            selector: '[data-testid="quiz-tile"]',
            detail: `expected numbered marks ${expected.join('')}, got ${marks.join('')}`,
          });
        }
      }
    }

    // R6: Step title, where shown
    const titleEl = document.querySelector('#step-title');
    if (titleEl && !isHiddenOrSrOnly(titleEl)) {
      const cs = getComputedStyle(titleEl);
      const fs = parseFloat(cs.fontSize);
      const fw = parseInt(cs.fontWeight, 10) || 400;
      metrics.titleFontSize = fs;
      metrics.titleWeight = fw;
      if (fw < 700) {
        violations.push({ rule: 'R6', selector: '#step-title', detail: `font-weight ${fw} < 700` });
      }
      if (scale === 100 && (fs < 48 || fs > 56)) {
        violations.push({ rule: 'R6', selector: '#step-title', detail: `font-size ${fs.toFixed(1)}px not in 48–56px` });
      }
      if (scale === 150 && fs < 48) {
        violations.push({ rule: 'R6', selector: '#step-title', detail: `font-size ${fs.toFixed(1)}px < 48px at 150%` });
      }
    }

    // R8 & R9 & R12 & R13: Walk all visible text nodes in body
    const textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seenSmall = new Set<Element>();
    const seenLowContrast = new Set<Element>();
    let tn: Node | null;
    while ((tn = textWalker.nextNode())) {
      const txt = (tn.textContent ?? '').trim();
      if (!txt) continue;
      const el = tn.parentElement;
      if (!el) continue;
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION'].includes(el.tagName)) continue;
      if (isHiddenOrSrOnly(el)) continue;

      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize);
      if (fs < metrics.minVisibleFontSize) metrics.minVisibleFontSize = fs;

      if (fs < 24 && !seenSmall.has(el)) {
        seenSmall.add(el);
        const inUi = Boolean(
          el.closest(
            '[data-testid="control-dock"], [data-testid="phase-chip"], [data-testid="timer-badge"], [data-testid="goal-progress"], [data-testid="parts-tray"], [data-testid="sim-controls"], [data-testid="lock-badge"]',
          ),
        );
        violations.push({
          rule: inUi ? 'R8/R9' : 'R9',
          selector: describeEl(el),
          detail: `font-size ${fs.toFixed(1)}px < 24px (text: "${txt.slice(0, 30)}")`,
        });
      }

      // R12 / R13 contrast for visible text
      if (!el.closest('[data-testid="caption"]') && !seenLowContrast.has(el)) {
        const fgRaw = parseColor(cs.color);
        const bg = resolveBackground(el);
        const ratio = contrastRatio(compositeOver(fgRaw, bg), bg);
        const isDisabled = Boolean(el.closest('button:disabled, [aria-disabled="true"]'));
        if (!isDisabled) {
          const minRatio = highContrast ? 7.0 : 4.5;
          if (ratio < minRatio) {
            seenLowContrast.add(el);
            violations.push({
              rule: highContrast ? 'R13' : 'R12',
              selector: describeEl(el),
              detail: `text contrast ${ratio.toFixed(2)}:1 < ${minRatio}:1 (fg=${cs.color}, text="${txt.slice(0, 24)}")`,
            });
          }
        }
      }
    }

    // R12 (WCAG 1.4.11: borders that identify a control >= 3:1; icons >= 3:1) & R13 (high-contrast borders 2px)
    // Purely decorative container dividers (e.g. table row borders, non-control cards) are exempt under R12.
    const controlBorderSelectors = [
      'button',
      'input',
      'select',
      'textarea',
      '[data-testid="quiz-tile"]',
      '[role="group"]',
      '[data-testid="parts-tray"] button',
      '[data-testid="part-toolbar"] button',
      // Floating control toolbars/panels that define interactive boundaries in presentation:
      '[data-testid="teacher-controls"]',
      '[data-testid="parts-tray"]',
      '[data-testid="sim-controls"]',
      '[data-testid="part-toolbar"]',
      '[data-testid="timer-panel"]',
      '[data-testid="camera-menu"]',
      '[data-testid="hint-card"]',
    ].join(', ');
    const borderTargets = [...document.querySelectorAll(controlBorderSelectors)].filter((el) => !isHiddenOrSrOnly(el));
    for (const el of borderTargets) {
      const cs = getComputedStyle(el);
      const bw = parseFloat(cs.borderTopWidth);
      const bColor = parseColor(cs.borderTopColor);
      const isDisabled = (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true';
      if (bw > 0 && bColor[3] > 0.1 && !isDisabled) {
        const parentBg = el.parentElement ? resolveBackground(el.parentElement) : ([255, 255, 255] as [number, number, number]);
        const bRatio = contrastRatio(compositeOver(bColor, parentBg), parentBg);
        if (bRatio < 3.0) {
          violations.push({
            rule: highContrast ? 'R13' : 'R12',
            selector: describeEl(el),
            detail: `border contrast ${bRatio.toFixed(2)}:1 < 3:1 (border-color=${cs.borderTopColor})`,
          });
        }
        if (highContrast && bw < 2) {
          violations.push({
            rule: 'R13',
            selector: describeEl(el),
            detail: `high-contrast border-width ${bw}px < 2px`,
          });
        }
      }
      // Check visible icons inside enabled buttons
      if (el.tagName === 'BUTTON' && !isDisabled) {
        const svg = el.querySelector('svg');
        if (svg) {
          const fg = parseColor(getComputedStyle(svg).color);
          const bg = resolveBackground(el);
          const iRatio = contrastRatio(compositeOver(fg, bg), bg);
          if (iRatio < 3.0) {
            violations.push({
              rule: highContrast ? 'R13' : 'R12',
              selector: `${describeEl(el)} svg`,
              detail: `icon contrast ${iRatio.toFixed(2)}:1 < 3:1`,
            });
          }
        }
      }
    }

    // R10 & R11: Click targets >= 56x56 and gaps >= 12px
    const targetGroups: { name: string; root: Element | null }[] = [
      { name: 'control-dock', root: document.querySelector('[data-testid="control-dock"]') },
      { name: 'quiz', root: kind === 'quiz' ? document.querySelector('article') : null },
      { name: 'parts-tray', root: document.querySelector('[data-testid="parts-tray"]') },
      { name: 'part-toolbar', root: document.querySelector('[data-testid="part-toolbar"]') },
      { name: 'sim-controls', root: document.querySelector('[data-testid="sim-controls"]') },
    ];
    for (const grp of targetGroups) {
      if (!grp.root) continue;
      const btns = [...grp.root.querySelectorAll('button, [role="button"]')].filter((b) => !isHiddenOrSrOnly(b));
      const boxes = btns.map((el) => ({ el, r: el.getBoundingClientRect() }));
      for (const { el, r } of boxes) {
        const minDim = Math.min(r.width, r.height);
        if (minDim < metrics.minTargetSize) metrics.minTargetSize = minDim;
        if (r.width < 55.5 || r.height < 55.5) {
          violations.push({
            rule: 'R10',
            selector: `${grp.name} -> ${describeEl(el)}`,
            detail: `target ${r.width.toFixed(1)}×${r.height.toFixed(1)}px < 56×56px`,
          });
        }
      }
      // Check pairwise gaps between adjacent targets in the same row/column
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!.r;
          const b = boxes[j]!.r;
          const sameRow = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 8;
          const sameCol = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 8;
          let gap: number | null = null;
          if (sameRow) {
            gap = a.right <= b.left ? b.left - a.right : b.right <= a.left ? a.left - b.right : 0;
          } else if (sameCol) {
            gap = a.bottom <= b.top ? b.top - a.bottom : b.bottom <= a.top ? a.top - b.bottom : 0;
          }
          if (gap !== null && gap < 60) {
            // Only consider genuinely adjacent buttons (ignore distant buttons separated by others)
            const hasBetween = boxes.some((c, k) => {
              if (k === i || k === j) return false;
              if (sameRow) {
                const left = Math.min(a.right, b.right);
                const right = Math.max(a.left, b.left);
                return c.r.left >= left - 2 && c.r.right <= right + 2 && Math.min(a.bottom, c.r.bottom) > Math.max(a.top, c.r.top);
              }
              const top = Math.min(a.bottom, b.bottom);
              const bottom = Math.max(a.top, b.top);
              return c.r.top >= top - 2 && c.r.bottom <= bottom + 2 && Math.min(a.right, c.r.right) > Math.max(a.left, c.r.left);
            });
            if (!hasBetween) {
              if (gap < metrics.minTargetGap) metrics.minTargetGap = gap;
              if (gap < 11.5) {
                violations.push({
                  rule: 'R11',
                  selector: `${grp.name}: ${describeEl(boxes[i]!.el)} <-> ${describeEl(boxes[j]!.el)}`,
                  detail: `gap ${gap.toFixed(1)}px < 12px`,
                });
              }
            }
          }
        }
      }
    }

    // R16: At 150% scale, check clipping / overflow / viewport bounds
    if (scale === 150) {
      const checkEls = [
        ...document.querySelectorAll(
          '[data-testid="phase-chip"], [data-testid="goal-progress"], [data-testid="caption"], [data-testid="control-dock"], [data-testid="parts-tray"], [data-testid="sim-controls"], #step-title, [data-testid="quiz-question"], [data-testid="quiz-tile"]',
        ),
      ].filter((el) => !isHiddenOrSrOnly(el));
      for (const el of checkEls) {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const horizOverflow = el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll';
        const vertOverflow = el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll';
        if (horizOverflow || vertOverflow) {
          violations.push({
            rule: 'R16',
            selector: describeEl(el),
            detail: `overflows container (scroll ${el.scrollWidth}×${el.scrollHeight} vs client ${el.clientWidth}×${el.clientHeight})`,
          });
        }
        if (r.left < -2 || r.top < -2 || r.right > window.innerWidth + 2 || r.bottom > window.innerHeight + 2) {
          // Ignore scrolled content inside the non-3D scrollable slide body if it can scroll cleanly
          const inScrollMain = Boolean(el.closest('.overflow-auto'));
          if (!inScrollMain) {
            violations.push({
              rule: 'R16',
              selector: describeEl(el),
              detail: `extends outside 1920×1080 viewport (rect: L=${r.left.toFixed(0)}, T=${r.top.toFixed(0)}, R=${r.right.toFixed(0)}, B=${r.bottom.toFixed(0)})`,
            });
          }
        }
      }
    }

    return { violations, metrics };
  }, opts);
}

test.describe('Stage 4 Readability Checklist (1920×1080, ?present=1)', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  for (const scale of [100, 150] as const) {
    test.describe(`Font scale ${scale}%`, () => {
      for (const sample of SAMPLES) {
        test(`${sample.slug} (${sample.band}) @ ${scale}% — R1–R12${scale === 150 ? ' + R16' : ''}`, async ({ page }) => {
          test.setTimeout(120_000);
          await setScaleAndContrast(page, scale, false);

          const allViolations: string[] = [];

          for (const kind of STEP_KINDS) {
            const stepId = sample.steps[kind];
            const url = `./#/labs/making/lessons/${sample.slug}/${stepId}?band=${sample.band}&present=1`;
            await page.goto(url);
            await waitForStepReady(page, kind);

            if (scale === 150) {
              await expect(page.locator('html')).toHaveAttribute('data-scale', '150');
            }

            if (scale === 100) {
              await page.screenshot({
                path: join(SCREENSHOT_DIR, `${sample.slug}-${sample.band}-${kind}-100.png`),
              });
            } else if (sample.slug === 'gear-car-01') {
              await page.screenshot({
                path: join(SCREENSHOT_DIR, `${sample.slug}-${sample.band}-${kind}-150.png`),
              });
            }

            const result = await auditStepReadability(page, { kind, scale, highContrast: false });
            for (const v of result.violations) {
              allViolations.push(`[${sample.slug}/${stepId}(${kind})@${scale}%] ${v.rule} ${v.selector}: ${v.detail}`);
            }
          }

          expect(allViolations, `Readability violations for ${sample.slug}@${scale}%:\n${allViolations.join('\n')}`).toEqual([]);
        });
      }
    });
  }

  test('R2 exhaustive: all assemble and experiment captions across all lessons × bands render <= 32 chars/line at 100% and 150%', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const lessonsDir = join(process.cwd(), 'content/labs/making');
    const files = readdirSync(lessonsDir).filter((f) => f.endsWith('.json') && f !== 'lab.json').sort();

    type Localised = string | { ko: string } | Partial<Record<Band, string | { ko: string }>> | { byBand?: Partial<Record<Band, string | { ko: string }>>; ko?: string };
    const resolveCaption = (raw: Localised | undefined, band: Band): string => {
      if (!raw) return '';
      if (typeof raw === 'string') return raw;
      if ('ko' in raw && typeof raw.ko === 'string') return raw.ko;
      const byBand = ('byBand' in raw && raw.byBand ? raw.byBand : raw) as Partial<Record<Band, string | { ko: string }>>;
      const picked = byBand[band] ?? byBand['g3-4'] ?? byBand['g5-6'] ?? byBand['g1-2'];
      if (!picked) return '';
      return typeof picked === 'string' ? picked : picked.ko;
    };

    const captions: { id: string; text: string }[] = [];
    for (const file of files) {
      const lesson = JSON.parse(readFileSync(join(lessonsDir, file), 'utf8')) as {
        id: string;
        gradeBands: Band[];
        steps: { id: string; kind: string; onlyForBands?: Band[]; instruction?: Localised; question?: Localised }[];
      };
      for (const band of lesson.gradeBands) {
        for (const step of lesson.steps) {
          if (step.onlyForBands && !step.onlyForBands.includes(band)) continue;
          if (step.kind !== 'assemble' && step.kind !== 'experiment') continue;
          const text = resolveCaption(step.kind === 'assemble' ? step.instruction : step.question, band).trim();
          if (text) captions.push({ id: `${lesson.id}/${band}/${step.id}`, text });
        }
      }
    }

    expect(captions.length).toBeGreaterThanOrEqual(70);

    await setScaleAndContrast(page, 100, false);
    await page.goto('./#/labs/making/lessons/gear-car-01/build-01?band=g5-6&present=1');
    await waitForStepReady(page, 'assemble');

    for (const scale of [100, 150] as const) {
      if (scale === 150) {
        await page.evaluate(() => {
          document.documentElement.setAttribute('data-scale', '150');
        });
        await expect(page.locator('html')).toHaveAttribute('data-scale', '150');
      }

      const audit = await page.evaluate((items) => {
        const captionP = document.querySelector('[data-testid="caption"] p');
        if (!captionP) throw new Error('Missing caption paragraph');
        const fontSize = parseFloat(getComputedStyle(captionP).fontSize);
        let worstChars = 0;
        let worstId = '';
        let worstLine = '';
        let worstLines = 0;
        const violations: string[] = [];

        for (const item of items) {
          captionP.textContent = item.text;
          const lineBuckets: { top: number; chars: string }[] = [];
          const node = captionP.firstChild;
          if (node && node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent ?? '';
            for (let i = 0; i < text.length; i++) {
              const ch = text[i]!;
              if (ch === '\n' || ch === '\r') continue;
              const range = document.createRange();
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const rect = range.getClientRects()[0];
              if (!rect || rect.width === 0) continue;
              let bucket = lineBuckets.find((b) => Math.abs(b.top - rect.top) < fontSize * 0.45);
              if (!bucket) {
                bucket = { top: rect.top, chars: '' };
                lineBuckets.push(bucket);
              }
              bucket.chars += ch;
            }
          }
          lineBuckets.sort((a, b) => a.top - b.top);
          const maxChars = lineBuckets.reduce((m, b) => Math.max(m, b.chars.trim().length), 0);
          if (maxChars > worstChars) {
            worstChars = maxChars;
            worstId = item.id;
            worstLine = lineBuckets.map((b) => `${b.chars.trim()}(${b.chars.trim().length})`).join(' / ');
          }
          if (lineBuckets.length > worstLines) worstLines = lineBuckets.length;
          if (maxChars > 32) {
            violations.push(`${item.id}: ${maxChars} chars > 32 (${lineBuckets.map((b) => `"${b.chars.trim()}"`).join(' / ')})`);
          }
        }
        return { count: items.length, worstChars, worstId, worstLine, worstLines, violations };
      }, captions);

      testInfo.annotations.push({
        type: `r2-all-captions-${scale}`,
        description: `count=${audit.count}, worstChars=${audit.worstChars} (${audit.worstId}: ${audit.worstLine}), maxLines=${audit.worstLines}`,
      });
      expect(audit.violations, `R2 violations across all ${audit.count} captions at ${scale}%`).toEqual([]);
      expect(audit.worstChars, `Worst line chars at ${scale}%`).toBeLessThanOrEqual(32);
    }
  });

  test('R7 & R8 & R9 & R10 & R11: Open panels in presentation (HintCard, TimerPanel, CameraMenu, HelpOverlay, PartToolbar, LockBadge, Toast)', async ({ page }) => {
    test.setTimeout(90_000);
    await setScaleAndContrast(page, 100, false);
    // Visit intro first, then navigate in-app to build-02 so React Router history has a prior entry for the student-lock Back toast check
    await page.goto('./#/labs/making/lessons/gear-car-01/intro?band=g5-6&present=1');
    await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true', { timeout: 20_000 });
    await page.keyboard.press('Digit3');
    await expect(page).toHaveURL(/\/build-01\?band=g5-6&present=1$/);
    await page.waitForTimeout(280);
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/\/build-02\?band=g5-6&present=1$/);
    await waitForStepReady(page, 'assemble');

    const issues: string[] = [];

    // 1. Hint card (H): top-right full-viewport, clickable, never overlaps caption/dock, >= 28px
    await page.keyboard.press('h');
    const hintCard = page.getByTestId('hint-card');
    await expect(hintCard).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'panel-hint-card-100.png') });
    const hintCheck = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="hint-card"]');
      const caption = document.querySelector('[data-testid="caption"]');
      const dock = document.querySelector('[data-testid="control-dock"]');
      if (!card) return { missing: true, rect: null, captionRect: null, dockRect: null, textSizes: [] as { sel: string; fs: number; txt: string }[] };
      const r = card.getBoundingClientRect();
      const cr = caption?.getBoundingClientRect() ?? null;
      const dr = dock?.getBoundingClientRect() ?? null;
      const out: { sel: string; fs: number; txt: string }[] = [];
      const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = w.nextNode())) {
        const txt = (n.textContent ?? '').trim();
        if (!txt || !n.parentElement) continue;
        const fs = parseFloat(getComputedStyle(n.parentElement).fontSize);
        out.push({ sel: n.parentElement.tagName.toLowerCase(), fs, txt: txt.slice(0, 30) });
      }
      return {
        missing: false,
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
        captionRect: cr ? { top: cr.top, bottom: cr.bottom, left: cr.left, right: cr.right } : null,
        dockRect: dr ? { top: dr.top, bottom: dr.bottom, left: dr.left, right: dr.right } : null,
        textSizes: out,
      };
    });
    if (hintCheck.rect) {
      if (hintCheck.rect.bottom > 1080 || hintCheck.rect.top >= 1080 || hintCheck.rect.top < 0 || hintCheck.rect.right > 1920) {
        issues.push(
          `[HintCard] viewport clipping/offscreen: rect top=${hintCheck.rect.top.toFixed(0)}, bottom=${hintCheck.rect.bottom.toFixed(0)}, right=${hintCheck.rect.right.toFixed(0)}`,
        );
      }
      if (hintCheck.captionRect && hintCheck.rect.bottom > hintCheck.captionRect.top) {
        issues.push(
          `[HintCard] overlaps caption vertically: hint.bottom=${hintCheck.rect.bottom.toFixed(0)} > caption.top=${hintCheck.captionRect.top.toFixed(0)}`,
        );
      }
      if (hintCheck.dockRect && hintCheck.rect.bottom > hintCheck.dockRect.top) {
        issues.push(
          `[HintCard] overlaps control-dock vertically: hint.bottom=${hintCheck.rect.bottom.toFixed(0)} > dock.top=${hintCheck.dockRect.top.toFixed(0)}`,
        );
      }
      for (const item of hintCheck.textSizes) {
        if (item.fs < 28) {
          issues.push(`[HintCard] R7/R9 ${item.sel}("${item.txt}"): font-size ${item.fs.toFixed(1)}px < 28px`);
        }
      }
    }
    // Verify HintCard button is actually clickable and reveals hint 2/2
    const nextHintBtn = hintCard.getByRole('button', { name: /힌트 2\/2/ });
    await expect(nextHintBtn).toBeVisible();
    await nextHintBtn.click();
    await expect(hintCard.getByTestId('hint-list').locator('li')).toHaveCount(2);

    // 2. Timer panel (T): title >= 28px, presets single-line (no wrap on 5분/10분), gaps >= 12px
    await page.keyboard.press('t');
    await expect(page.getByTestId('timer-panel')).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'panel-timer-100.png') });
    const timerCheck = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid="timer-panel"]');
      if (!panel) return { texts: [] as { tag: string; fs: number; txt: string }[], titleFs: 0, wrappedPresets: [] as string[], minGap: Infinity };
      const texts: { tag: string; fs: number; txt: string }[] = [];
      const w = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = w.nextNode())) {
        const txt = (n.textContent ?? '').trim();
        if (!txt || !n.parentElement) continue;
        texts.push({ tag: n.parentElement.tagName.toLowerCase(), fs: parseFloat(getComputedStyle(n.parentElement).fontSize), txt: txt.slice(0, 20) });
      }
      const h2 = panel.querySelector('h2');
      const titleFs = h2 ? parseFloat(getComputedStyle(h2).fontSize) : 0;
      const wrappedPresets: string[] = [];
      const presetBtns = [...panel.querySelectorAll('button')].filter((b) => /^\d+분$/.test((b.textContent ?? '').trim()));
      for (const b of presetBtns) {
        const tn = b.firstChild;
        if (tn && tn.nodeType === Node.TEXT_NODE) {
          const range = document.createRange();
          range.selectNodeContents(tn);
          const rects = [...range.getClientRects()].filter((r) => r.width > 0);
          if (rects.length > 1) wrappedPresets.push((b.textContent ?? '').trim());
        }
      }
      // Check gaps between adjacent buttons in the preset grid and action row
      let minGap = Infinity;
      const rows = [...panel.querySelectorAll('div.grid, div.flex')];
      for (const row of rows) {
        const btns = [...row.children].filter((c) => c.tagName === 'BUTTON').map((c) => c.getBoundingClientRect());
        for (let i = 0; i < btns.length - 1; i++) {
          const g = btns[i + 1]!.left - btns[i]!.right;
          if (g >= 0 && g < minGap) minGap = g;
        }
      }
      return { texts, titleFs, wrappedPresets, minGap };
    });
    if (timerCheck.titleFs < 28) {
      issues.push(`[TimerPanel] R7 title h2 font-size ${timerCheck.titleFs.toFixed(1)}px < 28px`);
    }
    if (timerCheck.wrappedPresets.length > 0) {
      issues.push(`[TimerPanel] preset buttons wrapped onto multiple lines: ${timerCheck.wrappedPresets.join(', ')}`);
    }
    if (timerCheck.minGap < 11.5) {
      issues.push(`[TimerPanel] R11 button gap ${timerCheck.minGap.toFixed(1)}px < 12px`);
    }
    for (const item of timerCheck.texts) {
      if (item.fs < 24) {
        issues.push(`[TimerPanel] R8/R9 ${item.tag}("${item.txt}"): font-size ${item.fs.toFixed(1)}px < 24px`);
      }
    }
    await page.keyboard.press('Escape');

    // 3. Camera menu
    await wakeControlDock(page);
    await page.getByTestId('camera-menu-button').click();
    await expect(page.getByTestId('camera-menu')).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'panel-camera-menu-100.png') });
    const camCheck = await page.evaluate(() => {
      const menu = document.querySelector('[data-testid="camera-menu"]');
      if (!menu) return [];
      const btns = [...menu.querySelectorAll('button')];
      return btns.map((b) => {
        const r = b.getBoundingClientRect();
        return {
          txt: (b.textContent ?? '').trim(),
          w: r.width,
          h: r.height,
          fs: parseFloat(getComputedStyle(b).fontSize),
        };
      });
    });
    for (const b of camCheck) {
      if (b.fs < 24) issues.push(`[CameraMenu] R8 "${b.txt}": font-size ${b.fs.toFixed(1)}px < 24px`);
      if (b.w < 55.5 || b.h < 55.5) issues.push(`[CameraMenu] R10 "${b.txt}": ${b.w.toFixed(1)}×${b.h.toFixed(1)}px < 56×56px`);
    }
    await page.mouse.click(50, 50);

    // 4. Help overlay (?): screenshot + body td >= 28px, kbd & all text >= 24px
    await page.keyboard.press('Shift+Slash');
    await expect(page.getByTestId('shortcut-table')).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'panel-help-overlay-100.png') });
    const helpCheck = await page.evaluate(() => {
      const tbl = document.querySelector('[data-testid="shortcut-table"]');
      if (!tbl) return { cells: [] as { tag: string; fs: number; txt: string }[], bodyTds: [] as { fs: number; txt: string }[] };
      const cells: { tag: string; fs: number; txt: string }[] = [];
      const w = document.createTreeWalker(tbl, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = w.nextNode())) {
        const txt = (n.textContent ?? '').trim();
        if (!txt || !n.parentElement) continue;
        cells.push({ tag: n.parentElement.tagName.toLowerCase(), fs: parseFloat(getComputedStyle(n.parentElement).fontSize), txt: txt.slice(0, 20) });
      }
      const bodyTds = [...tbl.querySelectorAll('tr td:last-child')].map((td) => ({
        fs: parseFloat(getComputedStyle(td).fontSize),
        txt: (td.textContent ?? '').trim().slice(0, 20),
      }));
      return { cells, bodyTds };
    });
    const smallHelp = helpCheck.cells.filter((x) => x.fs < 24);
    if (smallHelp.length > 0) {
      issues.push(
        `[HelpOverlay] R9 ${smallHelp.length} text nodes below 24px (min=${Math.min(...smallHelp.map((x) => x.fs)).toFixed(1)}px, e.g. ${smallHelp[0]!.tag} "${smallHelp[0]!.txt}")`,
      );
    }
    const smallBodyTd = helpCheck.bodyTds.filter((x) => x.fs < 28);
    if (smallBodyTd.length > 0) {
      issues.push(
        `[HelpOverlay] R7 ${smallBodyTd.length} ShortcutTable description cells below 28px (min=${Math.min(...smallBodyTd.map((x) => x.fs)).toFixed(1)}px)`,
      );
    }
    await page.keyboard.press('Escape');

    // 5. PartToolbar gaps (>= 12px) and targets (>= 56px)
    const trayBtn = page.getByTestId('parts-tray').getByRole('button').first();
    await expect(trayBtn).toBeEnabled({ timeout: 15_000 });
    await trayBtn.focus();
    await page.keyboard.press('Enter');
    const wsBox = (await page.getByTestId('workspace').boundingBox())!;
    await page.mouse.click(wsBox.x + wsBox.width * 0.35, wsBox.y + wsBox.height * 0.45);
    const partToolbar = page.getByTestId('part-toolbar');
    await expect(partToolbar).toBeVisible({ timeout: 10_000 });
    const ptAudit = await partToolbar.evaluate((el) => {
      const btns = [...el.querySelectorAll('button')].map((b) => ({ r: b.getBoundingClientRect(), fs: parseFloat(getComputedStyle(b).fontSize), txt: (b.textContent ?? '').trim() }));
      let minGap = Infinity;
      for (let i = 0; i < btns.length - 1; i++) {
        const g = btns[i + 1]!.r.left - btns[i]!.r.right;
        if (g >= 0 && g < minGap) minGap = g;
      }
      return { btns, minGap };
    });
    if (ptAudit.minGap < 11.5) issues.push(`[PartToolbar] R11 button gap ${ptAudit.minGap.toFixed(1)}px < 12px`);
    for (const b of ptAudit.btns) {
      if (b.fs < 24) issues.push(`[PartToolbar] R8 "${b.txt}" font-size ${b.fs.toFixed(1)}px < 24px`);
      if (b.r.width < 55.5 || b.r.height < 55.5) issues.push(`[PartToolbar] R10 "${b.txt}" ${b.r.width.toFixed(1)}×${b.r.height.toFixed(1)}px < 56×56px`);
    }

    // 6. Lock badge (L) >= 24px + Toast outside player root >= 24px
    await page.keyboard.press('l');
    const lockBadge = page.getByTestId('lock-badge');
    await expect(lockBadge).toBeVisible();
    const lockFs = await lockBadge.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    if (lockFs < 24) {
      issues.push(`[LockBadge] R8/R9 [data-testid="lock-badge"]: font-size ${lockFs.toFixed(1)}px < 24px`);
    }
    // Trigger toast outside player root via blocked Back navigation while locked
    await page.evaluate(() => window.history.back());
    const toastMsg = page.getByText('선생님께 말씀하세요');
    await expect(toastMsg).toBeVisible({ timeout: 5_000 });
    const toastFs = await toastMsg.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    if (toastFs < 24) {
      issues.push(`[Toast] R9 toast outside player root: font-size ${toastFs.toFixed(1)}px < 24px`);
    }

    expect(issues, `Open panel readability violations:\n${issues.join('\n')}`).toEqual([]);
  });

  test('R7 & R8 & R9: Presentation text floors on EnergyBar, ResumeBanner, and PinDialog', async ({ page }) => {
    test.setTimeout(60_000);
    const issues: string[] = [];

    await page.addInitScript(() => {
      const payload = {
        state: {
          fontScale: 100,
          highContrast: false,
          motion: 'reduced',
          quality: 'low',
          sound: false,
          unlockMethod: 'pin',
          unlockPin: '2468',
          lastGrade: null,
          panelCollapsed: false,
          positions: {
            'making/gear-car-01': {
              labId: 'making',
              lessonSlug: 'gear-car-01',
              stepId: 'build-04',
              stepNumber: 6,
              band: 'g5-6',
              at: Date.now(),
            },
          },
          taught: [],
        },
        version: 1,
      };
      window.localStorage.setItem('tw:prefs:v1', JSON.stringify(payload));
    });

    // 1. ResumeBanner (>= 28px) & PinDialog (>= 24px) in presentation
    await page.goto('./#/labs/making/lessons/gear-car-01/intro?band=g5-6&present=1');
    await waitForStepReady(page, 'intro');
    const resumeBanner = page.getByTestId('resume-banner');
    await expect(resumeBanner).toBeVisible();
    const resumeFs = await resumeBanner.locator('span').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    if (resumeFs < 28) issues.push(`[ResumeBanner] R7 prompt font-size ${resumeFs.toFixed(1)}px < 28px`);

    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toBeVisible();
    await page.getByTestId('lock-badge').click();
    const pinInput = page.getByTestId('pin-input');
    await expect(pinInput).toBeVisible();
    await pinInput.fill('9999');
    await page.getByRole('button', { name: '풀기' }).click();
    await expect(page.getByText('PIN이 맞지 않아요. 다시 입력해요.')).toBeVisible();
    const pinSizes = await pinInput.evaluate((input) => {
      const form = input.closest('form');
      if (!form) return [];
      const out: { tag: string; fs: number; txt: string }[] = [];
      const w = document.createTreeWalker(form, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = w.nextNode())) {
        const txt = (n.textContent ?? '').trim();
        if (!txt || !n.parentElement) continue;
        out.push({ tag: n.parentElement.tagName.toLowerCase(), fs: parseFloat(getComputedStyle(n.parentElement).fontSize), txt: txt.slice(0, 24) });
      }
      return out;
    });
    for (const item of pinSizes) {
      if (item.fs < 24) issues.push(`[PinDialog] R9 ${item.tag}("${item.txt}"): font-size ${item.fs.toFixed(1)}px < 24px`);
    }
    // Unlock with right PIN before navigating to rubber-car-01
    await pinInput.fill('2468');
    await page.getByRole('button', { name: '풀기' }).click();
    await expect(page.getByTestId('lock-badge')).toHaveCount(0);

    // 2. EnergyBar in presentation (rubber-car-01/exp-winds) >= 24px
    await page.goto('./#/labs/making/lessons/rubber-car-01/exp-winds?band=g5-6&present=1');
    await waitForStepReady(page, 'experiment');
    const energyBar = page.getByTestId('energy-bar');
    await expect(energyBar).toBeVisible({ timeout: 15_000 });
    const energySizes = await energyBar.evaluate((el) => {
      const out: { tag: string; fs: number; txt: string }[] = [];
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = w.nextNode())) {
        const txt = (n.textContent ?? '').trim();
        if (!txt || !n.parentElement) continue;
        out.push({ tag: n.parentElement.tagName.toLowerCase(), fs: parseFloat(getComputedStyle(n.parentElement).fontSize), txt });
      }
      return out;
    });
    for (const item of energySizes) {
      if (item.fs < 24) issues.push(`[EnergyBar] R9 ${item.tag}("${item.txt}"): font-size ${item.fs.toFixed(1)}px < 24px`);
    }

    expect(issues, `Presentation text floor violations:\n${issues.join('\n')}`).toEqual([]);
  });

  test('R13: High-contrast mode (>= 7:1 text contrast & 2px borders)', async ({ page }) => {
    test.setTimeout(60_000);
    await setScaleAndContrast(page, 100, true);
    const allViolations: string[] = [];

    const checks: { slug: string; band: Band; stepId: string; kind: StepKind }[] = [
      { slug: 'gear-car-01', band: 'g5-6', stepId: 'intro', kind: 'intro' },
      { slug: 'gear-car-01', band: 'g5-6', stepId: 'build-01', kind: 'assemble' },
      { slug: 'gear-car-01', band: 'g5-6', stepId: 'exp-gear-pair', kind: 'experiment' },
      { slug: 'gear-car-01', band: 'g5-6', stepId: 'explain', kind: 'explain' },
      { slug: 'gear-car-01', band: 'g5-6', stepId: 'quiz', kind: 'quiz' },
    ];

    for (const c of checks) {
      await page.goto(`./#/labs/making/lessons/${c.slug}/${c.stepId}?band=${c.band}&present=1`);
      await waitForStepReady(page, c.kind);
      await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
      if (c.kind === 'assemble' || c.kind === 'quiz') {
        await page.screenshot({ path: join(SCREENSHOT_DIR, `high-contrast-${c.slug}-${c.kind}-100.png`) });
      }
      const res = await auditStepReadability(page, { kind: c.kind, scale: 100, highContrast: true });
      for (const v of res.violations) {
        allViolations.push(`[HC ${c.slug}/${c.stepId}] ${v.rule} ${v.selector}: ${v.detail}`);
      }
    }

    expect(allViolations, `High-contrast violations:\n${allViolations.join('\n')}`).toEqual([]);
  });

  test('R14: State not by colour alone (quiz reveal shows check/cross + text)', async ({ page }) => {
    await setScaleAndContrast(page, 100, false);
    await page.goto('./#/labs/making/lessons/gear-car-01/quiz?band=g5-6&present=1');
    await waitForStepReady(page, 'quiz');

    await page.keyboard.press('s');
    const correctTile = page.locator('[data-testid="quiz-tile"][data-state="correct"]').first();
    const wrongTile = page.locator('[data-testid="quiz-tile"][data-state="wrong"]').first();
    await expect(correctTile).toBeVisible();
    await expect(wrongTile).toBeVisible();

    await page.screenshot({ path: join(SCREENSHOT_DIR, 'quiz-revealed-r14.png') });

    // Correct tile has check icon + Korean label "정답"
    await expect(correctTile).toContainText('정답');
    await expect(correctTile.locator('svg')).toHaveCount(1);

    // Wrong tile has cross icon + Korean label "오답" + dashed border
    await expect(wrongTile).toContainText('오답');
    await expect(wrongTile.locator('svg')).toHaveCount(1);
    const wrongBorderStyle = await wrongTile.evaluate((el) => getComputedStyle(el).borderStyle);
    expect(wrongBorderStyle).toBe('dashed');
  });

  test('R15: Focus ring visible on Tab (3px solid, 2px offset)', async ({ page }) => {
    await setScaleAndContrast(page, 100, false);
    await page.goto('./#/labs/making/lessons/gear-car-01/quiz?band=g5-6&present=1');
    await waitForStepReady(page, 'quiz');

    // Tab until a visible button inside player receives :focus-visible
    let style: { width: string; style: string; offset: string; tag: string } | null = null;
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      style = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        if (!el.matches(':focus-visible')) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        const cs = getComputedStyle(el);
        return { width: cs.outlineWidth, style: cs.outlineStyle, offset: cs.outlineOffset, tag: el.tagName };
      });
      if (style) break;
    }

    expect(style, 'Expected a visible focus-visible element after Tab').not.toBeNull();
    expect(style!.width).toBe('3px');
    expect(style!.style).toBe('solid');
    expect(style!.offset).toBe('2px');
  });

  test('R17: Overlays (Blank screen >= 48px, Timer at 0 centred & >= 96px)', async ({ page }) => {
    await setScaleAndContrast(page, 100, false);
    await page.goto('./#/labs/making/lessons/gear-car-01/build-01?band=g5-6&present=1');
    await waitForStepReady(page, 'assemble');

    // Blank screen (B)
    await page.keyboard.press('b');
    const blank = page.getByTestId('blank-screen');
    await expect(blank).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'overlay-blank-screen-100.png') });
    const blankFs = await blank.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(blankFs, `Blank screen font-size ${blankFs}px >= 48px`).toBeGreaterThanOrEqual(48);
    await page.keyboard.press('Escape');
    await expect(blank).toBeHidden();

    // Timer at 0 overlay: seed sessionStorage with a timer expiring in 700ms and reload
    await page.evaluate(() => {
      window.sessionStorage.setItem(
        'tw:session:v1',
        JSON.stringify({
          state: {
            lessons: {},
            locked: false,
            timer: { durationSec: 60, endsAt: Date.now() + 700, remainingSec: 60 },
          },
          version: 1,
        }),
      );
    });
    await page.reload();
    const timeUp = page.getByTestId('time-up');
    await expect(timeUp).toBeVisible({ timeout: 5_000 });
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'overlay-time-up-100.png') });

    const timeUpMetrics = await timeUp.evaluate((el) => {
      const alert = el.querySelector('[role="alert"]');
      const clock = alert?.querySelector('span');
      const alertRect = alert?.getBoundingClientRect();
      return {
        clockFontSize: clock ? parseFloat(getComputedStyle(clock).fontSize) : 0,
        clockText: clock?.textContent?.trim() ?? '',
        centerX: alertRect ? alertRect.left + alertRect.width / 2 : 0,
        centerY: alertRect ? alertRect.top + alertRect.height / 2 : 0,
        vw: window.innerWidth,
        vh: window.innerHeight,
      };
    });
    expect(timeUpMetrics.clockText).toBe('00:00');
    expect(timeUpMetrics.clockFontSize).toBeGreaterThanOrEqual(96);
    expect(Math.abs(timeUpMetrics.centerX - timeUpMetrics.vw / 2)).toBeLessThanOrEqual(20);
    expect(Math.abs(timeUpMetrics.centerY - timeUpMetrics.vh / 2)).toBeLessThanOrEqual(20);
  });
});
