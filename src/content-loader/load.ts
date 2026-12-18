import {
  CatalogLabels, ConceptsFile, GlossaryFile, Lab, Lesson, PartCatalog,
  type AssemblyStepGoal, type GradeBand, type LessonStep, type PartDefinition,
} from '@/contracts';
import type { z } from 'zod';
import { CAPTION_CHARS_PER_LINE, captionOverflows } from './caption';
import type { ContentIndex, ContentIssue, LoadOptions, LoadResult, RawContent } from './types';

/**
 * Builds a validated content index from raw JSON files (shape via zod, then cross-references,
 * docs/content-schema.md §9). Pure: used by the app (Vite glob) and by scripts/validate-content.ts (fs).
 */
export function buildContentIndex(raw: RawContent, options: LoadOptions = {}): LoadResult {
  const issues: ContentIssue[] = [];
  const labs = new Map<string, Lab>();
  const lessons = new Map<string, Lesson>();
  const lessonFiles = new Map<string, string>();
  const catalogs = new Map<string, PartCatalog>();
  const catalogLabels = new Map<string, CatalogLabels>();
  const concepts = new Map<string, z.infer<typeof ConceptsFile>['concepts'][number]>();

  const parse = <S extends z.ZodType>(schema: S, file: string, data: unknown): z.infer<S> | undefined => {
    const r = schema.safeParse(data);
    if (r.success) return r.data;
    for (const issue of r.error.issues) {
      issues.push({ level: 'error', file, path: issue.path.join('.'), message: issue.message });
    }
    return undefined;
  };

  for (const [file, data] of Object.entries(raw.files).sort(([a], [b]) => a.localeCompare(b))) {
    const rel = file.replace(/^.*?content\//, 'content/');
    let m: RegExpMatchArray | null;
    if (rel === 'content/concepts.json') {
      parse(ConceptsFile, rel, data)?.concepts.forEach((c) => concepts.set(c.id, c));
    } else if (rel.startsWith('content/glossary/')) {
      parse(GlossaryFile, rel, data);
    } else if ((m = rel.match(/^content\/catalogs\/([a-z0-9-]+)\.ko\.json$/))) {
      const labels = parse(CatalogLabels, rel, data);
      if (labels) {
        if (labels.catalogId !== m[1]) issues.push({ level: 'error', file: rel, message: `catalogId must be "${m[1]}"` });
        catalogLabels.set(labels.catalogId, labels);
      }
    } else if ((m = rel.match(/^content\/catalogs\/([a-z0-9-]+)\.json$/))) {
      const cat = parse(PartCatalog, rel, data);
      if (cat) {
        if (cat.catalogId !== m[1]) issues.push({ level: 'error', file: rel, message: `catalogId must be "${m[1]}"` });
        catalogs.set(cat.catalogId, cat);
      }
    } else if ((m = rel.match(/^content\/labs\/([a-z0-9]+)\/lab\.json$/))) {
      const lab = parse(Lab, rel, data);
      if (lab) {
        if (lab.id !== m[1]) issues.push({ level: 'error', file: rel, message: `lab id must be "${m[1]}"` });
        labs.set(lab.id, lab);
      }
    } else if ((m = rel.match(/^content\/labs\/([a-z0-9]+)\/([a-z0-9-]+)\.json$/))) {
      const lesson = parse(Lesson, rel, data);
      if (lesson) {
        if (lesson.id !== `${m[1]}/${m[2]}`) issues.push({ level: 'error', file: rel, message: `lesson id must be "${m[1]}/${m[2]}" (file name = slug)` });
        if (lesson.labId !== m[1]) issues.push({ level: 'error', file: rel, message: `labId must be "${m[1]}"` });
        if (lessons.has(lesson.id)) issues.push({ level: 'error', file: rel, message: `duplicate lesson id ${lesson.id}` });
        lessons.set(lesson.id, lesson);
        lessonFiles.set(lesson.id, rel);
      }
    } else {
      issues.push({ level: 'warning', file: rel, message: 'unrecognized content file (ignored)' });
    }
  }

  const index: ContentIndex = { labs, lessons, catalogs, catalogLabels, concepts };

  for (const [id, lab] of labs) {
    const file = `content/labs/${id}/lab.json`;
    if (lab.partCatalogId && !catalogs.has(lab.partCatalogId)) {
      issues.push({ level: 'error', file, message: `part catalog "${lab.partCatalogId}" not found` });
    }
    for (const lessonId of lab.lessonOrder) {
      if (!lessons.has(lessonId)) issues.push({ level: 'warning', file, message: `lessonOrder references missing lesson ${lessonId}` });
    }
  }
  for (const [labelsId, labels] of catalogLabels) {
    const cat = catalogs.get(labelsId);
    if (!cat) continue;
    for (const p of cat.parts) {
      if (!labels.names[p.id]) issues.push({ level: 'warning', file: `content/catalogs/${labelsId}.ko.json`, message: `no kid-facing name for part ${p.id}` });
    }
  }
  for (const [id, lesson] of lessons) {
    validateLesson(lesson, lessonFiles.get(id) ?? id, index, options, issues);
  }
  return { index, issues };
}

function validateLesson(lesson: Lesson, file: string, index: ContentIndex, options: LoadOptions, issues: ContentIssue[]): void {
  const err = (message: string, path?: string) => issues.push({ level: 'error', file, message, ...(path ? { path } : {}) });
  const warn = (message: string, path?: string) => issues.push({ level: 'warning', file, message, ...(path ? { path } : {}) });
  const lab = index.labs.get(lesson.labId);
  if (!lab) err(`lab "${lesson.labId}" not found`);
  const caps = new Set(lab?.capabilities ?? []);
  const catalog = lab?.partCatalogId ? index.catalogs.get(lab.partCatalogId) : undefined;
  const steps = lesson.steps;
  const bands = new Set(lesson.gradeBands);

  // Rule 1 — step order.
  if (steps[0]?.kind !== 'intro') err('first step must be intro', 'steps.0');
  if (steps.at(-1)?.kind !== 'wrapUp') err('last step must be wrapUp', `steps.${steps.length - 1}`);
  if (!steps.some((s) => s.kind === 'quiz')) err('lesson needs at least one quiz step');
  if (!steps.some((s) => s.kind === 'explain')) err('lesson needs at least one explain step');
  if (caps.has('assembly')) {
    const firstExp = steps.findIndex((s) => s.kind === 'experiment');
    const firstAsm = steps.findIndex((s) => s.kind === 'assemble');
    if (firstExp >= 0 && (firstAsm < 0 || firstAsm > firstExp)) err('an assemble step must come before the first experiment');
  }

  // Rule 2 — unique ids.
  dupes(steps.map((s) => s.id)).forEach((d) => err(`duplicate step id ${d}`));
  // Step id "webtoon" would be shadowed by the lesson webtoon route (CR-7).
  steps.forEach((s, i) => { if (s.id === 'webtoon') err('reserved step id webtoon', `steps.${i}`); });

  // Rule 9 — band filters.
  const checkBands = (b: readonly GradeBand[] | undefined, path: string) =>
    b?.forEach((x) => bands.has(x) || err(`band ${x} is not in lesson.gradeBands`, path));

  // Rules 3–5 — capabilities, catalog refs, replay order.
  const live = new Map<string, string>(); // instanceId -> partId
  const everAdded = new Set<string>();
  const misconceptions = new Set(lesson.misconceptions.map((m) => m.id));

  steps.forEach((step, i) => {
    const sp = `steps.${i}`;
    checkBands(step.bands, `${sp}.bands`);
    step.hints?.forEach((h, j) => checkBands(h.bands, `${sp}.hints.${j}.bands`));
    dupes(step.hints?.map((h) => h.id) ?? []).forEach((d) => err(`duplicate hint id ${d}`, sp));
    if (step.kind === 'assemble') {
      if (!caps.has('assembly')) err('assemble step requires the lab "assembly" capability', sp);
      applyBuild(step.goal, sp + '.goal');
    }
    if (step.kind === 'experiment') validateExperiment(step, sp);
    if (step.kind === 'observe' && step.subject.type === 'parts') {
      step.subject.partIds.forEach((pid) => partDef(pid, `${sp}.subject`));
    }
    // Rule 3 — a 3D model with hotspots needs specimenObserve or assembly (content-schema §9).
    if (step.kind === 'observe' && step.subject.type === 'model') {
      const hotspots = step.subject.hotspots ?? [];
      if (hotspots.length > 0 && !caps.has('specimenObserve') && !caps.has('assembly')) {
        err('observe model hotspots require the lab "specimenObserve" or "assembly" capability', `${sp}.subject`);
      }
      dupes(hotspots.map((h) => h.id)).forEach((d) => err(`duplicate hotspot id ${d}`, `${sp}.subject`));
    }
    // CR-12 — the assembly built so far, optionally driven by a simulation.
    if (step.kind === 'observe' && step.subject.type === 'assembly') {
      const path = `${sp}.subject`;
      if (!caps.has('assembly')) err('observe assembly subject requires the lab "assembly" capability', path);
      if (!steps.slice(0, i).some((s) => s.kind === 'assemble')) err('observe assembly subject needs an earlier assemble step', path);
      const sim = step.subject.simulation;
      if (sim) {
        if (!caps.has('simulation')) err('observe assembly simulation requires the lab "simulation" capability', path);
        checkScenario(sim.scenarioId, path);
        const driver = sim.params['driver'];
        if (typeof driver === 'string' && !live.has(driver)) err(`simulation driver ${driver} is not in the assembly`, path);
      }
    }
    if (step.kind === 'explain') step.misconceptionIds?.forEach((m) => misconceptions.has(m) || err(`unknown misconception ${m}`, sp));
    if (step.kind === 'quiz') validateQuiz(step, sp);
    if (step.kind === 'wrapUp' && step.nextLessonId && !index.lessons.has(step.nextLessonId)) {
      warn(`nextLessonId ${step.nextLessonId} not found`, sp);
    }
  });

  lesson.concepts.forEach((c) => index.concepts.size === 0 || index.concepts.has(c) || err(`unknown concept ${c}`, 'concepts'));
  lesson.prerequisites?.forEach((p) => index.lessons.has(p) || err(`unknown prerequisite ${p}`, 'prerequisites'));
  lesson.kit?.parts.forEach((p, j) => partDef(p.partId, `kit.parts.${j}`));
  lesson.objectives.forEach((o, j) => checkBands(o.bands, `objectives.${j}.bands`));

  // Rule 12 — timing (warning).
  const total = steps.filter((s) => !s.optional).reduce((n, s) => n + s.durationMin, 0);
  if (Math.abs(total - lesson.defaultMinutes) > lesson.defaultMinutes * 0.15) {
    warn(`non-optional steps total ${total} min, defaultMinutes is ${lesson.defaultMinutes} (±15%)`);
  }

  // Rule 13 — presentation captions fit (warning; ui-design-guide §5).
  for (const o of captionOverflows(lesson)) {
    warn(`caption too long for presentation (${o.lines} lines at ${CAPTION_CHARS_PER_LINE} chars, ${o.band})`, o.path);
  }

  // Rule 9 — every GText resolves to Korean for every lesson band.
  walkTexts(lesson, '', (text, path) => {
    if (text.all) return;
    for (const b of lesson.gradeBands) if (!text[b]) err(`text has no "${b}" or "all" variant`, path);
  });

  function partDef(partId: string, path: string): PartDefinition | undefined {
    if (!catalog) {
      err(`part ${partId} referenced but lab has no part catalog`, path);
      return undefined;
    }
    const def = catalog.parts.find((p) => p.id === partId);
    if (!def) err(`unknown part ${partId} in catalog ${catalog.catalogId}`, path);
    return def;
  }

  function applyBuild(goal: AssemblyStepGoal, path: string): void {
    for (const id of goal.removeParts ?? []) {
      if (!live.has(id)) err(`removes ${id} which is not in the assembly`, path);
      live.delete(id);
    }
    goal.addParts.forEach((p, j) => {
      if (everAdded.has(p.instanceId)) err(`instanceId ${p.instanceId} reused`, `${path}.addParts.${j}`);
      partDef(p.partId, `${path}.addParts.${j}`);
      live.set(p.instanceId, p.partId);
      everAdded.add(p.instanceId);
    });
    goal.connections.forEach((c, j) => {
      for (const end of [c.a, c.b]) {
        const partId = live.get(end.instanceId);
        if (!partId) {
          err(`connection uses ${end.instanceId} before it is added (or after removal)`, `${path}.connections.${j}`);
          continue;
        }
        const def = catalog?.parts.find((p) => p.id === partId);
        if (def && !def.ports.some((p) => p.id === end.portId)) {
          err(`part ${partId} has no port ${end.portId}`, `${path}.connections.${j}`);
        }
      }
    });
    goal.highlight?.forEach((h) => live.has(h) || err(`highlight ${h} is not in the assembly`, path));
  }

  function checkScenario(id: string, path: string): void {
    const known = options.knownScenarioIds;
    if (!known) warn(`scenario "${id}" not checked (engine registry unavailable)`, path);
    else if (!known.includes(id)) err(`unknown simulation scenario ${id}`, path);
  }

  function validateExperiment(step: Extract<LessonStep, { kind: 'experiment' }>, sp: string): void {
    if (step.simulation) {
      if (!caps.has('simulation')) err('experiment.simulation requires the lab "simulation" capability', sp);
      checkScenario(step.simulation.scenarioId, sp);
    }
    const indep = new Map(step.variables.independent.map((v) => [v.id, v]));
    [...step.variables.independent, ...step.variables.dependent].forEach((v) => checkBands(v.bands, `${sp}.variables.${v.id}.bands`));
    const dep = step.variables.dependent.map((v) => v.id);
    dupes(step.trials.map((t) => t.id)).forEach((d) => err(`duplicate trial id ${d}`, sp));
    const snapshot = new Map(live);
    step.trials.forEach((t, j) => {
      const tp = `${sp}.trials.${j}`;
      checkBands(t.bands, `${tp}.bands`);
      for (const [k, v] of Object.entries(t.setup)) {
        const variable = indep.get(k);
        if (!variable) err(`setup key ${k} is not an independent variable`, tp);
        else if (variable.kind === 'categorical' && !variable.values?.some((x) => x.id === v)) err(`setup value ${String(v)} is not a value of ${k}`, tp);
      }
      for (const d of dep) {
        // A band-limited variable is only required in trials that share a band with it.
        const dv = step.variables.dependent.find((v) => v.id === d);
        const tBands = t.bands ?? lesson.gradeBands;
        if (dv?.bands && !dv.bands.some((b) => tBands.includes(b))) continue;
        const n = t.expected.filter((e) => e.variableId === d).length;
        if (n !== 1) err(`trial needs exactly one expected observation for ${d} (has ${n})`, tp);
      }
      if (t.setupGoal) {
        if (!caps.has('assembly')) err('setupGoal requires the lab "assembly" capability', tp);
        applyBuild(t.setupGoal, `${tp}.setupGoal`);
        // Trials are alternatives: restore the post-assembly state for the next trial.
        live.clear();
        snapshot.forEach((v, k) => live.set(k, v));
      }
    });
  }

  function validateQuiz(step: Extract<LessonStep, { kind: 'quiz' }>, sp: string): void {
    dupes(step.items.map((q) => q.id)).forEach((d) => err(`duplicate quiz item id ${d}`, sp));
    step.items.forEach((q, j) => {
      checkBands(q.bands, `${sp}.items.${j}.bands`);
      if (q.misconceptionId && !misconceptions.has(q.misconceptionId)) err(`unknown misconception ${q.misconceptionId}`, `${sp}.items.${j}`);
    });
    for (const b of lesson.gradeBands) {
      const n = step.items.filter((q) => !q.bands || q.bands.includes(b)).length;
      if (n < 3 || n > 5) warn(`quiz resolves to ${n} items for ${b} (expected 3–5)`, sp);
    }
    step.shortSessionItemIds?.forEach((id) => step.items.some((q) => q.id === id) || err(`shortSessionItemIds has unknown item ${id}`, sp));
  }
}

const GTEXT_KEYS = new Set(['all', 'g1-2', 'g3-4', 'g5-6']);
type NormalizedText = Partial<Record<'all' | GradeBand, { ko: string }>>;

function isNormalizedText(v: unknown): v is NormalizedText {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const keys = Object.keys(v);
  return keys.length > 0 && keys.every((k) => GTEXT_KEYS.has(k))
    && Object.values(v).every((x) => !!x && typeof x === 'object' && typeof (x as { ko?: unknown }).ko === 'string');
}

function walkTexts(v: unknown, path: string, visit: (t: NormalizedText, path: string) => void): void {
  if (isNormalizedText(v)) return visit(v, path);
  if (Array.isArray(v)) v.forEach((x, i) => walkTexts(x, path ? `${path}.${i}` : String(i), visit));
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) walkTexts(x, path ? `${path}.${k}` : k, visit);
  }
}

function dupes(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const out = new Set<string>();
  for (const id of ids) (seen.has(id) ? out : seen).add(id);
  return [...out];
}
