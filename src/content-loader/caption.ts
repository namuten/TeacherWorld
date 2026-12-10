import { resolveText, type GradeBand, type GText, type Lesson } from '@/contracts';

/** Presentation caption limits (ui-design-guide §5): ≤ 32 Korean chars per line, ≤ 3 lines. */
export const CAPTION_CHARS_PER_LINE = 32;
export const CAPTION_MAX_LINES = 3;

/** Lines needed with keep-all wrapping (break only at spaces) at `width` chars per line. Markdown emphasis is ignored. */
export function captionLines(text: string, width = CAPTION_CHARS_PER_LINE): number {
  let lines = 0;
  for (const para of text.replace(/\*\*|__|`/g, '').split('\n')) {
    let cur = 0;
    lines++;
    for (const w of para.split(' ')) {
      if (w.length === 0) continue;
      if (cur === 0) cur = w.length;
      else if (cur + 1 + w.length <= width) cur += 1 + w.length;
      else {
        lines++;
        cur = w.length;
      }
      while (cur > width) {
        lines++;
        cur -= width;
      }
    }
  }
  return lines;
}

export interface CaptionOverflow {
  readonly path: string;
  readonly band: GradeBand;
  readonly lines: number;
}

/** Caption fields shown in presentation mode that need more than CAPTION_MAX_LINES lines, per visible band. */
export function captionOverflows(lesson: Lesson): CaptionOverflow[] {
  const out: CaptionOverflow[] = [];
  const check = (text: GText | undefined, band: GradeBand, path: string) => {
    if (!text) return;
    const lines = captionLines(resolveText(text, band));
    if (lines > CAPTION_MAX_LINES) out.push({ path, band, lines });
  };
  for (const band of lesson.gradeBands) {
    lesson.steps.forEach((step, i) => {
      if (step.bands && !step.bands.includes(band)) return;
      const sp = `steps.${i}`;
      if (step.kind === 'assemble') check(step.instruction, band, `${sp}.instruction`);
      // Stage 5: observe prompts may sit in the caption slot; hotspot descriptions use the same 3-line panel.
      if (step.kind === 'observe') {
        step.prompts.forEach((t, j) => check(t, band, `${sp}.prompts.${j}`));
        if (step.subject.type === 'model') {
          (step.subject.hotspots ?? []).forEach((h, j) => check(h.description, band, `${sp}.subject.hotspots.${j}.description`));
        }
      }
      if (step.kind === 'experiment') {
        check(step.question, band, `${sp}.question`);
        check(step.setupInstruction, band, `${sp}.setupInstruction`);
        step.trials.forEach((t, j) => {
          if (t.bands && !t.bands.includes(band)) return;
          check(t.instruction, band, `${sp}.trials.${j}.instruction`);
        });
      }
    });
  }
  return out;
}
