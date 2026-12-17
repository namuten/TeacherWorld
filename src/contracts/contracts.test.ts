import { describe, expect, it } from 'vitest';
import {
  EngineCommand, GTextInput, Lesson, ObserveSubject, PartCatalog, PartDefinition, QuizItem, SavedAssembly, StepGoal, resolveText,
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

describe('observe assembly subject (CR-12)', () => {
  it('accepts an assembly subject with and without a simulation', () => {
    expect(ObserveSubject.safeParse({ type: 'assembly' }).success).toBe(true);
    const r = ObserveSubject.safeParse({
      type: 'assembly',
      camera: 'side-left',
      simulation: { scenarioId: 'vehicle', params: { driver: 'wheel-rear', inputRpm: -30 }, runLabel: '스위치 켜기', stopLabel: '스위치 끄기' },
    });
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ simulation: { runLabel: { all: { ko: '스위치 켜기' } } } });
  });
  it('rejects a bad camera or scenario id on an assembly subject', () => {
    expect(ObserveSubject.safeParse({ type: 'assembly', camera: 'below' }).success).toBe(false);
    expect(ObserveSubject.safeParse({ type: 'assembly', simulation: { scenarioId: 'Vehicle', params: {} } }).success).toBe(false);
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

describe('profile primitive (CR-8)', () => {
  const part = (geometry: Record<string, unknown>) => ({
    id: 'side-plate', schemaVersion: 1, category: 'plate',
    geometry, size: [4, 2, 0.3], defaultColor: 'red', ports: [],
  });
  const tri: [number, number][] = [[0, 0], [4, 0], [2, 2]];
  const profile = { kind: 'procedural', primitive: 'profile', params: { thickness: 0.3 } };

  it('accepts a profile with outline and holes and keeps both fields', () => {
    const holes = [{ x: 2, y: 0.7, r: 0.3 }];
    const r = PartDefinition.safeParse(part({ ...profile, outline: tri, holes }));
    expect(r.success).toBe(true);
    if (r.success && r.data.geometry.kind === 'procedural') {
      expect(r.data.geometry.outline).toEqual(tri);
      expect(r.data.geometry.holes).toEqual(holes);
    }
  });
  it('rejects a profile without outline', () => {
    const r = PartDefinition.safeParse(part(profile));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.path.includes('geometry'))).toBe(true);
  });
  it('rejects an outline with fewer than 3 points', () => {
    expect(PartDefinition.safeParse(part({ ...profile, outline: [[0, 0], [1, 1]] })).success).toBe(false);
  });
  it('rejects outline or holes on non-profile primitives', () => {
    const plate = { kind: 'procedural', primitive: 'plate', params: {} };
    expect(PartDefinition.safeParse(part({ ...plate, outline: tri })).success).toBe(false);
    expect(PartDefinition.safeParse(part({ ...plate, holes: [{ x: 0, y: 0, r: 0.3 }] })).success).toBe(false);
  });
  it('rejects a hole with non-positive radius', () => {
    expect(PartDefinition.safeParse(part({ ...profile, outline: tri, holes: [{ x: 0, y: 0, r: 0 }] })).success).toBe(false);
  });
  const paths = (geometry: Record<string, unknown>) => {
    const r = PartDefinition.safeParse(part(geometry));
    return r.success ? null : r.error.issues.map((i) => i.path.join('.'));
  };
  it('reports issue paths for the earlier rejections', () => {
    expect(paths(profile)).toContain('geometry.outline');
    expect(paths({ ...profile, outline: [[0, 0], [1, 1]] })).toContain('geometry.outline');
    expect(paths({ kind: 'procedural', primitive: 'plate', params: {}, outline: tri })).toContain('geometry.outline');
    expect(paths({ ...profile, outline: tri, holes: [{ x: 2, y: 0.7, r: 0 }] })).toContain('geometry.holes.0.r');
  });
  it('rejects a zero-area or non-finite outline at path outline', () => {
    expect(paths({ ...profile, outline: [[0, 0], [1, 1], [2, 2]] })).toContain('geometry.outline');
    expect(paths({ ...profile, outline: [[0, 0], [1, 0], [Number.NaN, 1]] })?.some((p) => p.startsWith('geometry.outline'))).toBe(true);
  });
  it('rejects a hole outside the outline at path holes.0', () => {
    expect(paths({ ...profile, outline: tri, holes: [{ x: 10, y: 10, r: 0.3 }] })).toContain('geometry.holes.0');
  });
  it('rejects a hole crossing an outline edge at path holes.0', () => {
    expect(paths({ ...profile, outline: tri, holes: [{ x: 2, y: 0.2, r: 0.5 }] })).toContain('geometry.holes.0');
  });
  it('accepts a hole fully inside the outline', () => {
    expect(paths({ ...profile, outline: tri, holes: [{ x: 2, y: 0.7, r: 0.5 }] })).toBeNull();
  });

  it('accepts the switch and holder primitives (CR-11)', () => {
    for (const primitive of ['switch', 'holder']) {
      expect(PartDefinition.safeParse(part({ kind: 'procedural', primitive, params: {} })).success, primitive).toBe(true);
    }
  });
  it('accepts the motor primitive (CR-10)', () => {
    expect(PartDefinition.safeParse(part({ kind: 'procedural', primitive: 'motor', params: { radius: 0.7 } })).success).toBe(true);
  });

  describe('profile marks (CR-9)', () => {
    const SQ: [number, number][] = [[0, 0], [4, 0], [4, 3], [0, 3]];
    it('accepts marks on a profile and keeps them', () => {
      const marks = [{ points: [[1, 1], [3, 1]] }, { points: [[1, 2], [2, 2.5], [3, 2]], closed: true }];
      const r = PartDefinition.safeParse(part({ ...profile, outline: SQ, marks }));
      expect(r.success).toBe(true);
      if (r.success && r.data.geometry.kind === 'procedural') expect(r.data.geometry.marks).toEqual(marks);
    });
    it('rejects marks on non-profile primitives', () => {
      expect(paths({ kind: 'procedural', primitive: 'wheel', params: { radius: 2 }, marks: [{ points: [[0, 0], [1, 0]] }] })).toContain('geometry.marks');
    });
    it('rejects a mark with fewer than 2 points', () => {
      expect(PartDefinition.safeParse(part({ ...profile, outline: SQ, marks: [{ points: [[1, 1]] }] })).success).toBe(false);
    });
    it('rejects a mark segment crossing a notch of a concave outline', () => {
      const U: [number, number][] = [[0, 0], [6, 0], [6, 4], [4, 4], [4, 1], [2, 1], [2, 4], [0, 4]];
      expect(paths({ ...profile, outline: U, marks: [{ points: [[1, 3], [5, 3]] }] })).toContain('geometry.marks.0');
      expect(paths({ ...profile, outline: U, marks: [{ points: [[1, 0.5], [5, 0.5]] }] })).toBeNull();
    });
    it('rejects a closed mark whose closing segment leaves the outline', () => {
      const U: [number, number][] = [[0, 0], [6, 0], [6, 4], [4, 4], [4, 1], [2, 1], [2, 4], [0, 4]];
      expect(paths({ ...profile, outline: U, marks: [{ points: [[1, 3], [1, 0.5], [5, 0.5], [5, 3]], closed: true }] })).toContain('geometry.marks.0');
    });
    it('rejects a mark crossing a hole', () => {
      expect(paths({ ...profile, outline: SQ, holes: [{ x: 2, y: 1.5, r: 0.4 }], marks: [{ points: [[1, 1.5], [3, 1.5]] }] })).toContain('geometry.marks.0');
    });
    it('rejects marks outside the outline', () => {
      expect(paths({ ...profile, outline: SQ, marks: [{ points: [[1, 1], [9, 1]] }] })).toContain('geometry.marks.0');
    });
  });
});
