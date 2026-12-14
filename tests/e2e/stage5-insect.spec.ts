import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// The e2e build includes drafts (VITE_INCLUDE_DRAFTS), so a planned lab card shows 「곧 만나요」 only
// while the lab has no content at all (derived from content/labs, like stage6-qa's manifest).
const PLANNED_LAB_IDS = ['making', 'insect', 'plant', 'animal'] as const;
const COMING_SOON_LAB_COUNT = PLANNED_LAB_IDS.filter((id) => !existsSync(join(process.cwd(), 'content/labs', id, 'lab.json'))).length;

const SCREENSHOT_DIR = join(process.cwd(), 'docs/qa/stage5-screenshots');
const BASE = './#/labs/insect/lessons/insect-body-01';
const STEPS = ['intro', 'observe-ant', 'observe-spider', 'explain', 'quiz', 'wrap'] as const;

interface Violation {
  rule: string;
  selector: string;
  detail: string;
}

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

async function wakeControlDock(page: Page) {
  await page.mouse.move(960, 540);
  await page.mouse.move(972, 540);
  await expect(page.getByTestId('control-dock')).toHaveAttribute('data-visible', 'true');
  await page.waitForTimeout(350);
}

/**
 * Verifies the callout layout invariants (Stage 5 QA recheck #1, #2):
 * - every visible marker has a matching non-interactive anchor dot (`hotspot-anchor`);
 * - every displaced marker has an SVG leader (`hotspot-leader`) ending at its dot and starting on the circle's edge;
 * - markers do not overlap each other, any anchor dot, or presentation overlays (rail/chip/caption/detail/dock).
 */
async function assertCalloutGeometry(page: Page, opts: { presenting?: boolean } = {}) {
  const { presenting = true } = opts;
  const issues = await page.evaluate(({ isPresent }) => {
    const errs: string[] = [];
    const host = document.querySelector('[data-testid="specimen-host"]');
    if (!host) return ['Missing specimen-host'];
    const hostRect = host.getBoundingClientRect();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const m = 3.5 * rem;
    const half = m / 2;
    const rMin = half + 10 + 4;

    const markers = [...host.querySelectorAll<HTMLElement>('[data-testid="hotspot-marker"]')];
    const anchors = [...host.querySelectorAll<HTMLElement>('[data-testid="hotspot-anchor"]')];
    const leaders = [...host.querySelectorAll<SVGGElement>('[data-testid="hotspot-leader"]')];

    if (markers.length !== anchors.length) {
      errs.push(`marker count (${markers.length}) !== anchor count (${anchors.length})`);
    }

    const anchorMap = new Map<string, { el: HTMLElement; ax: number; ay: number; rect: DOMRect }>();
    for (const a of anchors) {
      const id = a.getAttribute('data-hotspot') ?? '';
      const cs = getComputedStyle(a);
      if (cs.pointerEvents !== 'none') errs.push(`anchor ${id} pointer-events is ${cs.pointerEvents}, expected none`);
      const rect = a.getBoundingClientRect();
      if (Math.abs(rect.width - rem) > 2 || Math.abs(rect.height - rem) > 2) {
        errs.push(`anchor ${id} size ${rect.width.toFixed(1)}×${rect.height.toFixed(1)}px expected ~${rem.toFixed(1)}px`);
      }
      anchorMap.set(id, {
        el: a,
        ax: rect.left + rect.width / 2 - hostRect.left,
        ay: rect.top + rect.height / 2 - hostRect.top,
        rect,
      });
    }

    const leaderMap = new Map<string, { x1: number; y1: number; x2: number; y2: number }>();
    for (const g of leaders) {
      const id = g.getAttribute('data-hotspot') ?? '';
      const line = g.querySelector('line');
      if (!line) {
        errs.push(`leader ${id} missing <line>`);
        continue;
      }
      leaderMap.set(id, {
        x1: Number(line.getAttribute('x1')),
        y1: Number(line.getAttribute('y1')),
        x2: Number(line.getAttribute('x2')),
        y2: Number(line.getAttribute('y2')),
      });
    }

    const markerBoxes: { id: string; rect: DOMRect }[] = [];
    for (const btn of markers) {
      const id = btn.getAttribute('data-hotspot') ?? '';
      const a = anchorMap.get(id);
      if (!a) {
        errs.push(`marker ${id} missing matching hotspot-anchor`);
        continue;
      }
      const rect = btn.getBoundingClientRect();
      markerBoxes.push({ id, rect });
      const circle = btn.querySelector<HTMLElement>('span');
      const cr = (circle ?? btn).getBoundingClientRect();
      const cx = cr.left + cr.width / 2 - hostRect.left;
      const cy = cr.top + cr.height / 2 - hostRect.top;
      const dist = Math.hypot(cx - a.ax, cy - a.ay);
      const leader = leaderMap.get(id);
      if (dist > rMin + 4) {
        if (!leader) {
          errs.push(`displaced marker ${id} (dist=${dist.toFixed(1)}px) has no leader`);
        } else {
          const endErr = Math.hypot(leader.x2 - a.ax, leader.y2 - a.ay);
          if (endErr > 3) {
            errs.push(`leader ${id} end (${leader.x2.toFixed(1)},${leader.y2.toFixed(1)}) != anchor (${a.ax.toFixed(1)},${a.ay.toFixed(1)}) err=${endErr.toFixed(1)}px`);
          }
          const startDist = Math.hypot(leader.x1 - cx, leader.y1 - cy);
          if (Math.abs(startDist - half) > 4) {
            errs.push(`leader ${id} start dist from circle centre ${startDist.toFixed(1)}px != radius ${half.toFixed(1)}px`);
          }
        }
      }
    }

    // No two markers overlap each other
    const overlaps = (a: DOMRect, b: DOMRect, tol = 2) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > tol && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tol;
    for (let i = 0; i < markerBoxes.length; i++) {
      for (let j = i + 1; j < markerBoxes.length; j++) {
        if (overlaps(markerBoxes[i]!.rect, markerBoxes[j]!.rect)) {
          errs.push(`markers ${markerBoxes[i]!.id} and ${markerBoxes[j]!.id} overlap`);
        }
      }
    }

    // No marker covers any anchor dot
    for (const mb of markerBoxes) {
      for (const [aid, a] of anchorMap) {
        const ax = a.rect.left + a.rect.width / 2;
        const ay = a.rect.top + a.rect.height / 2;
        if (ax > mb.rect.left + 2 && ax < mb.rect.right - 2 && ay > mb.rect.top + 2 && ay < mb.rect.bottom - 2) {
          errs.push(`marker ${mb.id} covers anchor dot ${aid}`);
        }
      }
    }

    // In presentation, no marker overlaps UI overlays (rail, phase chip, caption, detail, visible dock)
    if (isPresent) {
      const overlaySelectors = [
        '[data-testid="hotspot-rail"]',
        '[data-testid="phase-chip"]',
        '[data-testid="caption"]',
        '[data-testid="hotspot-detail"]',
        '[data-testid="control-dock"][data-visible="true"]',
      ];
      for (const sel of overlaySelectors) {
        const ov = document.querySelector<HTMLElement>(sel);
        if (!ov) continue;
        const or = ov.getBoundingClientRect();
        if (or.width === 0 || or.height === 0) continue;
        for (const mb of markerBoxes) {
          if (overlaps(mb.rect, or, 3)) {
            errs.push(`marker ${mb.id} overlaps overlay ${sel}`);
          }
        }
      }
    }

    return errs;
  }, { isPresent: presenting });

  expect(issues, `Callout geometry issues:\n${issues.join('\n')}`).toEqual([]);
}

/** Verifies every button in the open CameraMenu sits above all markers/dots/leaders via elementFromPoint. */
async function assertCameraMenuOnTop(page: Page) {
  const blocked = await page.evaluate(() => {
    const menu = document.querySelector('[data-testid="camera-menu"]');
    if (!menu) return ['camera-menu not open'];
    const errs: string[] = [];
    for (const btn of menu.querySelectorAll<HTMLButtonElement>('button')) {
      const r = btn.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const topEl = document.elementFromPoint(cx, cy);
      if (!topEl || !menu.contains(topEl)) {
        errs.push(`CameraMenu button "${btn.textContent?.trim()}" blocked at (${cx.toFixed(0)},${cy.toFixed(0)}) by ${topEl?.outerHTML.slice(0, 120) ?? 'null'}`);
      }
    }
    return errs;
  });
  expect(blocked, `CameraMenu stacking issues:\n${blocked.join('\n')}`).toEqual([]);
}

