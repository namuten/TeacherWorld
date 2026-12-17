import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PartCatalog } from '@/contracts';
import { buildContentIndex, compileAssembly, compileLessonAssembly, getCatalogForLab, getLesson, gradeToBand, listLessons, partName } from './index';

function readFixture(name: 'valid' | 'invalid') {
  const root = join(import.meta.dirname, 'fixtures', name);
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  const files: Record<string, unknown> = {};
  for (const f of walk(join(root, 'content'))) files[relative(root, f)] = JSON.parse(readFileSync(f, 'utf8'));
  return { files };
}

describe('buildContentIndex', () => {
  it('loads valid content without errors', () => {
    const { index, issues } = buildContentIndex(readFixture('valid'), { knownScenarioIds: [] });
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(index.lessons.size).toBe(1);
    expect(index.catalogs.get('kit-parts')?.parts).toHaveLength(2);
  });

  it('reports shape and cross-reference errors in invalid content', () => {
    const { issues } = buildContentIndex(readFixture('invalid'));
    const errors = issues.filter((i) => i.level === 'error');
    expect(errors.some((i) => i.file.endsWith('broken-01.json') && i.path === 'steps.0.body.0')).toBe(true);
    expect(errors.some((i) => i.message.includes('part catalog "kit-parts" not found'))).toBe(true);
  });

  it('reports cross-reference errors on a schema-valid lesson', () => {
    const raw = readFixture('valid');
    const key = 'content/labs/making/pin-beam-01.json';
    const lesson = structuredClone(raw.files[key]) as { steps: { id: string; kind: string; goal?: { connections: { b: { portId: string } }[] } }[] };
    lesson.steps[1]!.goal!.connections[0]!.b.portId = 'hole-9';
    lesson.steps[2]!.id = 'intro';
    lesson.steps.pop();
    const { issues } = buildContentIndex({ files: { ...raw.files, [key]: lesson } });
    const messages = issues.filter((i) => i.level === 'error').map((i) => i.message);
    expect(messages).toEqual(expect.arrayContaining([
      'part beam-3 has no port hole-9',
      'duplicate step id intro',
      'last step must be wrapUp',
    ]));
  });

  it('rejects step id "webtoon" (reserved by the webtoon route)', () => {
    const raw = readFixture('valid');
    const key = 'content/labs/making/pin-beam-01.json';
    const lesson = structuredClone(raw.files[key]) as { steps: { id: string }[] };
    lesson.steps[1]!.id = 'webtoon';
    const { issues } = buildContentIndex({ files: { ...raw.files, [key]: lesson } });
    const errors = issues.filter((i) => i.level === 'error');
    expect(errors.some((i) => i.message.includes('reserved step id webtoon') && i.path === 'steps.1')).toBe(true);
  });

  it('rejects a file whose name does not match the lesson id', () => {
    const raw = readFixture('valid');
    const files = { ...raw.files, 'content/labs/making/other-01.json': raw.files['content/labs/making/pin-beam-01.json'] };
    const { issues } = buildContentIndex({ files });
    expect(issues.some((i) => i.message.includes('file name = slug'))).toBe(true);
  });
});

describe('queries', () => {
  const { index } = buildContentIndex(readFixture('valid'));
  it('maps grades to bands', () => {
    expect([1, 2, 3, 4, 5].map(gradeToBand)).toEqual(['g1-2', 'g1-2', 'g3-4', 'g3-4', 'g5-6']);
  });
  it('filters lessons by grade', () => {
    expect(listLessons(index, { labId: 'making', grade: 1 })).toHaveLength(1);
    expect(listLessons(index, { labId: 'making', grade: 5 })).toHaveLength(0);
  });
  it('resolves kid-facing part names per band', () => {
    expect(partName(index, 'kit-parts', 'beam-3', 'g1-2')).toBe('짧은 막대');
    expect(partName(index, 'kit-parts', 'beam-3', 'g5-6')).toBe('3구멍 빔');
  });
});

