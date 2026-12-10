import { describe, expect, it } from 'vitest';
import type { Lesson } from '@/contracts';
import { CAPTION_CHARS_PER_LINE, captionLines, captionOverflows } from './caption';

describe('captionLines (keep-all wrapping)', () => {
  it('counts one line for short text', () => {
    expect(captionLines('막대를 끼워요.')).toBe(1);
  });

  it('breaks only at spaces', () => {
    // 3 words of 10 chars: 10 + 1 + 10 = 21 fits in 24, the third word wraps.
    const w = '가'.repeat(10);
    expect(captionLines(`${w} ${w} ${w}`, 24)).toBe(2);
  });

  it('hard-splits a word longer than the line', () => {
    expect(captionLines('가'.repeat(70), 32)).toBe(3);
  });

  it('counts explicit newlines and ignores markdown emphasis', () => {
    expect(captionLines('**굵게** 써요\n둘째 줄')).toBe(2);
  });

  it('flags the old 105-char stable-tower trial text as 4+ lines', () => {
    const old = '가장 긴 막대(구멍 11개)를 네모의 한쪽 아래 모서리에서 반대쪽 위 모서리까지 비스듬히 걸쳐요. 이것이 대각선 막대예요. 양 끝을 모서리의 긴 핀에 끼운 다음 다시 옆에서 밀어 보세요.';
    expect(captionLines(old)).toBeGreaterThan(3);
  });
});

describe('captionOverflows — observe (Stage 5)', () => {
  it('checks observe prompts and hotspot descriptions', () => {
    const long = '가'.repeat(CAPTION_CHARS_PER_LINE * 4);
    const lesson = {
      gradeBands: ['g3-4'],
      steps: [{ id: 'o', kind: 'observe', title: 't', prompts: [{ all: { ko: long } }],
        subject: { type: 'model', model: { id: 'm', kind: 'model', src: 'procedural:spider', alt: { ko: 'x' } },
          hotspots: [{ id: 'h', label: 'h', anchor: 'node:legs', description: { all: { ko: long } } }] } }],
    } as unknown as Lesson;
    expect(captionOverflows(lesson).map((o) => o.path)).toEqual(['steps.0.prompts.0', 'steps.0.subject.hotspots.0.description']);
  });
});