async function auditInsectReadability(
  page: Page,
  opts: {
    expectCaption?: boolean;
    expectDetail?: boolean;
    expectQuiz?: boolean;
    expectHelp?: boolean;
    scale: 100 | 150;
    highContrast?: boolean;
  },
): Promise<{
  violations: Violation[];
  metrics: {
    captionFontSize?: number;
    captionLines?: number;
    captionMaxChars?: number;
    captionContrast?: number;
    detailBodyFontSize?: number;
    minVisibleFontSize: number;
    minTargetSize: number;
    minTargetGap: number;
  };
}> {
  return page.evaluate(({ expectCaption, expectDetail, expectQuiz, expectHelp, scale, highContrast }) => {
    const violations: Violation[] = [];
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

    function compositeOver(fg: [number, number, number, number], bg: [number, number, number]): [number, number, number] {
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
      let acc: [number, number, number] = document.querySelector('[data-testid="specimen-host"], [data-testid="workspace"]')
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
      const aria = el.getAttribute('aria-label');
      if (aria) return `${tag}[aria-label="${aria}"]`;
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

    const metrics: {
      captionFontSize?: number;
      captionLines?: number;
      captionMaxChars?: number;
      captionContrast?: number;
      detailBodyFontSize?: number;
      minVisibleFontSize: number;
      minTargetSize: number;
      minTargetGap: number;
    } = {
      minVisibleFontSize: Infinity,
      minTargetSize: Infinity,
      minTargetGap: Infinity,
    };

    // R1, R2, R3: Prompt caption when expected
    if (expectCaption) {
      const captionWrap = document.querySelector('[data-testid="caption"]');
      const captionP = captionWrap?.querySelector('p');
      if (!captionWrap || !captionP) {
        violations.push({ rule: 'R1', selector: '[data-testid="caption"]', detail: 'Missing prompt caption' });
      } else {
        const cs = getComputedStyle(captionP);
        const fs = parseFloat(cs.fontSize);
        const fw = parseInt(cs.fontWeight, 10) || 400;
        metrics.captionFontSize = fs;
        if (fs < 40) violations.push({ rule: 'R1', selector: '[data-testid="caption"] p', detail: `font-size ${fs.toFixed(1)}px < 40px` });
        if (fw < 500) violations.push({ rule: 'R1', selector: '[data-testid="caption"] p', detail: `font-weight ${fw} < 500` });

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
            let bucket = lineBuckets.find((b) => Math.abs(b.top - rect.top) < fs * 0.45);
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
        metrics.captionMaxChars = maxChars;
        if (maxChars > 32) {
          violations.push({ rule: 'R2', selector: '[data-testid="caption"] p', detail: `max line chars ${maxChars} > 32` });
        }
        const wrapCs = getComputedStyle(captionWrap);
        const scrolls = wrapCs.overflowY === 'auto' || wrapCs.overflowY === 'scroll';
        if (scale === 100 && lineCount > 3) {
          violations.push({ rule: 'R2', selector: '[data-testid="caption"] p', detail: `rendered ${lineCount} lines > 3` });
        }
        if (scale === 150 && lineCount > 3 && !scrolls) {
          violations.push({ rule: 'R16', selector: '[data-testid="caption"] p', detail: `rendered ${lineCount} lines > 3 without scroll` });
        }
        const wrapBg = parseColor(wrapCs.backgroundColor);
        if (wrapBg[3] < 0.9) {
          violations.push({ rule: 'R3', selector: '[data-testid="caption"]', detail: `bg opacity ${(wrapBg[3] * 100).toFixed(1)}% < 90%` });
        }
        const fg = parseColor(cs.color);
        const bg = resolveBackground(captionWrap);
        const ratio = contrastRatio(compositeOver(fg, bg), bg);
        metrics.captionContrast = Number(ratio.toFixed(2));
        if (ratio < 7) {
          violations.push({ rule: 'R3', selector: '[data-testid="caption"] p', detail: `contrast ${ratio.toFixed(2)}:1 < 7:1` });
        }
      }
    }

    // R7: HotspotDetail panel body >= 28px
    if (expectDetail) {
      const detail = document.querySelector('[data-testid="hotspot-detail"]');
      if (!detail) {
        violations.push({ rule: 'R7', selector: '[data-testid="hotspot-detail"]', detail: 'Missing hotspot detail panel' });
      } else {
        const ps = [...detail.querySelectorAll('p')];
        for (const p of ps) {
          const fs = parseFloat(getComputedStyle(p).fontSize);
          metrics.detailBodyFontSize = Math.min(metrics.detailBodyFontSize ?? Infinity, fs);
          if (fs < 28) {
            violations.push({ rule: 'R7', selector: describeEl(p), detail: `panel body ${fs.toFixed(1)}px < 28px` });
          }
        }
      }
    }

    // R4 & R5: Quiz checks
    if (expectQuiz) {
      const qEl = document.querySelector('[data-testid="quiz-question"]');
      if (!qEl) {
        violations.push({ rule: 'R4', selector: '[data-testid="quiz-question"]', detail: 'Missing quiz question' });
      } else {
        const cs = getComputedStyle(qEl);
        const fs = parseFloat(cs.fontSize);
        const fw = parseInt(cs.fontWeight, 10) || 400;
        if (fs < 48) violations.push({ rule: 'R4', selector: '[data-testid="quiz-question"]', detail: `font-size ${fs.toFixed(1)}px < 48px` });
        if (fw < 700) violations.push({ rule: 'R4', selector: '[data-testid="quiz-question"]', detail: `font-weight ${fw} < 700` });
      }
      const tiles = [...document.querySelectorAll('[data-testid="quiz-tile"]')];
      for (const [idx, tile] of tiles.entries()) {
        const rect = tile.getBoundingClientRect();
        const fs = parseFloat(getComputedStyle(tile).fontSize);
        if (fs < 28) violations.push({ rule: 'R5', selector: `quiz-tile[${idx}]`, detail: `text ${fs.toFixed(1)}px < 28px` });
        if (rect.height < 56) violations.push({ rule: 'R5', selector: `quiz-tile[${idx}]`, detail: `height ${rect.height.toFixed(1)}px < 56px` });
      }
    }

    // R7: Help overlay body >= 28px & top-scrolled & two-column
    if (expectHelp) {
      const dialog = document.querySelector('dialog[open]');
      if (!dialog) {
        violations.push({ rule: 'R7', selector: 'dialog[open]', detail: 'Help overlay not open' });
      } else {
        const body = dialog.querySelector('[data-testid="dialog-body"]');
        if (body && body.scrollTop !== 0) {
          violations.push({ rule: 'R7', selector: '[data-testid="dialog-body"]', detail: `scrollTop=${body.scrollTop} !== 0` });
        }
        const cells = [...dialog.querySelectorAll('td')];
        for (const td of cells) {
          const fs = parseFloat(getComputedStyle(td).fontSize);
          if (fs < 28) {
            violations.push({ rule: 'R7', selector: describeEl(td), detail: `help row ${fs.toFixed(1)}px < 28px` });
            break;
          }
        }
        const tableWrap = dialog.querySelector('[data-testid="shortcut-table"]');
        if (tableWrap) {
          const cols = getComputedStyle(tableWrap).gridTemplateColumns.trim().split(/\s+/).filter(Boolean);
          if (cols.length !== 2) {
            violations.push({ rule: 'R7', selector: '[data-testid="shortcut-table"]', detail: `expected 2 columns in presentation, got ${cols.length} (${getComputedStyle(tableWrap).gridTemplateColumns})` });
          }
        }
      }
    }

    // R6: Step title where shown
    const titleEl = document.querySelector('#step-title');
    if (titleEl && !isHiddenOrSrOnly(titleEl)) {
      const cs = getComputedStyle(titleEl);
      const fs = parseFloat(cs.fontSize);
      const fw = parseInt(cs.fontWeight, 10) || 400;
      if (fw < 700) violations.push({ rule: 'R6', selector: '#step-title', detail: `font-weight ${fw} < 700` });
      if (scale === 100 && (fs < 48 || fs > 56)) {
        violations.push({ rule: 'R6', selector: '#step-title', detail: `font-size ${fs.toFixed(1)}px not in 48–56px` });
      }
      if (scale === 150 && fs < 48) {
        violations.push({ rule: 'R6', selector: '#step-title', detail: `font-size ${fs.toFixed(1)}px < 48px` });
      }
    }

    // Walk visible text nodes (R8, R9, R12, R13)
    const rootScope = expectHelp ? (document.querySelector('dialog[open]') ?? document.body) : document.body;
    const textWalker = document.createTreeWalker(rootScope, NodeFilter.SHOW_TEXT);
    const seenSmall = new Set<Element>();
    const seenLowContrast = new Set<Element>();
    let tn: Node | null;
    while ((tn = textWalker.nextNode())) {
      const txt = (tn.textContent ?? '').trim();
      if (!txt) continue;
      const el = tn.parentElement;
      if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION'].includes(el.tagName)) continue;
      if (isHiddenOrSrOnly(el)) continue;

      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize);
      if (fs < metrics.minVisibleFontSize) metrics.minVisibleFontSize = fs;

      if (fs < 24 && !seenSmall.has(el)) {
        seenSmall.add(el);
        violations.push({ rule: 'R8/R9', selector: describeEl(el), detail: `font-size ${fs.toFixed(1)}px < 24px ("${txt.slice(0, 24)}")` });
      }

      if (!el.closest('[data-testid="caption"]') && !seenLowContrast.has(el)) {
        const isDisabled = Boolean(el.closest('button:disabled, [aria-disabled="true"]'));
        if (!isDisabled) {
          const fg = parseColor(cs.color);
          const bg = resolveBackground(el);
          const ratio = contrastRatio(compositeOver(fg, bg), bg);
          const minRatio = highContrast ? 7.0 : 4.5;
          if (ratio < minRatio) {
            seenLowContrast.add(el);
            violations.push({
              rule: highContrast ? 'R13' : 'R12',
              selector: describeEl(el),
              detail: `text contrast ${ratio.toFixed(2)}:1 < ${minRatio}:1 ("${txt.slice(0, 24)}")`,
            });
          }
        }
      }
    }

    // R12 / R13 borders & icons
    const borderSelector = [
      'button',
      '[data-testid="hotspot-rail"]',
      '[data-testid="hotspot-detail"]',
      '[data-testid="hotspot-label"]',
      '[data-testid="teacher-controls"]',
      '[data-testid="camera-menu"]',
      '[data-testid="hint-card"]',
    ].join(', ');
    for (const el of [...rootScope.querySelectorAll(borderSelector)].filter((e) => !isHiddenOrSrOnly(e))) {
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
            detail: `border contrast ${bRatio.toFixed(2)}:1 < 3:1 (${cs.borderTopColor})`,
          });
        }
        if (highContrast && bw < 2) {
          violations.push({ rule: 'R13', selector: describeEl(el), detail: `high-contrast border ${bw}px < 2px` });
        }
      }
      if (el.tagName === 'BUTTON' && !isDisabled) {
        const svg = el.querySelector('svg');
        if (svg) {
          const fg = parseColor(getComputedStyle(svg).color);
          const bg = resolveBackground(el);
          const iRatio = contrastRatio(compositeOver(fg, bg), bg);
          if (iRatio < 3.0) {
            violations.push({ rule: highContrast ? 'R13' : 'R12', selector: `${describeEl(el)} svg`, detail: `icon contrast ${iRatio.toFixed(2)}:1 < 3:1` });
          }
        }
      }
    }

    // R12 non-text graphics contrast (>= 3:1) for callout anchor dots and SVG leader lines
    if (!expectHelp) {
      const canvasBg: [number, number, number] = [231, 235, 241]; // --color-viewport-bg #e7ebf1
      const darkSpecimen: [number, number, number] = [59, 42, 32]; // ant #3b2a20
      const white: [number, number, number] = [255, 255, 255];

      for (const g of [...document.querySelectorAll('[data-testid="hotspot-leader"]')]) {
        const lines = [...g.querySelectorAll('line')];
        if (lines.length < 2) {
          violations.push({ rule: 'R12', selector: describeEl(g), detail: `leader has ${lines.length} <line> elements, expected halo + stroke` });
          continue;
        }
        const haloColor = parseColor(getComputedStyle(lines[0]!).stroke);
        const strokeColor = parseColor(getComputedStyle(lines[1]!).stroke);
        const haloRgb = compositeOver(haloColor, canvasBg);
        const strokeRgb = compositeOver(strokeColor, haloRgb);
        const vsHalo = contrastRatio(strokeRgb, haloRgb);
        const vsCanvas = contrastRatio(compositeOver(strokeColor, canvasBg), canvasBg);
        const haloVsBody = contrastRatio(haloRgb, darkSpecimen);
        if (vsHalo < 3.0) {
          violations.push({ rule: highContrast ? 'R13' : 'R12', selector: describeEl(g), detail: `leader stroke vs halo contrast ${vsHalo.toFixed(2)}:1 < 3:1` });
        }
        if (vsCanvas < 3.0) {
          violations.push({ rule: highContrast ? 'R13' : 'R12', selector: describeEl(g), detail: `leader stroke vs canvas contrast ${vsCanvas.toFixed(2)}:1 < 3:1` });
        }
        if (haloVsBody < 3.0) {
          violations.push({ rule: highContrast ? 'R13' : 'R12', selector: describeEl(g), detail: `leader halo vs specimen contrast ${haloVsBody.toFixed(2)}:1 < 3:1` });
        }
      }

      for (const dot of [...document.querySelectorAll('[data-testid="hotspot-anchor"]')]) {
        const cs = getComputedStyle(dot);
        const borderRgb = compositeOver(parseColor(cs.borderTopColor), darkSpecimen);
        const borderVsBody = contrastRatio(borderRgb, darkSpecimen);
        if (borderVsBody < 3.0) {
          violations.push({ rule: highContrast ? 'R13' : 'R12', selector: describeEl(dot), detail: `anchor dot border vs specimen ${borderVsBody.toFixed(2)}:1 < 3:1` });
        }
        // Outer dark ring from box-shadow (rgb(20, 23, 28)) provides contrast on light canvas + against white border.
        // Tailwind emits transparent ring-slot placeholders first, so pick the non-transparent shadow color.
        const shadowColors = (cs.boxShadow.match(/rgba?\([^)]+\)/g) ?? [])
          .map((c) => parseColor(c))
          .filter((rgba) => rgba[3] > 0.1);
        if (shadowColors.length === 0) {
          violations.push({ rule: highContrast ? 'R13' : 'R12', selector: describeEl(dot), detail: `anchor dot missing outer contrast ring (box-shadow: ${cs.boxShadow})` });
        } else {
          const ringRgb = compositeOver(shadowColors[0]!, canvasBg);
          const ringVsCanvas = contrastRatio(ringRgb, canvasBg);
          const ringVsBorder = contrastRatio(ringRgb, white);
          if (ringVsCanvas < 3.0 || ringVsBorder < 3.0) {
            violations.push({
              rule: highContrast ? 'R13' : 'R12',
              selector: describeEl(dot),
              detail: `anchor dot outer ring contrast vs canvas ${ringVsCanvas.toFixed(2)}:1, vs white ${ringVsBorder.toFixed(2)}:1 (< 3:1)`,
            });
          }
        }
        if (dot.getAttribute('data-hollow') !== 'true') {
          const fillRgb = compositeOver(parseColor(cs.backgroundColor), white);
          const fillVsBorder = contrastRatio(fillRgb, white);
          if (fillVsBorder < 3.0) {
            violations.push({ rule: highContrast ? 'R13' : 'R12', selector: describeEl(dot), detail: `anchor dot fill vs border ${fillVsBorder.toFixed(2)}:1 < 3:1` });
          }
        }
      }
    }

    // R10 & R11 click targets >= 56×56px and gaps >= 12px
    const targetGroups: { name: string; root: Element | null }[] = expectHelp
      ? [{ name: 'help-dialog', root: document.querySelector('dialog[open]') }]
      : [
          { name: 'control-dock', root: document.querySelector('[data-testid="control-dock"]') },
          { name: 'hotspot-rail', root: document.querySelector('[data-testid="hotspot-rail"]') },
          { name: 'caption', root: document.querySelector('[data-testid="caption"]') },
          { name: 'hotspot-detail', root: document.querySelector('[data-testid="hotspot-detail"]') },
          { name: 'quiz', root: expectQuiz ? document.querySelector('article') : null },
        ];

    for (const grp of targetGroups) {
      if (!grp.root) continue;
      const btns = [...grp.root.querySelectorAll('button, [role="button"]')].filter((b) => !isHiddenOrSrOnly(b));
      const boxes = btns.map((el) => ({ el, r: el.getBoundingClientRect() }));
      for (const { el, r } of boxes) {
        const minDim = Math.min(r.width, r.height);
        if (minDim < metrics.minTargetSize) metrics.minTargetSize = minDim;
        if (r.width < 55.5 || r.height < 55.5) {
          violations.push({ rule: 'R10', selector: `${grp.name} -> ${describeEl(el)}`, detail: `target ${r.width.toFixed(1)}×${r.height.toFixed(1)}px < 56×56px` });
        }
      }
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!.r;
          const b = boxes[j]!.r;
          const sameRow = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 8;
          const sameCol = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 8;
          let gap: number | null = null;
          if (sameRow) gap = a.right <= b.left ? b.left - a.right : b.right <= a.left ? a.left - b.right : 0;
          else if (sameCol) gap = a.bottom <= b.top ? b.top - a.bottom : b.bottom <= a.top ? a.top - b.bottom : 0;
          if (gap !== null && gap < 60) {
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
                violations.push({ rule: 'R11', selector: `${grp.name}: ${describeEl(boxes[i]!.el)} <-> ${describeEl(boxes[j]!.el)}`, detail: `gap ${gap.toFixed(1)}px < 12px` });
              }
            }
          }
        }
      }
    }

    // Hotspot markers on canvas: each >= 56×56px
    if (!expectHelp) {
      for (const m of [...document.querySelectorAll('[data-testid="hotspot-marker"]')].filter((e) => !isHiddenOrSrOnly(e))) {
        const r = m.getBoundingClientRect();
        if (r.width < 55.5 || r.height < 55.5) {
          violations.push({ rule: 'R10', selector: describeEl(m), detail: `marker ${r.width.toFixed(1)}×${r.height.toFixed(1)}px < 56×56px` });
        }
      }
    }

    // R16: At 150% scale, check clipping / overflow / viewport bounds
    if (scale === 150) {
      const checkSel = expectHelp
        ? 'dialog[open], [data-testid="dialog-title"]'
        : '[data-testid="phase-chip"], [data-testid="caption"], [data-testid="hotspot-detail"], [data-testid="control-dock"], [data-testid="hotspot-rail"], #step-title, [data-testid="quiz-question"], [data-testid="quiz-tile"]';
      for (const el of [...document.querySelectorAll(checkSel)].filter((e) => !isHiddenOrSrOnly(e))) {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const horizOverflow = el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll';
        const vertOverflow = el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll';
        if (horizOverflow || vertOverflow) {
          violations.push({ rule: 'R16', selector: describeEl(el), detail: `overflows container (scroll ${el.scrollWidth}×${el.scrollHeight} vs client ${el.clientWidth}×${el.clientHeight})` });
        }
        if (r.left < -2 || r.top < -2 || r.right > window.innerWidth + 2 || r.bottom > window.innerHeight + 2) {
          const inScrollMain = Boolean(el.closest('.overflow-auto'));
          if (!inScrollMain) {
            violations.push({ rule: 'R16', selector: describeEl(el), detail: `outside viewport (L=${r.left.toFixed(0)}, T=${r.top.toFixed(0)}, R=${r.right.toFixed(0)}, B=${r.bottom.toFixed(0)})` });
          }
        }
      }
    }

    return { violations, metrics };
  }, opts);
}