describe('compileAssembly', () => {
  it('turns a reference build into commands and tolerant goals', () => {
    const { index } = buildContentIndex(readFixture('valid'));
    const lesson = getLesson(index, 'making/pin-beam-01')!;
    const step = lesson.steps.find((s) => s.kind === 'assemble')!;
    if (step.kind !== 'assemble') throw new Error('expected assemble step');
    const catalog = PartCatalog.parse(index.catalogs.get('kit-parts'));
    const out = compileAssembly(step.goal, catalog, () => undefined);
    expect(out.solution.map((c) => c.type)).toEqual(['addPart', 'addPart', 'addPart', 'connect', 'connect']);
    // male/female resolved from catalog gender regardless of authoring order
    expect(out.solution[4]).toMatchObject({ type: 'connect', male: { instance: 'pin-1' }, female: { instance: 'beam-b', port: 'hole-1' } });
    expect(out.goals.filter((g) => g.kind === 'connected')).toHaveLength(2);
    const withExtra = compileAssembly(step.goal, catalog, () => undefined, [{ kind: 'meshes', a: { part: { partId: 'beam-3' } }, b: { part: { partId: 'pin' } } }]);
    expect(withExtra.goals).toHaveLength(out.goals.length + 1);
    expect(withExtra.goals.at(-1)).toMatchObject({ kind: 'meshes' });
    expect(out.goals[3]).toMatchObject({ kind: 'connected', a: { bind: 'pin-1', port: { ports: ['shaft'], useSymmetry: true } } });
  });
});

describe('non-assembly lab (Stage 5, L9)', () => {
  const insect = (capabilities: string[], hotspotIds: string[]) => {
    const base = readFixture('valid').files;
    const files: Record<string, unknown> = { 'content/concepts.json': base['content/concepts.json'] };
    files['content/labs/insect/lab.json'] = {
      schemaVersion: 1, id: 'insect', version: '0.1.0', title: { ko: '곤충 실험실' }, description: '곤충을 살펴봐요.',
      capabilities, lessonOrder: ['insect/body-01'], status: 'draft',
    };
    files['content/labs/insect/body-01.json'] = {
      schemaVersion: 1, id: 'insect/body-01', labId: 'insect', version: '0.1.0', status: 'draft', updatedAt: '2026-12-09',
      title: '곤충의 몸', keyQuestion: '곤충의 몸은 어떻게 생겼을까요?', summary: '곤충의 몸을 살펴봐요.',
      gradeBands: ['g3-4'], defaultMinutes: 40,
      objectives: [{ id: 'obj-1', text: '곤충의 몸을 말할 수 있어요.' }], concepts: ['structure'], curriculumLinks: [],
      misconceptions: [{ id: 'mc-spider', belief: { ko: '거미는 곤충이에요.' }, correction: { ko: '거미는 다리가 8개예요.' } }],
      steps: [
        { id: 'intro', kind: 'intro', title: '시작해요', durationMin: 5, hook: '개미를 볼까요?', showKeyQuestion: true },
        { id: 'observe', kind: 'observe', title: '살펴봐요', durationMin: 15, prompts: ['몸이 몇 부분인가요?'],
          subject: { type: 'model', model: { id: 'ant', kind: 'model', src: 'procedural:insect/ant', alt: { ko: '개미 모형' } },
            hotspots: hotspotIds.map((id) => ({ id, label: id, anchor: id })) } },
        { id: 'explain', kind: 'explain', title: '정리', durationMin: 8, body: ['곤충은 몸이 세 부분이에요.'], misconceptionIds: ['mc-spider'] },
        { id: 'quiz', kind: 'quiz', title: '퀴즈', durationMin: 7, revealMode: 'teacher',
          items: [{ id: 'q1', type: 'trueFalse', prompt: '거미는 곤충이에요.', answer: false, feedback: { correct: '맞아요!', incorrect: '다시 봐요.' } }] },
        { id: 'wrap', kind: 'wrapUp', title: '정리', durationMin: 5, takeaways: ['머리', '가슴', '배'] },
      ],
    };
    return buildContentIndex({ files }, { knownScenarioIds: [] });
  };

  it('accepts a specimenObserve lab with no part catalog', () => {
    const { index, issues } = insect(['specimenObserve'], ['head', 'thorax', 'abdomen']);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(index.lessons.has('insect/body-01')).toBe(true);
  });

  it('rejects model hotspots without specimenObserve or assembly', () => {
    const { issues } = insect([], ['head']);
    expect(issues.some((i) => i.level === 'error' && i.message.includes('specimenObserve'))).toBe(true);
  });

  it('rejects duplicate hotspot ids', () => {
    const { issues } = insect(['specimenObserve'], ['head', 'head']);
    expect(issues.some((i) => i.level === 'error' && i.message.includes('duplicate hotspot id head'))).toBe(true);
  });
});

