/**
 * Draft lesson making/toy-motorcycle-01 (docs/superpowers/specs/2026-12-16-toy-motorcycle-lesson-design.md):
 * shape, replay of the 3D body/wheel build in every band, media files and forbidden facts.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveText, type GText, type MediaRef, type ObserveAssemblySubject, type ObserveStep } from '@/contracts';
import { createAssemblyEngine, createScenarioSimulation } from '@/engine';
import { loadBundledContent } from './bundled';
import { captionLines } from './caption';
import { compileLessonAssembly } from './compile-lesson';
import { getCatalogForLab, stepsForBand } from './queries';

const LESSON_ID = 'making/toy-motorcycle-01';
const repoRoot = join(import.meta.dirname, '..', '..');
const STEP_IDS = [
  'intro',
  'observe-parts',
  'build-02-rear-wheel',
  'build-03-front-wheel',
  'build-05-switch-wire',
  'build-06-switch-body',
  'build-07-holder-switch',
  'build-08-motor-wire',
  'build-09-motor-wheel',
  'build-10-holder-fix',
  'build-11-body-plates',
  'build-12-rear-wheel-body',
  'build-13-front-axle',
  'build-14-test-drive',
  'explain',
  'quiz',
  'experiment-wheel-position',
  'wrap',
];
const FINAL_PARTS = { 'mdf-side': 2, 'mdf-cross': 4, 'mdf-floor': 1, 'mdf-wheel': 1, 'mdf-wheel-rear': 1, 'axle-5': 1, bushing: 2, 'motor-m': 1, 'switch-m': 1, 'battery-holder': 1 };

/** Global Constraint: no battery size/voltage or motor polarity in student text (Q1, Q3). */
const FORBIDDEN = [/V/, /볼트/, /AA/, /[+]극/, /[-−]극/, /전압/, /극성/, /1\.5/];

const TEACHER_ONLY = new Set(['teacherNotes', 'curriculumLinks']);
/** Metadata, never shown as text (e.g. version "0.1.5" would trip the 1.5 V pattern). */
const NOT_TEXT = new Set(['version', 'updatedAt', 'schemaVersion']);

const { index, issues } = loadBundledContent();
const lesson = index.lessons.get(LESSON_ID);
const catalog = getCatalogForLab(index, 'making');

/** Width of a webp image from its RIFF header (VP8, VP8L or VP8X). */
function webpWidth(buf: Buffer): number {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return 0;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return buf.readUInt16LE(26) & 0x3fff;
  if (chunk === 'VP8L') return 1 + (((buf[22]! & 0x3f) << 8) | buf[21]!);
  if (chunk === 'VP8X') return 1 + buf.readUIntLE(24, 3);
  return 0;
}

/** Every MediaRef-like object ({ kind, src }) anywhere in the lesson. */
function mediaRefs(node: unknown, out: MediaRef[] = []): MediaRef[] {
  if (Array.isArray(node)) node.forEach((n) => mediaRefs(n, out));
  else if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    if (typeof o.src === 'string' && typeof o.kind === 'string') out.push(o as unknown as MediaRef);
    Object.values(o).forEach((v) => mediaRefs(v, out));
  }
  return out;
}

/** Student-facing strings: everything except teacher-only fields (teacher notes, curriculum links), values only. */
function studentStrings(node: unknown, path = '', out: { path: string; text: string }[] = []) {
  if (typeof node === 'string') out.push({ path, text: node });
  else if (Array.isArray(node)) node.forEach((n, i) => studentStrings(n, `${path}.${i}`, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) if (!TEACHER_ONLY.has(k) && !NOT_TEXT.has(k)) studentStrings(v, `${path}.${k}`, out);
  }
  return out;
}