test.describe('Stage 5 — Insect Lab Play-through & Features', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test('Lab picker -> Insect lesson list -> overview -> every step in g1-2 and g3-4 (normal and present)', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await setPrefs(page);

    // Home: Making + Insect enabled; labs without content disabled
    await page.goto('./');
    const insectLink = page.getByRole('link', { name: '곤충 실험실' });
    await expect(insectLink).toBeVisible();
    await expect(page.getByRole('link', { name: '만들기 실험실' })).toBeVisible();
    await expect(page.locator('[aria-disabled="true"]')).toHaveCount(COMING_SOON_LAB_COUNT);
    await expect(page.getByText('곧 만나요')).toHaveCount(COMING_SOON_LAB_COUNT);

    // Insect lab list & grade filters
    await insectLink.click();
    await expect(page).toHaveURL(/#\/labs\/insect$/);
    await expect(page.getByRole('heading', { name: '곤충 실험실' })).toBeVisible();
    await expect(page.getByRole('link', { name: /곤충의 몸 살펴보기/ })).toBeVisible();

    await page.getByRole('button', { name: '3학년' }).click();
    await expect(page.getByRole('link', { name: /곤충의 몸 살펴보기/ })).toBeVisible();
    await page.getByRole('button', { name: '5학년' }).click();
    await expect(page.getByRole('link', { name: /곤충의 몸 살펴보기/ })).toHaveCount(0);
    await page.getByRole('button', { name: '1학년' }).click();
    await page.getByRole('link', { name: /곤충의 몸 살펴보기/ }).click();
    await expect(page).toHaveURL(/#\/labs\/insect\/lessons\/insect-body-01\?band=g1-2$/);
    await page.getByRole('link', { name: '수업 시작' }).click();
    await expect(page).toHaveURL(/\/insect-body-01\/intro\?band=g1-2$/);

    // Walk every step in both bands × both modes
    for (const band of ['g1-2', 'g3-4'] as const) {
      for (const present of [false, true]) {
        for (const stepId of STEPS) {
          const url = `${BASE}/${stepId}?band=${band}${present ? '&present=1' : ''}`;
          await page.goto(url);
          await expect(page.getByTestId('player')).toHaveAttribute('data-present', String(present));
          // No assembly UI anywhere in insect lab
          await expect(page.getByTestId('parts-tray')).toHaveCount(0);
          await expect(page.getByTestId('workspace')).toHaveCount(0);

          if (stepId === 'observe-ant' || stepId === 'observe-spider') {
            await waitForSpecimenReady(page);
            const expectedCount = stepId === 'observe-ant' ? 6 : 4;
            await expect(page.getByTestId('hotspot-item')).toHaveCount(expectedCount);
            await expect(page.getByTestId('hotspot-marker')).toHaveCount(expectedCount);
            if (present) {
              await expect(page.getByTestId('hotspot-rail')).toBeVisible();
              await expect(page.getByTestId('caption')).toBeVisible();
              await expect(page.getByTestId('specimen-host')).toHaveAttribute('data-view-insets', /^\d+,\d+,\d+,\d+$/);
            }
          }
        }
      }
    }

    // Quiz counts & types: g1-2 has 4 items; g3-4 has 5 items including ordering
    await page.goto(`${BASE}/quiz?band=g1-2`);
    await expect(page.getByText('1 / 4')).toBeVisible();
    await page.keyboard.press('KeyS');
    await expect(page.getByText('맞아요! 곤충은 다리가 6개예요.')).toBeVisible();

    await page.goto(`${BASE}/quiz?band=g3-4`);
    await expect(page.getByText('1 / 5')).toBeVisible();
    // Advance to item 4 (q5: ordering — g3-4 items are q1, q3, q4, q5, q6)
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(320);
      await page.keyboard.press('ArrowRight');
      await expect(page.getByText(`${i + 2} / 5`)).toBeVisible();
    }
    await expect(page.getByText('머리부터 꼬리 쪽으로 순서대로 놓아 보세요.')).toBeVisible();
    await page.keyboard.press('KeyS');
    await expect(page.getByText('잘했어요! 머리, 가슴, 배 순서예요.')).toBeVisible();

    // Band-specific hotspot label: g1-2 "눈" vs g3-4 "겹눈"
    await page.goto(`${BASE}/observe-ant?band=g1-2`);
    await waitForSpecimenReady(page);
    await page.keyboard.press('KeyS');
    await expect(page.getByTestId('hotspot-item').nth(4)).toContainText('눈');
    await expect(page.getByTestId('hotspot-item').nth(4)).not.toContainText('겹눈');

    await page.goto(`${BASE}/observe-ant?band=g3-4`);
    await waitForSpecimenReady(page);
    await expect(page.getByTestId('hotspot-item').nth(4)).toContainText('겹눈');

    expect(errors).toEqual([]);
  });

  test('Hotspot reveal (tap marker/list, S/Enter/V/Shift+V, dock eye), focus/highlight, prompt nav, ✕ close, and F5 persistence', async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await setPrefs(page);

    await page.goto(`${BASE}/observe-ant?band=g3-4&present=1`);
    await waitForSpecimenReady(page);

    const markers = page.getByTestId('hotspot-marker');
    const anchors = page.getByTestId('hotspot-anchor');
    const items = page.getByTestId('hotspot-item');
    await expect(markers).toHaveCount(6);
    await expect(anchors).toHaveCount(6);
    await expect(items).toHaveCount(6);

    // Every DOM marker is >= 56px and numbered 1..6; unhighlighted anchor dots are solid
    for (let i = 0; i < 6; i++) {
      const m = markers.nth(i);
      const box = await m.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(55.5);
      expect(box!.height).toBeGreaterThanOrEqual(55.5);
      await expect(m).toContainText(String(i + 1));
      await expect(m).toHaveAttribute('data-revealed', 'false');
      await expect(anchors.nth(i)).toHaveAttribute('data-hollow', 'false');
    }
    await assertCalloutGeometry(page);

    // Prompt caption navigation (‹ › buttons)
    await expect(page.getByTestId('caption')).toContainText('몸은 몇 부분으로 나뉘어 있나요?');
    await expect(page.getByTestId('prompt-index')).toHaveText('1/3');
    const prevPrompt = page.getByRole('button', { name: '이전 질문' });
    const nextPrompt = page.getByRole('button', { name: '다음 질문' });
    await expect(prevPrompt).toBeDisabled();
    await nextPrompt.click();
    await expect(page.getByTestId('prompt-index')).toHaveText('2/3');
    await expect(page.getByTestId('caption')).toContainText('다리는 몇 개이고');
    await nextPrompt.click();
    await expect(page.getByTestId('prompt-index')).toHaveText('3/3');
    await expect(nextPrompt).toBeDisabled();
    await prevPrompt.click();
    await expect(page.getByTestId('prompt-index')).toHaveText('2/3');

    // Tap a DOM marker -> reveals, selects, replaces prompt with HotspotDetail, shifts camera, makes dot hollow
    const beforeAnchorPos = await anchors.nth(1).boundingBox();
    await markers.nth(1).click();
    await expect(markers.nth(1)).toHaveAttribute('data-revealed', 'true');
    await expect(anchors.nth(1)).toHaveAttribute('data-hollow', 'true');
    await expect(anchors.nth(0)).toHaveAttribute('data-hollow', 'false');
    await expect(items.nth(1)).toHaveAttribute('data-revealed', 'true');
    await expect(items.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('hotspot-detail')).toBeVisible();
    await expect(page.getByTestId('hotspot-detail')).toContainText('가슴');
    await expect(page.getByTestId('hotspot-detail')).toContainText('다리 6개가 모두 여기에 붙어 있어요.');
    await expect(page.getByTestId('caption')).toHaveCount(0);
    await assertCalloutGeometry(page);

    // ✕ closes detail panel and restores prompt caption at index 2/3
    await page.getByTestId('hotspot-detail-close').click();
    await expect(page.getByTestId('hotspot-detail')).toHaveCount(0);
    await expect(page.getByTestId('caption')).toContainText('다리는 몇 개이고');
    await expect(page.getByTestId('prompt-index')).toHaveText('2/3');

    // Tap a list item -> reveals + selects head (focuses camera, moving projected anchor positions)
    await items.nth(0).click();
    await expect(items.nth(0)).toHaveAttribute('data-revealed', 'true');
    await expect(anchors.nth(0)).toHaveAttribute('data-hollow', 'true');
    await expect(page.getByTestId('hotspot-detail')).toContainText('머리');
    await expect
      .poll(async () => {
        const p = await anchors.nth(1).boundingBox();
        return p && beforeAnchorPos ? Math.hypot(p.x - beforeAnchorPos.x, p.y - beforeAnchorPos.y) : 0;
      })
      .toBeGreaterThan(2);

    // V reveals next hidden label (index 2: abdomen)
    await page.keyboard.press('KeyV');
    await expect(items.nth(2)).toHaveAttribute('data-revealed', 'true');
    await expect(page.getByTestId('hotspot-detail')).toContainText('배');

    // S toggles all revealed -> all 6 revealed; S again -> hides all
    await page.keyboard.press('KeyS');
    for (let i = 0; i < 6; i++) await expect(items.nth(i)).toHaveAttribute('data-revealed', 'true');
    await page.keyboard.press('KeyS');
    for (let i = 0; i < 6; i++) await expect(items.nth(i)).toHaveAttribute('data-revealed', 'false');

    // Enter toggles all (blur focused button first so Enter reaches global dispatcher)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Enter');
    for (let i = 0; i < 6; i++) await expect(items.nth(i)).toHaveAttribute('data-revealed', 'true');

    // Shift+V hides all
    await page.keyboard.press('Shift+KeyV');
    for (let i = 0; i < 6; i++) await expect(items.nth(i)).toHaveAttribute('data-revealed', 'false');

    // Dock eye button toggles all
    await wakeControlDock(page);
    const dockEye = page.getByTestId('teacher-controls').getByRole('button', { name: /이름표 모두 보기/ });
    await dockEye.click();
    for (let i = 0; i < 6; i++) await expect(items.nth(i)).toHaveAttribute('data-revealed', 'true');
    await dockEye.click();
    for (let i = 0; i < 6; i++) await expect(items.nth(i)).toHaveAttribute('data-revealed', 'false');

    // F5 persistence per step: reveal 2 on ant, reload, verify preserved on ant and 0 on spider
    await items.nth(0).click();
    await items.nth(3).click();
    await expect(page.locator('[data-testid="hotspot-item"][data-revealed="true"]')).toHaveCount(2);
    await page.reload();
    await waitForSpecimenReady(page);
    await expect(page.locator('[data-testid="hotspot-item"][data-revealed="true"]')).toHaveCount(2);
    await expect(items.nth(0)).toHaveAttribute('data-revealed', 'true');
    await expect(items.nth(3)).toHaveAttribute('data-revealed', 'true');

    // Navigate to observe-spider -> independent reveal state (0 revealed)
    await page.goto(`${BASE}/observe-spider?band=g3-4&present=1`);
    await waitForSpecimenReady(page);
    await expect(page.locator('[data-testid="hotspot-item"][data-revealed="true"]')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('Student lock: teacher keys S/V/Shift+V and "모두 보기" off, tap reveal works, camera keys Q/E +/- 0/C stay on', async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await setPrefs(page);

    await page.goto(`${BASE}/observe-ant?band=g3-4&present=1`);
    await waitForSpecimenReady(page);

    // Engage student lock
    await page.keyboard.press('KeyL');
    await expect(page.getByTestId('lock-badge')).toBeVisible();
    await expect(page.getByTestId('teacher-controls')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /이름표 모두 보기/ })).toHaveCount(0);

    // Teacher keys S, V, Shift+V, Enter do nothing
    await page.keyboard.press('KeyS');
    await page.keyboard.press('KeyV');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-testid="hotspot-item"][data-revealed="true"]')).toHaveCount(0);

    // Student can tap to reveal
    await page.getByTestId('hotspot-item').nth(0).click();
    await expect(page.getByTestId('hotspot-item').nth(0)).toHaveAttribute('data-revealed', 'true');
    await expect(page.getByTestId('hotspot-detail')).toContainText('머리');

    // Shift+V still blocked in student mode (does not hide)
    await page.keyboard.press('Shift+KeyV');
    await expect(page.getByTestId('hotspot-item').nth(0)).toHaveAttribute('data-revealed', 'true');

    // Close detail and reset camera (0) so we measure clean camera motion on Q/E, +/-, 0/C.
    // Measure `hotspot-anchor` (exact projected 3D anchor dot) rather than `hotspot-marker` (which
    // snaps to discrete callout slots around the specimen) and wait for Digit0's reset frame to
    // actually move the anchor off the head-focused position before taking the baseline.
    await page.getByTestId('hotspot-detail-close').click();
    await expect(page.getByTestId('caption')).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

    const anchor0 = page.getByTestId('hotspot-anchor').nth(0);
    const anchor2 = page.getByTestId('hotspot-anchor').nth(2);
    const readAnchor = async (loc: typeof anchor0) => {
      const b = await loc.boundingBox();
      return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
    };
    const focusedA0 = await readAnchor(anchor0);
    expect(focusedA0).toBeTruthy();

    await page.keyboard.press('Digit0');
    await expect
      .poll(async () => {
        const cur = await readAnchor(anchor0);
        return cur ? Math.hypot(cur.x - focusedA0!.x, cur.y - focusedA0!.y) : 0;
      })
      .toBeGreaterThan(20);
    await page.waitForTimeout(100);
    const initA0 = await readAnchor(anchor0);
    const initA2 = await readAnchor(anchor2);
    expect(initA0 && initA2).toBeTruthy();

    // Q orbits camera (head & abdomen projected anchor positions shift)
    await page.keyboard.press('KeyQ');
    await page.keyboard.press('KeyQ');
    await expect
      .poll(async () => {
        const p = await readAnchor(anchor0);
        return p ? Math.hypot(p.x - initA0!.x, p.y - initA0!.y) : 0;
      })
      .toBeGreaterThan(10);

    // E orbits back to the original view
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyE');
    await expect
      .poll(async () => {
        const p = await readAnchor(anchor0);
        return p ? Math.hypot(p.x - initA0!.x, p.y - initA0!.y) : Infinity;
      })
      .toBeLessThan(5);

    // '+' zooms in (head-to-abdomen screen distance increases), '-' zooms out
    const distBefore = Math.hypot(initA0!.x - initA2!.x, initA0!.y - initA2!.y);
    await page.keyboard.press('Equal');
    await page.keyboard.press('Equal');
    let distIn = 0;
    await expect
      .poll(async () => {
        const p0 = await readAnchor(anchor0);
        const p2 = await readAnchor(anchor2);
        distIn = p0 && p2 ? Math.hypot(p0.x - p2.x, p0.y - p2.y) : 0;
        return distIn;
      })
      .toBeGreaterThan(distBefore + 10);

    await page.keyboard.press('Minus');
    await page.keyboard.press('Minus');
    await page.keyboard.press('Minus');
    await expect
      .poll(async () => {
        const p0 = await readAnchor(anchor0);
        const p2 = await readAnchor(anchor2);
        return p0 && p2 ? Math.hypot(p0.x - p2.x, p0.y - p2.y) : Infinity;
      })
      .toBeLessThan(distIn - 10);

    // 0 resets camera back to default distance
    await page.keyboard.press('Digit0');
    await expect
      .poll(async () => {
        const p0 = await readAnchor(anchor0);
        const p2 = await readAnchor(anchor2);
        return p0 && p2 ? Math.abs(Math.hypot(p0.x - p2.x, p0.y - p2.y) - distBefore) : Infinity;
      })
      .toBeLessThan(10);

    // C also resets camera after orbit
    await page.keyboard.press('KeyQ');
    await page.keyboard.press('KeyQ');
    await expect
      .poll(async () => {
        const p = await readAnchor(anchor0);
        return p ? Math.hypot(p.x - initA0!.x, p.y - initA0!.y) : 0;
      })
      .toBeGreaterThan(10);
    await page.keyboard.press('KeyC');
    await expect
      .poll(async () => {
        const p = await readAnchor(anchor0);
        return p ? Math.hypot(p.x - initA0!.x, p.y - initA0!.y) : Infinity;
      })
      .toBeLessThan(5);

    expect(errors).toEqual([]);
  });

  for (const scale of [100, 150] as const) {
    test(`Help overlay opens at top and uses two columns in presentation (${scale}%)`, async ({ page }) => {
      test.setTimeout(60_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      mkdirSync(SCREENSHOT_DIR, { recursive: true });

      await setPrefs(page, { fontScale: scale });
      await page.goto(`${BASE}/observe-ant?band=g3-4&present=1`);
      await waitForSpecimenReady(page);
      if (scale === 150) await expect(page.locator('html')).toHaveAttribute('data-scale', '150');
      await page.keyboard.press('Shift+Slash');
      const dialog = page.locator('dialog[open]');
      await expect(dialog).toBeVisible();
      await page.waitForTimeout(200);

      const check = await page.evaluate(() => {
        const body = document.querySelector('[data-testid="dialog-body"]');
        const title = document.querySelector('[data-testid="dialog-title"]');
        const table = document.querySelector('[data-testid="shortcut-table"]');
        const tr = title?.getBoundingClientRect();
        const cols = table ? getComputedStyle(table).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length : 0;
        return {
          scrollTop: body?.scrollTop ?? -1,
          titleVisible: Boolean(tr && tr.top >= 0 && tr.bottom <= window.innerHeight),
          cols,
        };
      });
      expect(check.scrollTop).toBe(0);
      expect(check.titleVisible).toBe(true);
      expect(check.cols).toBe(2);

      await page.screenshot({ path: join(SCREENSHOT_DIR, `help-overlay-present-${scale}.png`) });
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }

  for (const specimen of ['insect', 'spider'] as const) {
    test(`Dev demo route works: #/dev/workspace?specimen=${specimen}`, async ({ page }) => {
      test.setTimeout(60_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await setPrefs(page);
      await page.goto(`./#/dev/workspace?specimen=${specimen}`);
      await expect(page.getByTestId('specimen-demo')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('specimen-workspace')).toHaveAttribute('data-specimen', specimen);
      await expect(page.getByTestId('specimen-workspace').locator('canvas')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('specimen-log')).toContainText('ready', { timeout: 15_000 });
      await page.getByRole('button', { name: 'top' }).click();
      await page.waitForTimeout(200);
      await page.getByRole('button', { name: 'reset' }).click();
      await page.waitForTimeout(200);
      expect(errors).toEqual([]);
    });
  }

  test('Dev demo route updates live on hashchange without reload (QA S5 #4)', async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await setPrefs(page);

    await page.goto('./#/dev/workspace?specimen=insect');
    await expect(page.getByTestId('specimen-workspace')).toHaveAttribute('data-specimen', 'insect', { timeout: 20_000 });
    await expect(page.getByTestId('specimen-log')).toContainText('ready', { timeout: 15_000 });

    // Mark the window object so we prove no full document reload occurred
    await page.evaluate(() => {
      (window as unknown as { __noReloadMarker?: string }).__noReloadMarker = 'alive';
      window.location.hash = '#/dev/workspace?specimen=spider';
    });
    await expect(page.getByTestId('specimen-workspace')).toHaveAttribute('data-specimen', 'spider', { timeout: 20_000 });
    await expect(page.getByTestId('specimen-log')).toContainText('ready', { timeout: 15_000 });
    expect(await page.evaluate(() => (window as unknown as { __noReloadMarker?: string }).__noReloadMarker)).toBe('alive');

    await page.evaluate(() => {
      window.location.hash = '#/dev/workspace?specimen=insect';
    });
    await expect(page.getByTestId('specimen-workspace')).toHaveAttribute('data-specimen', 'insect', { timeout: 20_000 });
    expect(await page.evaluate(() => (window as unknown as { __noReloadMarker?: string }).__noReloadMarker)).toBe('alive');
    expect(errors).toEqual([]);
  });
});

test.describe('Stage 5 — Specimen Visuals & Presentation Framing Screenshots', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  for (const specimen of ['insect', 'spider'] as const) {
    test(`Capture clean specimen angles (${specimen}) for scientific accuracy review`, async ({ page }) => {
      test.setTimeout(60_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await setPrefs(page);

      await page.goto(`./#/dev/workspace?specimen=${specimen}`);
      await expect(page.getByTestId('specimen-demo')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('specimen-log')).toContainText('ready', { timeout: 15_000 });
      await page.waitForTimeout(350);

      // With labels on: side-left (default) and top
      await page.screenshot({ path: join(SCREENSHOT_DIR, `demo-${specimen}-side-left-labels.png`) });
      await page.getByRole('button', { name: 'top' }).click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: join(SCREENSHOT_DIR, `demo-${specimen}-top-labels.png`) });

      // Turn labels off for clean morphology inspection
      await page.getByRole('button', { name: 'labels' }).click();
      for (const preset of ['side-left', 'top', 'front', 'overview'] as const) {
        await page.getByRole('button', { name: preset }).click();
        await page.waitForTimeout(350);
        await page.screenshot({ path: join(SCREENSHOT_DIR, `demo-${specimen}-${preset}-clean.png`) });
      }
      expect(errors).toEqual([]);
    });
  }

  for (const scale of [100, 150] as const) {
    test(`Presentation framing at 1920×1080 (${scale}%): Ant — no selection, hotspots, presets, all labels`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await setPrefs(page, { fontScale: scale });

      await page.goto(`${BASE}/observe-ant?band=g3-4&present=1`);
      await waitForSpecimenReady(page);
      if (scale === 150) await expect(page.locator('html')).toHaveAttribute('data-scale', '150');
      await wakeControlDock(page);
      const antInsets = await page.getByTestId('specimen-host').getAttribute('data-view-insets');
      expect(antInsets).toMatch(/^\d+,\d+,\d+,\d+$/);
      const [top, , bottom, left] = antInsets!.split(',').map(Number);
      expect(top).toBeGreaterThan(0);
      expect(bottom).toBeGreaterThan(0);
      expect(left).toBeGreaterThan(0);

      await page.screenshot({ path: join(SCREENSHOT_DIR, `ant-present-${scale}-noselect.png`) });
      await assertCalloutGeometry(page);

      // All labels revealed in default (side-left), top, and side-right views
      await page.keyboard.press('KeyS');
      await page.waitForTimeout(350);
      await assertCalloutGeometry(page);
      if (scale === 150) {
        // QA S5 #3: at 150% in presentation, non-selected revealed markers are compact (number-only)
        await expect(page.locator('[data-testid="hotspot-marker"][data-compact="true"]')).toHaveCount(6);
        await expect(page.getByTestId('hotspot-label')).toHaveCount(0);
      }
      await page.screenshot({ path: join(SCREENSHOT_DIR, `ant-present-${scale}-all-revealed.png`) });

      for (const [presetId, label] of [
        ['top', '위'],
        ['side-right', '오른쪽'],
      ] as const) {
        await wakeControlDock(page);
        await page.getByTestId('camera-menu-button').click();
        await expect(page.getByTestId('camera-menu')).toBeVisible();
        await assertCameraMenuOnTop(page);
        await page.getByTestId('camera-menu').getByRole('button', { name: label, exact: true }).click({ timeout: 5_000 });
        await page.waitForTimeout(350);
        await assertCalloutGeometry(page);
        await page.screenshot({ path: join(SCREENSHOT_DIR, `ant-present-${scale}-all-revealed-${presetId}.png`) });
      }
      // Return to default side-left before focusing individual hotspots
      await wakeControlDock(page);
      await page.getByTestId('camera-menu-button').click();
      await assertCameraMenuOnTop(page);
      await page.getByTestId('camera-menu').getByRole('button', { name: '왼쪽', exact: true }).click({ timeout: 5_000 });
      await page.waitForTimeout(350);

      // Select each hotspot on ant at 100%, and key hotspots at 150%
      const antHotspots = scale === 100 ? [0, 1, 2, 3, 4, 5] : [0, 1, 5];
      const antNames = ['head', 'thorax', 'abdomen', 'antennae', 'eyes', 'legs'];
      for (const idx of antHotspots) {
        await page.getByTestId('hotspot-item').nth(idx).click();
        await page.waitForTimeout(350);
        await assertCalloutGeometry(page);
        if (scale === 150) {
          // Selected marker shows its full pill; the other 5 stay compact
          await expect(page.getByTestId('hotspot-marker').nth(idx)).toHaveAttribute('data-compact', 'false');
          await expect(page.locator('[data-testid="hotspot-marker"][data-compact="true"]')).toHaveCount(5);
          await expect(page.getByTestId('hotspot-label')).toHaveCount(1);
        }
        await page.screenshot({ path: join(SCREENSHOT_DIR, `ant-present-${scale}-focus-${antNames[idx]}.png`) });
      }
      await page.getByTestId('hotspot-detail-close').click();
      await page.keyboard.press('Shift+KeyV');
      await page.waitForTimeout(250);

      // Camera presets on ant via CameraMenu (QA S5 #1: verify menu sits above markers on every preset)
      for (const [presetId, label] of [
        ['overview', '전체'],
        ['front', '앞'],
        ['top', '위'],
        ['side-left', '왼쪽'],
        ['side-right', '오른쪽'],
        ['back', '뒤'],
      ] as const) {
        await wakeControlDock(page);
        await page.getByTestId('camera-menu-button').click();
        await expect(page.getByTestId('camera-menu')).toBeVisible();
        await assertCameraMenuOnTop(page);
        if (scale === 150 && presetId === 'side-left') {
          await page.screenshot({ path: join(SCREENSHOT_DIR, 'ant-present-150-camera-menu-overlap.png') });
        }
        await page.getByTestId('camera-menu').getByRole('button', { name: label, exact: true }).click({ timeout: 5_000 });
        await page.waitForTimeout(350);
        if (scale === 100 || presetId === 'top' || presetId === 'overview' || presetId === 'side-left') {
          await page.screenshot({ path: join(SCREENSHOT_DIR, `ant-present-${scale}-preset-${presetId}.png`) });
        }
      }

      expect(errors).toEqual([]);
    });

    test(`Presentation framing at 1920×1080 (${scale}%): Spider — no selection, hotspots, presets, all labels`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await setPrefs(page, { fontScale: scale });

      await page.goto(`${BASE}/observe-spider?band=g3-4&present=1`);
      await waitForSpecimenReady(page);
      if (scale === 150) await expect(page.locator('html')).toHaveAttribute('data-scale', '150');
      await wakeControlDock(page);
      await page.screenshot({ path: join(SCREENSHOT_DIR, `spider-present-${scale}-noselect.png`) });
      await assertCalloutGeometry(page);

      await page.keyboard.press('KeyS');
      await page.waitForTimeout(350);
      await assertCalloutGeometry(page);
      if (scale === 150) {
        await expect(page.locator('[data-testid="hotspot-marker"][data-compact="true"]')).toHaveCount(4);
        await expect(page.getByTestId('hotspot-label')).toHaveCount(0);
      }
      await page.screenshot({ path: join(SCREENSHOT_DIR, `spider-present-${scale}-all-revealed.png`) });

      for (const [presetId, label] of [
        ['top', '위'],
        ['side-right', '오른쪽'],
      ] as const) {
        await wakeControlDock(page);
        await page.getByTestId('camera-menu-button').click();
        await expect(page.getByTestId('camera-menu')).toBeVisible();
        await assertCameraMenuOnTop(page);
        await page.getByTestId('camera-menu').getByRole('button', { name: label, exact: true }).click({ timeout: 5_000 });
        await page.waitForTimeout(350);
        await assertCalloutGeometry(page);
        await page.screenshot({ path: join(SCREENSHOT_DIR, `spider-present-${scale}-all-revealed-${presetId}.png`) });
      }
      await wakeControlDock(page);
      await page.getByTestId('camera-menu-button').click();
      await assertCameraMenuOnTop(page);
      await page.getByTestId('camera-menu').getByRole('button', { name: '왼쪽', exact: true }).click({ timeout: 5_000 });
      await page.waitForTimeout(350);

      const spiderHotspots = scale === 100 ? [0, 1, 2, 3] : [0, 2, 3];
      const spiderNames = ['cephalothorax', 'abdomen', 'legs', 'pedipalps'];
      for (const idx of spiderHotspots) {
        await page.getByTestId('hotspot-item').nth(idx).click();
        await page.waitForTimeout(350);
        await assertCalloutGeometry(page);
        if (scale === 150) {
          await expect(page.getByTestId('hotspot-marker').nth(idx)).toHaveAttribute('data-compact', 'false');
          await expect(page.locator('[data-testid="hotspot-marker"][data-compact="true"]')).toHaveCount(3);
          await expect(page.getByTestId('hotspot-label')).toHaveCount(1);
        }
        await page.screenshot({ path: join(SCREENSHOT_DIR, `spider-present-${scale}-focus-${spiderNames[idx]}.png`) });
      }
      await page.getByTestId('hotspot-detail-close').click();
      await page.keyboard.press('Shift+KeyV');

      await wakeControlDock(page);
      await page.getByTestId('camera-menu-button').click();
      await assertCameraMenuOnTop(page);
      await page.getByTestId('camera-menu').getByRole('button', { name: '위', exact: true }).click({ timeout: 5_000 });
      await page.waitForTimeout(350);
      await page.screenshot({ path: join(SCREENSHOT_DIR, `spider-present-${scale}-preset-top.png`) });

      expect(errors).toEqual([]);
    });
  }
});

