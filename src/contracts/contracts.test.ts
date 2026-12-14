import { describe, expect, it } from 'vitest';
import {
  EngineCommand, GTextInput, Lesson, PartCatalog, QuizItem, SavedAssembly, StepGoal, resolveText,
} from './index';

const minimalLesson = {
  schemaVersion: 1,
  id: 'making/test-lesson-01',
  labId: 'making',
  version: '0.1.0',
  status: 'draft',
  updatedAt: '2026-12-08',
  title: '테스트 레슨',
  keyQuestion: '무엇이 달라질까요?',
  summary: '요약이에요.',
  gradeBands: ['g1-2'],
  defaultMinutes: 40,
  objectives: [{ id: 'obj-1', text: '목표예요.' }],
  concepts: ['structure'],
  curriculumLinks: [],
  misconceptions: [],
  steps: [
    { id: 'intro', kind: 'intro', title: '시작', durationMin: 5, hook: '궁금해요?', showKeyQuestion: true },
    { id: 'wrap', kind: 'wrapUp', title: '정리', durationMin: 5, takeaways: ['하나', '둘', '셋'] },
  ],
};

describe('GText', () => {
  it('normalizes shorthand forms', () => {
    expect(GTextInput.parse('문장')).toEqual({ all: { ko: '문장' } });
    expect(GTextInput.parse({ ko: '문장' })).toEqual({ all: { ko: '문장' } });
    expect(GTextInput.parse({ all: '공통', 'g1-2': '쉬운 말' })).toEqual({ all: { ko: '공통' }, 'g1-2': { ko: '쉬운 말' } });
  });
  it('resolves band text with fallback to all', () => {
    const t = GTextInput.parse({ all: '공통', 'g1-2': '쉬운 말' });
    expect(resolveText(t, 'g1-2')).toBe('쉬운 말');
    expect(resolveText(t, 'g5-6')).toBe('공통');
  });
  it('rejects HTML and empty text', () => {
    expect(GTextInput.safeParse('<b>굵게</b>').success).toBe(false);
    expect(GTextInput.safeParse('   ').success).toBe(false);
    expect(GTextInput.safeParse({ g7: '없는 학년' }).success).toBe(false);
  });
});

describe('Lesson', () => {
  it('accepts a minimal valid lesson', () => {
    expect(Lesson.safeParse(minimalLesson).success).toBe(true);
  });
  it('rejects a bad lesson id and unknown step kind', () => {
    expect(Lesson.safeParse({ ...minimalLesson, id: 'Making/Gear' }).success).toBe(false);
    const bad = { ...minimalLesson, steps: [{ id: 'x', kind: 'dance', title: 't', durationMin: 1 }] };
    expect(Lesson.safeParse(bad).success).toBe(false);
  });

  const webtoonPage = { id: 'p1', kind: 'image', src: 'assets/x/p1.webp', alt: { ko: '대사' } };
  it('accepts a lesson with a webtoon', () => {
    const r = Lesson.safeParse({ ...minimalLesson, webtoon: { title: '세 번째 톱니바퀴의 비밀', pages: [webtoonPage] } });
    expect(r.success).toBe(true);
    expect(r.data?.webtoon?.pages).toHaveLength(1);
  });
  it('rejects a webtoon with no pages', () => {
    expect(Lesson.safeParse({ ...minimalLesson, webtoon: { title: '웹툰', pages: [] } }).success).toBe(false);
  });
  it('rejects a non-image webtoon page', () => {
    const video = { ...webtoonPage, kind: 'video' };
    expect(Lesson.safeParse({ ...minimalLesson, webtoon: { title: '웹툰', pages: [video] } }).success).toBe(false);
  });
});

describe('QuizItem', () => {
  const base = { id: 'q1', prompt: '질문', feedback: { correct: '맞아요', incorrect: '다시 생각해요' } };
  it('requires single answer for single-select and answers among choices', () => {
    const choices = [{ id: 'a', text: '가' }, { id: 'b', text: '나' }];
    expect(QuizItem.safeParse({ ...base, type: 'multipleChoice', choices, answer: ['a'], multiSelect: false }).success).toBe(true);
    expect(QuizItem.safeParse({ ...base, type: 'multipleChoice', choices, answer: ['a', 'b'], multiSelect: false }).success).toBe(false);
    expect(QuizItem.safeParse({ ...base, type: 'multipleChoice', choices, answer: ['z'], multiSelect: false }).success).toBe(false);
  });
  it('requires ordering answer to be a permutation', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(QuizItem.safeParse({ ...base, type: 'ordering', items, answer: ['c', 'a', 'b'] }).success).toBe(true);
    expect(QuizItem.safeParse({ ...base, type: 'ordering', items, answer: ['a', 'b'] }).success).toBe(false);
  });
});

describe('camera presets (CR-4)', () => {
  it('accepts known presets and rejects unknown ones in assemble goals', async () => {
    const { AssemblyStepGoal } = await import('./index');
    expect(AssemblyStepGoal.safeParse({ addParts: [], connections: [], camera: 'iso' }).success).toBe(true);
    expect(AssemblyStepGoal.safeParse({ addParts: [], connections: [], camera: 'side' }).success).toBe(false);
  });
});

describe('engine data', () => {
  const catalog = {
    schemaVersion: 1, catalogId: 'making-parts', catalogVersion: '0.1.0',
    portTypes: ['pin', 'pin-hole'],
    compatibility: [{ male: 'pin', female: 'pin-hole', joint: 'revolute' }],
    parts: [{
      id: 'beam-3', schemaVersion: 1, category: 'beam',
      geometry: { kind: 'procedural', primitive: 'beam', params: { holes: 3 } },
      size: [3, 1, 1], defaultColor: 'red',
      ports: [{ id: 'hole-1', type: 'pin-hole', gender: 'female', position: [0, 0, 0], axis: [0, 0, 1], depth: 1, spin: 'free' }],
    }],
  };
  it('validates a catalog and rejects unknown port types', () => {
    expect(PartCatalog.safeParse(catalog).success).toBe(true);
    const bad = structuredClone(catalog);
    bad.parts[0]!.ports[0]!.type = 'stud';
    expect(PartCatalog.safeParse(bad).success).toBe(false);
  });
  it('parses nested transaction commands and recursive goals', () => {
    const cmd = { type: 'transaction', label: 't', commands: [{ type: 'clear' }, { type: 'removePart', instanceId: 'side-left' }] };
    expect(EngineCommand.safeParse(cmd).success).toBe(true);
    expect(EngineCommand.safeParse({ type: 'explode' }).success).toBe(false);
    const goal = { kind: 'all', goals: [{ kind: 'hasPart', part: { partId: 'beam-3' } }, { kind: 'meshes', a: { part: { tag: 'gear' } }, b: { part: { role: 'out' } } }] };
    expect(StepGoal.safeParse(goal).success).toBe(true);
  });
  it('round-trips a saved assembly', () => {
    const saved = {
      format: 'sciplay.assembly', version: 1, catalogId: 'making-parts', catalogVersion: '0.1.0',
      instances: [{ id: 'side-left', partId: 'beam-3', pose: { position: [0, 0, 0], rotation: [0, 0, 0, 1] }, color: 'red' }],
      connections: [],
    };
    expect(SavedAssembly.parse(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });
});