describe('making/toy-motorcycle-01 (published)', () => {
  it('exists as a published lesson with the agreed step ids', () => {
    expect(lesson, LESSON_ID).toBeDefined();
    expect(lesson!.status).toBe('published');
    expect(lesson!.steps.map((s) => s.id)).toEqual(STEP_IDS);
  });

  it('loads with no errors and no warnings', () => {
    expect(issues.filter((i) => i.file.includes('toy-motorcycle-01'))).toEqual([]);
  });

  it('kit and parts step use axle-5; the axle-4 part stays in the catalog unchanged', () => {
    const kit = (lesson?.kit?.parts ?? []).map((p) => p.partId);
    expect(kit).toContain('axle-5');
    expect(kit).not.toContain('axle-4');
    const observe = lesson?.steps.find((s) => s.id === 'observe-parts');
    expect(JSON.stringify(observe)).not.toContain('"axle-4"');
    const a4 = catalog?.parts.find((p) => p.id === 'axle-4');
    expect(a4?.geometry.kind === 'procedural' && a4.geometry.params['length']).toBe(4);
  });

  it('the axle step calls the axle by its tray name, the rear wheel step names the motor and its orange wheel', () => {
    const names = index.catalogLabels.get('making-parts')?.names;
    const axle = names?.['axle-5'];
    expect(axle).toBeDefined();
    const instr = (id: string) => (lesson?.steps.find((s) => s.id === id) as { instruction?: GText } | undefined)?.instruction;
    for (const band of ['g1-2', 'g3-4', 'g5-6'] as const) {
      expect(resolveText(instr('build-13-front-axle'), band), band).toContain(resolveText(axle, band));
      const rear = resolveText(instr('build-12-rear-wheel-body'), band);
      expect(rear, band).toContain(resolveText(names?.['motor-m'], 'g1-2'));
      expect(rear, band).toContain('주황 휠');
      expect(rear, band).not.toContain('축');
    }
  });

  it('step 11 fits the switch and the battery holder; they are kit parts, not extra materials', () => {
    const kit = Object.fromEntries((lesson?.kit?.parts ?? []).map((p) => [p.partId, p.qty]));
    expect(kit['switch-m']).toBe(1);
    expect(kit['battery-holder']).toBe(1);
    // Owner, 2026-12-18: five connecting pieces (앞, 뒤, 바닥, 안장, 운전대); the bottom one is the larger mdf-floor.
    expect(kit['mdf-cross']).toBe(4);
    expect(kit['mdf-floor']).toBe(1);
    const extras = (lesson?.kit?.extraMaterials ?? []).map((m) => m.name.ko);
    expect(extras.some((n) => n.includes('스위치') || n.includes('건전지 홀더'))).toBe(false);
    const step = lesson?.steps.find((s) => s.id === 'build-11-body-plates') as
      | { goal: { addParts: { partId: string }[] }; instruction: GText } | undefined;
    const parts = step?.goal.addParts.map((p) => p.partId) ?? [];
    expect(parts).toEqual(expect.arrayContaining(['switch-m', 'battery-holder', 'mdf-floor']));
    expect(parts.filter((p) => p === 'mdf-cross')).toHaveLength(4);
    for (const band of ['g1-2', 'g3-4', 'g5-6'] as const) expect(resolveText(step!.instruction, band), band).toContain('연결 조각 5개');
  });

  it('step 11 text names the battery holder in every band and asks for nothing the hand snap cannot do (final review)', () => {
    const step = lesson?.steps.find((s) => s.id === 'build-11-body-plates') as
      | { instruction: GText; hints: { text: GText }[] } | undefined;
    // The holder is a step-11 goal (hasPart + holder → cross-floor), so every band's instruction names it.
    for (const band of ['g1-2', 'g3-4', 'g5-6'] as const) {
      expect(resolveText(step!.instruction, band), band).toMatch(/건전지 홀더.*바닥 연결 조각/);
    }
    // A piece snapped by hand seats flat (connect takes the smallest turn), so no hint asks students to stand one up.
    for (const band of ['g1-2', 'g3-4', 'g5-6'] as const) {
      for (const h of step!.hints) expect(resolveText(h.text, band), band).not.toMatch(/세워/);
    }
  });

  it('calls the bottom piece by its tray name 「바닥 연결 조각」 everywhere, never 「바닥 조각」', () => {
    expect(JSON.stringify(lesson)).not.toContain('바닥 조각');
  });

  it('names the four small pieces 「연결 조각」 and the bottom one 「바닥 연결 조각」 in the tray', () => {
    const ko = JSON.parse(readFileSync(join(repoRoot, 'content/catalogs/making-parts.ko.json'), 'utf8')) as {
      names: Record<string, Record<string, string>>;
    };
    expect(ko.names['mdf-cross']?.['g1-2']).toBe('연결 조각');
    expect(ko.names['mdf-floor']?.['g1-2']).toBe('바닥 연결 조각');
  });

  it('is in the Making lab order', () => {
    expect(index.labs.get('making')?.lessonOrder).toContain(LESSON_ID);
  });

  describe.each(['g1-2', 'g3-4', 'g5-6'] as const)('band %s', (band) => {
    it('replays the body and wheel build into the complete motorcycle', () => {
      expect(lesson!.gradeBands).toContain(band);
      const compiled = compileLessonAssembly(lesson!, band, catalog!);
      expect(compiled.issues).toEqual([]);
      const asm = compiled.steps.filter((s) => s.kind === 'assemble');
      expect(asm.map((s) => s.stepId)).toEqual(['build-11-body-plates', 'build-12-rear-wheel-body', 'build-13-front-axle']);
      const end = asm.at(-1)!.end;
      const count = (partId: string) => end.instances.filter((i) => i.partId === partId).length;
      for (const [partId, n] of Object.entries(FINAL_PARTS)) expect(count(partId), partId).toBe(n);
      // The live workspace checks collisions: no finished part may overlap another.
      const engine = createAssemblyEngine({ catalog: catalog!, initial: end });
      for (const inst of end.instances) {
        expect(engine.checkCollision({ moving: { instanceIds: [inst.id] }, pose: inst.pose }), inst.id).toBe(false);
      }
    });

    it('has 3–5 quiz items and a prompt on every observe step', () => {
      const steps = stepsForBand(lesson!, band);
      const quiz = steps.find((s) => s.kind === 'quiz');
      if (quiz?.kind !== 'quiz') throw new Error('no quiz step');
      const items = quiz.items.filter((q) => !q.bands || q.bands.includes(band));
      expect(items.length).toBeGreaterThanOrEqual(3);
      expect(items.length).toBeLessThanOrEqual(5);
      for (const s of steps) if (s.kind === 'observe') expect(s.prompts.length, s.id).toBeGreaterThanOrEqual(1);
    });

    it('presentation captions fit 24 chars × 3 lines (content-spec §9)', () => {
      const captions: [string, GText | undefined][] = stepsForBand(lesson!, band).flatMap((s): [string, GText | undefined][] => {
        if (s.kind === 'assemble') return [[s.id, s.instruction]];
        if (s.kind === 'observe') return s.prompts.map((p, j): [string, GText] => [`${s.id}.prompts.${j}`, p]);
        if (s.kind === 'experiment') {
          return [[`${s.id}.question`, s.question], [`${s.id}.setup`, s.setupInstruction], ...s.trials.map((t): [string, GText | undefined] => [`${s.id}.${t.id}`, t.instruction])];
        }
        return [];
      });
      const over = captions.filter(([, t]) => t && captionLines(resolveText(t, band), 24) > 3).map(([path]) => path);
      expect(over).toEqual([]);
    });
  });

  it('every media file exists under public/, is a ≥1600px webp of ≤300 KB, and has alt text', () => {
    const refs = mediaRefs(lesson);
    expect(refs.length).toBeGreaterThanOrEqual(10);
    for (const m of refs) {
      const file = join(repoRoot, 'public', m.src);
      expect(existsSync(file), m.src).toBe(true);
      expect(m.src.endsWith('.webp'), m.src).toBe(true);
      expect(statSync(file).size, m.src).toBeLessThanOrEqual(300 * 1024);
      expect(webpWidth(readFileSync(file)), m.src).toBeGreaterThanOrEqual(1600);
      expect(m.alt?.ko, `${m.src} alt`).toBeTruthy();
    }
  });

  it('student text never states battery size, voltage or polarity', () => {
    const raw = JSON.parse(readFileSync(join(repoRoot, 'content/labs/making/toy-motorcycle-01.json'), 'utf8')) as unknown;
    const hits = studentStrings(raw).filter((s) => FORBIDDEN.some((re) => re.test(s.text)));
    expect(hits).toEqual([]);
  });
});