test.describe('Stage 5 — Readability Checklist R1–R17 on Insect Steps', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  for (const highContrast of [false, true]) {
    for (const scale of [100, 150] as const) {
      test(`Insect steps @ ${scale}% (${highContrast ? 'high-contrast' : 'normal'}): R1–R16`, async ({ page }) => {
        test.setTimeout(150_000);
        await setPrefs(page, { fontScale: scale, highContrast });
        const allViolations: string[] = [];

        // 1. Non-specimen steps: intro, explain, quiz, wrap
        for (const stepId of ['intro', 'explain', 'quiz', 'wrap'] as const) {
          await page.goto(`${BASE}/${stepId}?band=g3-4&present=1`);
          await expect(page.getByTestId('player')).toHaveAttribute('data-present', 'true', { timeout: 20_000 });
          await wakeControlDock(page);
          const res = await auditInsectReadability(page, { expectQuiz: stepId === 'quiz', scale, highContrast });
          for (const v of res.violations) {
            allViolations.push(`[${stepId}@${scale}%/${highContrast ? 'hc' : 'norm'}] ${v.rule} ${v.selector}: ${v.detail}`);
          }
          if (stepId === 'quiz' && !highContrast && scale === 100) {
            // R14: quiz reveal shows check/cross SVG icons + text ("정답"/"오답") + dashed border on wrong
            await page.keyboard.press('KeyS');
            await expect(page.getByText('맞아요! 곤충은 다리가 6개예요.')).toBeVisible();
            const correctTile = page.locator('[data-testid="quiz-tile"][data-state="correct"]').first();
            const wrongTile = page.locator('[data-testid="quiz-tile"][data-state="wrong"]').first();
            await expect(correctTile).toContainText('정답');
            await expect(correctTile.locator('svg')).toHaveCount(1);
            await expect(wrongTile).toContainText('오답');
            await expect(wrongTile.locator('svg')).toHaveCount(1);
          }
        }

        // 2. Observe-ant & observe-spider in 3 states: prompt caption, labels revealed, hotspot selected
        for (const stepId of ['observe-ant', 'observe-spider'] as const) {
          await page.goto(`${BASE}/${stepId}?band=g3-4&present=1`);
          await waitForSpecimenReady(page);
          await wakeControlDock(page);

          // State A: prompt caption
          const resPrompt = await auditInsectReadability(page, { expectCaption: true, scale, highContrast });
          for (const v of resPrompt.violations) {
            allViolations.push(`[${stepId}:prompt@${scale}%/${highContrast ? 'hc' : 'norm'}] ${v.rule} ${v.selector}: ${v.detail}`);
          }

          // State B: all labels revealed (with prompt caption still visible)
          await page.keyboard.press('KeyS');
          await page.waitForTimeout(300);
          await wakeControlDock(page);
          const resRevealed = await auditInsectReadability(page, { expectCaption: true, scale, highContrast });
          for (const v of resRevealed.violations) {
            allViolations.push(`[${stepId}:revealed@${scale}%/${highContrast ? 'hc' : 'norm'}] ${v.rule} ${v.selector}: ${v.detail}`);
          }

          // State C: hotspot selected (HotspotDetail replaces prompt)
          await page.getByTestId('hotspot-item').nth(1).click();
          await expect(page.getByTestId('hotspot-detail')).toBeVisible();
          await page.waitForTimeout(300);
          await wakeControlDock(page);
          const resSelected = await auditInsectReadability(page, { expectDetail: true, scale, highContrast });
          for (const v of resSelected.violations) {
            allViolations.push(`[${stepId}:selected@${scale}%/${highContrast ? 'hc' : 'norm'}] ${v.rule} ${v.selector}: ${v.detail}`);
          }

          if (highContrast && scale === 100 && stepId === 'observe-ant') {
            await page.screenshot({ path: join(SCREENSHOT_DIR, 'ant-present-100-high-contrast.png') });
          }

          await page.keyboard.press('Shift+KeyV');
        }

        // 3. Help overlay on insect step
        await page.goto(`${BASE}/observe-ant?band=g3-4&present=1`);
        await waitForSpecimenReady(page);
        await page.keyboard.press('Shift+Slash');
        await expect(page.locator('dialog[open]')).toBeVisible();
        await page.waitForTimeout(200);
        const resHelp = await auditInsectReadability(page, { expectHelp: true, scale, highContrast });
        for (const v of resHelp.violations) {
          allViolations.push(`[help@${scale}%/${highContrast ? 'hc' : 'norm'}] ${v.rule} ${v.selector}: ${v.detail}`);
        }
        await page.keyboard.press('Escape');

        expect(allViolations, `Readability violations:\n${allViolations.join('\n')}`).toEqual([]);
      });
    }
  }

  test('R15 focus ring & R17 overlays (BlankScreen, TimeUpOverlay) on insect observe step', async ({ page }) => {
    test.setTimeout(60_000);
    await setPrefs(page);
    await page.goto(`${BASE}/observe-ant?band=g3-4&present=1`);
    await waitForSpecimenReady(page);

    // R15: Focus ring on Tab (verify :focus-visible ring has 3px solid and 2px offset)
    let ring: { tag: string; testId: string | null; outline: string; outlineStyle: string; outlineWidth: number; outlineOffset: number } | null = null;
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(50);
      ring = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body || !el.matches(':focus-visible')) return null;
        if (el.tagName === 'A' && el.classList.contains('sr-only')) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        const cs = getComputedStyle(el);
        return {
          tag: el.tagName,
          testId: el.getAttribute('data-testid'),
          outline: cs.outline,
          outlineStyle: cs.outlineStyle,
          outlineWidth: parseFloat(cs.outlineWidth),
          outlineOffset: parseFloat(cs.outlineOffset),
        };
      });
      if (ring) break;
    }
    expect(ring).not.toBeNull();
    expect(ring!.outlineStyle, JSON.stringify(ring)).toBe('solid');
    expect(ring!.outlineWidth, JSON.stringify(ring)).toBeGreaterThanOrEqual(3);
    expect(ring!.outlineOffset, JSON.stringify(ring)).toBeGreaterThanOrEqual(2);

    // R17: Blank screen >= 48px
    await page.keyboard.press('KeyB');
    const blank = page.getByTestId('blank-screen');
    await expect(blank).toBeVisible();
    const blankFs = await blank.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(blankFs).toBeGreaterThanOrEqual(48);
    await page.keyboard.press('Escape');
    await expect(blank).toHaveCount(0);

    // R17: Timer at 0 centred & >= 96px
    await page.evaluate(() => {
      const raw = window.sessionStorage.getItem('tw:session:v1');
      const data = raw ? (JSON.parse(raw) as { state: Record<string, unknown>; version: number }) : { state: {}, version: 1 };
      data.state.timer = { durationSec: 60, endsAt: Date.now() - 1000, remainingSec: 0 };
      window.sessionStorage.setItem('tw:session:v1', JSON.stringify(data));
    });
    await page.reload();
    await waitForSpecimenReady(page);
    await page.keyboard.press('KeyT');
    const timeUp = page.getByTestId('time-up');
    await expect(timeUp).toBeVisible({ timeout: 5_000 });
    const timeUpCheck = await timeUp.evaluate((el) => {
      const zero = el.querySelector('.tabular');
      const r = el.getBoundingClientRect();
      return {
        fontSize: zero ? parseFloat(getComputedStyle(zero).fontSize) : 0,
        fullViewport: Math.abs(r.width - window.innerWidth) < 2 && Math.abs(r.height - window.innerHeight) < 2,
      };
    });
    expect(timeUpCheck.fontSize).toBeGreaterThanOrEqual(96);
    expect(timeUpCheck.fullViewport).toBe(true);
  });
});