describe('publishedOnly (Stage 6, QA stage6-review #1)', () => {
  it('drops unpublished lessons and every lesson of an unpublished lab', async () => {
    const { publishedOnly, getLesson } = await import('./index');
    const { index } = buildContentIndex(readFixture('valid'), { knownScenarioIds: [] });
    // Fixture: lab "making" and lesson "making/pin-beam-01" are both published.
    expect(getLesson(publishedOnly(index), 'making/pin-beam-01')).toBeDefined();

    const lesson = index.lessons.get('making/pin-beam-01')!;
    const lab = index.labs.get('making')!;
    const draftLesson = { ...index, lessons: new Map([[lesson.id, { ...lesson, status: 'draft' as const }]]) };
    expect(getLesson(publishedOnly(draftLesson), lesson.id)).toBeUndefined();

    const draftLab = { ...index, labs: new Map([[lab.id, { ...lab, status: 'review' as const }]]) };
    const pruned = publishedOnly(draftLab);
    expect(pruned.labs.size).toBe(0);
    expect(getLesson(pruned, lesson.id)).toBeUndefined();
    expect(pruned.catalogs.size).toBe(index.catalogs.size);
  });
});

describe('observe assembly subject (CR-12)', () => {
  const KEY = 'content/labs/making/pin-beam-01.json';
  const LAB = 'content/labs/making/lab.json';
  const withObserve = (at: number, subject: object, capabilities?: string[]) => {
    const raw = readFixture('valid');
    const lesson = structuredClone(raw.files[KEY]) as { steps: unknown[] };
    lesson.steps.splice(at, 0, { id: 'look', kind: 'observe', title: '봐요', durationMin: 2, prompts: ['무엇이 보이나요?'], subject });
    const files: Record<string, unknown> = { ...raw.files, [KEY]: lesson };
    if (capabilities) files[LAB] = { ...(raw.files[LAB] as object), capabilities };
    return buildContentIndex({ files }, { knownScenarioIds: ['vehicle'] });
  };
  const errors = (r: ReturnType<typeof withObserve>) => r.issues.filter((i) => i.level === 'error');

  it('accepts an assembly subject after an assemble step', () => {
    expect(errors(withObserve(2, { type: 'assembly', simulation: { scenarioId: 'vehicle', params: { driver: 'beam-a' } } }))).toEqual([]);
  });

  it('rejects an assembly subject before any assemble step', () => {
    const e = errors(withObserve(1, { type: 'assembly' }));
    expect(e.some((i) => i.message === 'observe assembly subject needs an earlier assemble step' && i.path === 'steps.1.subject')).toBe(true);
  });

  it('rejects an unknown scenario and a driver that is not in the build', () => {
    const a = errors(withObserve(2, { type: 'assembly', simulation: { scenarioId: 'rocket', params: {} } }));
    expect(a.some((i) => i.message === 'unknown simulation scenario rocket')).toBe(true);
    const b = errors(withObserve(2, { type: 'assembly', simulation: { scenarioId: 'vehicle', params: { driver: 'wheel-x' } } }));
    expect(b.some((i) => i.message === 'simulation driver wheel-x is not in the assembly')).toBe(true);
  });

  it('requires the assembly and simulation capabilities', () => {
    const a = errors(withObserve(2, { type: 'assembly' }, []));
    expect(a.some((i) => i.message === 'observe assembly subject requires the lab "assembly" capability')).toBe(true);
    const b = errors(withObserve(2, { type: 'assembly', simulation: { scenarioId: 'vehicle', params: {} } }, ['assembly']));
    expect(b.some((i) => i.message === 'observe assembly simulation requires the lab "simulation" capability')).toBe(true);
  });

  it('compiles an observe entry whose start is the build so far', () => {
    const { index } = withObserve(2, { type: 'assembly' });
    const lesson = index.lessons.get('making/pin-beam-01')!;
    const compiled = compileLessonAssembly(lesson, lesson.gradeBands[0]!, getCatalogForLab(index, 'making')!);
    const build = compiled.steps.find((s) => s.stepId === 'build-01')!;
    const look = compiled.steps.find((s) => s.stepId === 'look');
    expect(look).toMatchObject({ kind: 'observe', solution: [], goals: [], stepGoalCount: 0, trials: [] });
    expect(look!.start).toEqual(build.end);
    expect(look!.end).toEqual(look!.start);
  });
});