describe.each(['g1-2', 'g3-4', 'g5-6'] as const)('step 14 3D test drive @ %s', (band) => {
  it('drives toward the front wheel and auto-stops', () => {
    const step = lesson!.steps.find((s) => s.id === 'build-14-test-drive')!;
    expect(step.kind === 'observe' && step.subject.type).toBe('assembly');
    const subject = (step as ObserveStep).subject as ObserveAssemblySubject;
    expect(subject.simulation).toMatchObject({ scenarioId: 'vehicle', params: { driver: 'wheel-rear' } });
    const entry = compileLessonAssembly(lesson!, band, catalog!).steps.find((s) => s.stepId === step.id)!;
    expect(entry.kind).toBe('observe');
    expect(Object.keys(entry.start.instances)).toHaveLength(15);
    const engine = createAssemblyEngine({ catalog: catalog!, initial: entry.start });
    const sim = createScenarioSimulation('vehicle', { engine, params: subject.simulation!.params });
    expect(sim.build(engine.store.getState().assembly, catalog!, [])).toEqual({ ok: true });
    sim.start();
    for (let t = 0; t < 1; t += 1 / 50) sim.step(1 / 50);
    expect(sim.frame().rootOffset[0]).toBeGreaterThan(0);
    expect(Math.abs(sim.outputs().perInstance['wheel-front']!.rpm)).toBeGreaterThan(0);
    for (let t = 0; t < 30; t += 1 / 50) sim.step(1 / 50);
    expect(sim.status).toBe('paused');
    const turns = Number(subject.simulation!.params['crankTurns']);
    expect(sim.outputs().vehicle!.distance).toBeCloseTo(turns * 2 * Math.PI * 2, 3);
    sim.stop();
    engine.dispose();
  });
});