test.describe('Stage 5 — Graceful Fallbacks', () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

  test('No WebGL falls back to media card while hotspots remain usable in list', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await setPrefs(page);
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });

    await page.goto(`${BASE}/observe-ant?band=g3-4`);
    await expect(page.getByTestId('specimen-fallback')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('specimen-fallback')).toContainText('개미 3D 모형');
    await expect(page.getByTestId('hotspot-list')).toBeVisible();
    await expect(page.getByTestId('hotspot-item')).toHaveCount(6);
    await page.getByTestId('hotspot-item').nth(0).click();
    await expect(page.getByTestId('hotspot-item').nth(0)).toHaveAttribute('data-revealed', 'true');
    expect(errors).toEqual([]);
  });

  test('Unknown anchor raises anchorsMissing: marker is hidden while hotspot stays in the list', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await setPrefs(page);

    // Intercept the built JS bundle in memory to replace one anchor ("node:eyes") with an unknown anchor.
    let patched = false;
    await page.route('**/assets/*.js', async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes('node:eyes')) {
        patched = true;
        await route.fulfill({ response, body: body.replaceAll('node:eyes', 'node:unknown-qa-anchor') });
      } else {
        await route.fulfill({ response, body });
      }
    });

    await page.goto(`${BASE}/observe-ant?band=g3-4&present=1`);
    await waitForSpecimenReady(page);
    expect(patched).toBe(true);

    // Only 5 markers & 5 anchor dots render on the 3D specimen (the unknown anchor's marker is hidden),
    // while all 6 hotspots remain in the DOM HotspotList and can still be revealed.
    await expect(page.getByTestId('hotspot-item')).toHaveCount(6);
    await expect(page.getByTestId('hotspot-marker')).toHaveCount(5);
    await expect(page.getByTestId('hotspot-anchor')).toHaveCount(5);

    // Reveal the 5th item (index 4, compound-eyes whose anchor was replaced) via the list
    await page.getByTestId('hotspot-item').nth(4).click();
    await expect(page.getByTestId('hotspot-item').nth(4)).toHaveAttribute('data-revealed', 'true');
    await expect(page.getByTestId('hotspot-detail')).toContainText('겹눈');
    await expect(page.getByTestId('hotspot-marker')).toHaveCount(5);

    expect(errors).toEqual([]);
  });
});
