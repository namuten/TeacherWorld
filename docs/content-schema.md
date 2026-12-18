# Content Schema — Labs, Lessons, Steps

**Status: Accepted with amendments** (was: Draft)

> **Leader amendments (Stage 0):** accepted with changes — see `docs/stage0-contract.md` §2 (R4, R5, R10, R11, R14–R18) and `docs/architecture.md` §4. Notably: `Connection.via` removed (connectors are instances), `Connection.orient?` and `AssembleStep.goalOverride?` added, catalog geometry/ports file owned by A01, media under `public/assets/content/`. Where they disagree with this draft, they win.
Author: Agent 03 (Science Learning Designer) · Stage 0 · 2026-12-08
Final types live in `src/contracts` (Team Leader). This document proposes shapes only. All sketches are written to map 1:1 onto zod 4 schemas (literal unions, discriminated unions, plain objects, no functions or classes).

---

## 1. Goals

1. **Content is data.** Lessons are JSON files under `content/`. No code, no component imports, no HTML.
2. **Category-agnostic.** The same `Lab → Lesson → LessonStep` model serves Making, Plant, Animal and Insect labs. Making-specific parts (assembly) are optional, capability-gated step payloads.
3. **Grade-variant text.** One lesson serves several grade bands; text resolves per band with a fallback.
4. **Reference-only to the engine.** Content refers to part IDs, port IDs and simulation scenario IDs as strings. The 3D Engineer defines what they mean. The content-loader cross-checks them at build/test time.
5. **Validatable.** Every rule in §9 is checkable either by zod (shape) or by the content-loader (cross-references).

---

## 2. ID conventions

| Thing | Format | Regex | Example |
|---|---|---|---|
| Lab ID | lowercase word | `^[a-z][a-z0-9]*$` | `making`, `insect` |
| Lesson ID | `<labId>/<slug>-<NN>` | `^[a-z][a-z0-9]*\/[a-z0-9]+(?:-[a-z0-9]+)*-\d{2}$` | `making/gear-car-01` |
| Step ID | kebab-case, unique within lesson | `^[a-z0-9]+(?:-[a-z0-9]+)*$` | `build-03`, `exp-gear-ratio` |
| Part ID (catalog, owned by 3D Engineer) | kebab-case | same as step ID | `beam-11`, `gear-24t`, `pin-long` |
| Port ID (owned by 3D Engineer) | kebab-case | same as step ID | `hole-4`, `axle-end-a` |
| Part instance ID (lesson-scoped) | kebab-case, unique within lesson | same as step ID | `side-left`, `crank-gear` |
| Quiz item / choice / hint / variable / trial ID | kebab-case, unique within parent | same as step ID | `q1`, `c-a`, `iv-gear-pair` |
| Misconception ID | `mc-` prefix | `^mc-[a-z0-9-]+$` | `mc-big-gear-faster` |
| Concept ID | kebab-case, from `content/concepts.json` | same as step ID | `gear-ratio` |
| Simulation scenario ID (owned by 3D Engineer) | kebab-case | same as step ID | `gear-train`, `frame-racking` |

Rules:
- `NN` is a two-digit sequence for variants of the same topic (`gear-car-01`, `gear-car-02`). A new number = a different lesson, not a new version.
- The lesson file name equals the slug part: `content/labs/making/gear-car-01.json` has `id: "making/gear-car-01"`.
- IDs are **never reused** after publishing, even if a lesson is deleted (localStorage stores “last lesson position” by ID).
- IDs are English. Korean only appears in text fields.

---

## 3. Versioning

Two independent version numbers:

| Field | Where | Meaning | Bump rule |
|---|---|---|---|
| `schemaVersion` | top of every content file | Content **format** version (integer) | Team Leader bumps when the schema changes incompatibly. Loader rejects unknown versions; migrations live in `src/content-loader/migrations/`. Starts at `1`. |
| `version` | Lab and Lesson | Content **edition** (semver string) | PATCH: typo/wording. MINOR: add hint/quiz item/trial, change durations. MAJOR: change build steps or step IDs (invalidates saved positions). |

Plus `status: "draft" | "review" | "published"`, `updatedAt` (ISO date) and `review` metadata. Only `published` lessons appear in the teacher's lesson list in production builds; `draft` and `review` show in dev builds with a badge.

---

## 4. Shared primitives

```ts
// ----- grade bands -----
export type GradeBand = "g1-2" | "g3-4" | "g5-6";
export const GRADE_BANDS = ["g1-2", "g3-4", "g5-6"] as const;

// ----- localization -----
// MVP ships Korean only. `en` is reserved so we never need a format change to add it.
export type LocaleCode = "ko" | "en";
export type L10n = { ko: string; en?: string };

// ----- grade-variant text -----
// `all` is the fallback; band keys override it for that band.
export type GText = {
  all?: L10n;
  "g1-2"?: L10n;
  "g3-4"?: L10n;
  "g5-6"?: L10n;
};

// Authoring shorthand accepted by the loader and normalized to GText:
//   "문장"                       -> { all: { ko: "문장" } }
//   { "ko": "문장" }              -> { all: { ko: "문장" } }
//   { "all": "...", "g1-2": "..." } (string values) -> each wrapped in { ko }
export type GTextInput = string | L10n | Partial<Record<"all" | GradeBand, string | L10n>>;

// Resolution (runtime, pure function in content-loader):
//   resolve(text, band, locale="ko") = text[band]?.[locale] ?? text.all?.[locale] ?? text[band]?.ko ?? text.all?.ko

// ----- band filter -----
// Any element with `bands` is shown only for those bands. Omitted = all bands of the lesson.
export type BandFilter = { bands?: GradeBand[] };

// ----- media -----
export type MediaRef = {
  id: string;                              // kebab-case, unique within lesson
  kind: "image" | "video" | "audio" | "model" | "sceneSnapshot";
  src: string;                             // path relative to public/, e.g. "assets/content/making/gear-car-01/bike-gears.webp"
                                           // for kind "model": catalog part ID or model path owned by 3D Engineer
                                           // for kind "sceneSnapshot": ID of an assembly state, e.g. "after:build-05"
  alt?: L10n;                              // REQUIRED for image/video (accessibility + teacher read-aloud)
  caption?: GText;
  credit?: string;                         // license/source, required for third-party media
  durationSec?: number;                    // video/audio
};

// ----- hints -----
export type Hint = BandFilter & {
  id: string;
  level: 1 | 2 | 3;                        // 1 = nudge, 2 = specific, 3 = near-answer
  text: GText;
  media?: MediaRef[];
};

// ----- teacher notes (Korean, teacher-facing, never shown to students) -----
export type TeacherNote = BandFilter & {
  kind: "tip" | "safety" | "misconception" | "differentiation" | "answer" | "timing" | "materials";
  text: L10n;
  misconceptionId?: string;                // when kind = "misconception"
};
```

---

## 5. Lab, catalog, lesson

### 5.1 Lab

```ts
export type LabCapability =
  | "assembly"          // has a part catalog; allows `assemble` steps
  | "simulation"        // allows `experiment.simulation`
  | "specimenObserve";  // allows observe steps with 3D/2D specimens and hotspots

export type Lab = {
  schemaVersion: 1;
  id: string;                              // "making"
  version: string;                         // semver
  title: L10n;                             // "만들기 실험실"
  description: GText;
  icon: MediaRef;
  capabilities: LabCapability[];
  partCatalogId?: string;                  // required iff capabilities includes "assembly"; e.g. "making-parts"
  lessonOrder: string[];                   // lesson IDs in recommended order
  status: "draft" | "review" | "published";
};
```

### 5.2 Part catalog (reference; geometry owned by 3D Engineer)

Content only needs this subset. The 3D Engineer's full catalog type extends it.

```ts
export type PartCatalogEntry = {
  id: string;                              // "gear-24t"
  category: "beam" | "plate" | "pin" | "axle" | "wheel" | "gear" | "pulley" | "crank" | "bushing" | "connector" | "other";
  ports: string[];                         // port IDs defined by 3D Engineer, e.g. ["hole-1", ..., "hole-11"]
  model: string;                           // path under public/assets/models/
  // Kid-facing names — owned by Science Designer (see report D3)
  name: GText;                             // { "g1-2": {ko:"긴 막대"}, all: {ko:"11구멍 빔"} }
  attributes?: Record<string, number | string>; // e.g. { teeth: 24, holes: 11 }
};
```

### 5.3 Lesson

```ts
export type CurriculumLink = {
  framework: "kr-2022";                    // 2022 개정 교육과정
  gradeGroup: "1-2" | "3-4" | "5-6";
  subject: "슬기로운 생활" | "즐거운 생활" | "과학" | "실과" | "수학";
  area?: string;                           // e.g. "운동과 에너지"
  standardCode?: string;                   // e.g. "[4과..-..]" — OPTIONAL until verified
  alignment: "core" | "enrichment";
  note?: L10n;
};

export type Misconception = {
  id: string;                              // "mc-big-gear-faster"
  belief: L10n;                            // what students think
  correction: L10n;                        // scientific view, teacher-facing
};

export type KitRequirement = {
  catalogId?: string;                      // "making-parts" (assembly labs)
  parts: { partId: string; qty: number }[];          // per build unit (one model)
  buildUnit: "student" | "pair" | "group";            // who builds one model
  extraMaterials?: { name: L10n; qty?: string }[];   // non-kit: ruler, coins, string…
};

export type SessionPlan = {
  minutes: 40 | 60 | 80;
  skipStepIds: string[];                   // steps hidden in this plan
  durationOverrides?: Record<string, number>; // stepId -> minutes
};

export type Lesson = {
  schemaVersion: 1;
  id: string;                              // "making/gear-car-01"
  labId: string;                           // must equal the prefix of id
  version: string;                         // semver
  status: "draft" | "review" | "published";
  updatedAt: string;                       // ISO date
  review?: {
    scienceReviewer?: string;              // name/role, required for "published"
    reviewedAt?: string;
    teacherPilot?: boolean;                // tried in a real class
  };

  title: GText;                            // Korean title, may vary by band
  keyQuestion: GText;                      // 핵심 질문
  summary: GText;                          // 1–2 sentences, teacher-facing card
  gradeBands: GradeBand[];                 // ≥1
  defaultMinutes: 40 | 60 | 80;
  sessionPlans?: SessionPlan[];

  objectives: (BandFilter & { id: string; text: GText })[];  // 2–4
  concepts: string[];                      // concept IDs from content/concepts.json
  curriculumLinks: CurriculumLink[];
  misconceptions: Misconception[];
  prerequisites?: string[];                // lesson IDs
  kit?: KitRequirement;                    // required for labs with "assembly"
  safety?: L10n[];                         // shown on the lesson card and at intro

  steps: LessonStep[];                     // ordered
  teacherNotes?: TeacherNote[];            // lesson-level
  media?: MediaRef[];                      // lesson-level (thumbnail first)
  webtoon?: LessonWebtoon;                 // student review webtoon at #/labs/<lab>/lessons/<slug>/webtoon (CR-7)
};

export type LessonWebtoon = {
  title: GText;                            // e.g. "세 번째 톱니바퀴의 비밀"
  pages: MediaRef[];                       // min 1, every kind "image"; alt = the page's Korean dialogue in reading order
  credit?: string;                         // shown under the strip, e.g. "그림: AI 도구로 제작"
};
```

Webtoon example (page files live under `public/`; a test checks every `src` exists):

```json
"webtoon": {
  "title": "세 번째 톱니바퀴의 비밀",
  "credit": "그림: AI 도구로 제작",
  "pages": [
    { "id": "webtoon-p1", "kind": "image", "src": "assets/content/making/gear-spinner-01/webtoon/p1.webp",
      "alt": { "ko": "지호: 서연아, 시계 속 톱니 세 개가 이어져 있으면 마지막 바퀴도 같은 쪽으로 돌까? …" } }
  ]
}
```

---

## 6. Lesson steps (discriminated union on `kind`)

```ts
type StepBase = BandFilter & {
  id: string;
  title: GText;                            // short heading on the display
  durationMin: number;                     // suggested, for defaultMinutes plan
  optional?: boolean;                      // may be skipped (40-min plans, fast/slow classes)
  hints?: Hint[];
  teacherNotes?: TeacherNote[];
  media?: MediaRef[];
};

// ---------- intro ----------
export type IntroStep = StepBase & {
  kind: "intro";
  hook: GText;                             // opening question / story
  showKeyQuestion: boolean;                // display lesson.keyQuestion
};

// ---------- observe ----------
export type Hotspot = {
  id: string;
  label: GText;                            // "머리", "더듬이"
  description?: GText;
  anchor: string;                          // reference-only: model node name or 2D coords "x,y" (owned by renderer)
};

export type ObserveSubject =
  | { type: "parts"; partIds: string[] }                       // Making: look at kit parts
  | { type: "model"; model: MediaRef; hotspots?: Hotspot[] }   // any lab: 3D/2D specimen
  | { type: "media"; media: MediaRef[] }                       // photos/video only
  | { type: "assembly"; camera?: CameraPresetId;               // CR-12: the assembly built so far, view-only
      simulation?: { scenarioId: string; params: Record<string, number | string | boolean>;
                     runLabel?: GText; stopLabel?: GText } }; // run/stop button labels (default 실행/멈춤)

export type Prediction = {
  question: GText;
  choices: { id: string; text: GText; media?: MediaRef }[];
  // No correct answer here on purpose: predictions are not graded.
};

export type ObserveStep = StepBase & {
  kind: "observe";
  subject: ObserveSubject;
  prompts: GText[];                        // "무엇이 다른가요?"
  prediction?: Prediction;
};

// ---------- assemble ----------
export type PartPlacement = { instanceId: string; partId: string };
export type PortRef = { instanceId: string; portId: string };
export type Connection = {
  a: PortRef;
  b: PortRef;
  via?: PartPlacement;                     // connector part (pin/axle) if the joint uses one
  note?: string;                           // free English note for the 3D engineer, not shown
};

export type AssemblyStepGoal = {
  addParts: PartPlacement[];               // new instances introduced in this step
  removeParts?: string[];                  // instanceIds removed (e.g. gear swaps)
  connections: Connection[];               // required joints after this step
  highlight?: string[];                    // instanceIds to highlight (default: addParts)
  camera?: string;                         // reference-only camera preset ID, e.g. "top", "side-left"
  // Goal semantics: after this step the assembly must CONTAIN these connections.
  // Exact pose/rotation is resolved by the engine's snap rules, not by content.
};

export type AssembleStep = StepBase & {
  kind: "assemble";
  instruction: GText;                      // student-facing, 1 action (g1-2) / ≤2 actions (g3+)
  goal: AssemblyStepGoal;
  check: "teacher" | "engine";             // who confirms completion on the display
  commonErrors?: { text: GText; fix: GText }[];   // e.g. gears not aligned
};

// ---------- experiment ----------
export type Variable = {
  id: string;
  label: GText;                            // "톱니바퀴 짝"
  kind: "categorical" | "number" | "count" | "rating";
  unit?: string;                           // "cm", "바퀴", "초"
  values?: { id: string; label: GText }[]; // categorical/rating levels
};

export type ExpectedObservation = {
  variableId: string;                      // a dependent variable
  value?: number | string;                 // ideal/model value (number, or a value ID for categorical/rating)
  tolerance?: number;                      // ± for number/count
  description: GText;                      // what students should notice
};

export type Trial = BandFilter & {
  id: string;
  label: GText;                            // "A: 24 → 24"
  setup: Record<string, string | number>;  // independentVariableId -> value ID or number
  setupGoal?: AssemblyStepGoal;            // kit change needed for this trial (assembly labs)
  instruction?: GText;
  expected: ExpectedObservation[];         // one per dependent variable
  extension?: boolean;                     // only in 80-min plan / fast classes
};

export type ExperimentStep = StepBase & {
  kind: "experiment";
  question: GText;                         // "톱니바퀴를 바꾸면 바퀴가 도는 횟수가 어떻게 달라질까?"
  setupInstruction?: GText;
  variables: {
    independent: Variable[];               // 다르게 할 조건 (exactly 1 in g1-2 and g3-4)
    dependent: Variable[];                 // 측정할 것 / 관찰할 것
    controlled: GText[];                   // 같게 할 조건
  };
  trials: Trial[];                         // ≥2
  repeats?: number;                        // repeated measurements per trial (g5-6: 3)
  recordTable: boolean;                    // show a fill-in table on the display
  classOrganization?: "all-same" | "jigsaw"; // jigsaw: groups do different trials, then share
  simulation?: {
    scenarioId: string;                    // reference-only, engine registry
    params: Record<string, number | string | boolean>;
    trialParams?: Record<string, Record<string, number | string | boolean>>; // trialId -> overrides
  };
  realVsSimNote?: GText;                   // why the kit result may differ from the screen
};

// ---------- explain ----------
export type ExplainStep = StepBase & {
  kind: "explain";
  body: GText[];                           // paragraphs, short; band variants expected
  keyTerms?: (BandFilter & { term: L10n; definition: GText })[];
  misconceptionIds?: string[];             // which lesson misconceptions this step addresses
  realWorld?: { text: GText; media?: MediaRef }[];  // 생활 속 예
};

// ---------- quiz ----------
type QuizBase = BandFilter & {
  id: string;
  prompt: GText;
  media?: MediaRef;
  feedback: {
    correct: GText;
    incorrect: GText;
    perChoice?: Record<string, GText>;     // choiceId -> targeted feedback for a specific wrong answer
  };
  explanation?: GText;                     // shown after reveal
  misconceptionId?: string;
};

export type QuizChoice = { id: string; text?: GText; media?: MediaRef };

export type QuizItem =
  | (QuizBase & { type: "multipleChoice"; choices: QuizChoice[]; answer: string[]; multiSelect: boolean })
  | (QuizBase & { type: "trueFalse"; answer: boolean })
  | (QuizBase & { type: "ordering"; items: QuizChoice[]; answer: string[] })       // correct order of item IDs
  | (QuizBase & { type: "imageSelect"; choices: (QuizChoice & { media: MediaRef })[]; answer: string[]; multiSelect: boolean });

export type QuizStep = StepBase & {
  kind: "quiz";
  items: QuizItem[];                       // 3–5 per resolved band
  shortSessionItemIds?: string[];          // subset used in 40-min plan
  revealMode: "teacher";                   // MVP: teacher reveals answers; no per-student scoring
};

// ---------- wrapUp ----------
export type WrapUpStep = StepBase & {
  kind: "wrapUp";
  takeaways: GText[];                      // exactly 3 recommended
  reflection?: GText;                      // 생각해 보기 질문
  homeConnection?: GText;                  // 집에서 찾아보기
  cleanupChecklist?: boolean;              // show kit parts list for counting back (assembly labs)
  nextLessonId?: string;
};

export type LessonStep =
  | IntroStep | ObserveStep | AssembleStep | ExperimentStep | ExplainStep | QuizStep | WrapUpStep;
```

### 6.1 Assembly reference contract (with 3D Engineer)

- Content says **what** must be connected (`instanceId.portId ↔ instanceId.portId`), never **where** in 3D space.
- Instance IDs persist across steps within a lesson. Step N may only connect instances added in steps ≤ N (or in the same step).
- The engine computes the expected assembly state at every step by replaying `goal`s in order (plus `setupGoal`s of the active trial). This gives the 3D view for “show step N” and enables jumping to any step.
- `check: "engine"` means the engine can verify the student's *digital* build (tablet mode). In normal classroom mode the teacher confirms (`"teacher"`), because students build physically.
- Port IDs in this document's examples (`hole-1`…) are **illustrative**; the 3D Engineer's catalog is authoritative and the loader validates against it.

---

## 7. Concepts and glossary files

```ts
// content/concepts.json
export type Concept = {
  id: string;                              // "gear-ratio"
  labIds: string[];
  name: GText;                             // band-specific names allowed
  bands: GradeBand[];                      // where it is taught
};

// content/glossary/ko.json — controlled kid-facing vocabulary
export type GlossaryEntry = {
  id: string;                              // "beam"
  term: GText;                             // { "g1-2": {ko:"막대"}, all: {ko:"빔"} }
  firstUseGloss?: GText;                   // "빔(구멍이 줄지어 뚫린 막대)"
  avoid?: string[];                        // words authors should not use, e.g. ["기어"] for g1-2
};
```

---

## 8. Example — Making step (JSON)

```json
{
  "id": "build-05",
  "kind": "assemble",
  "title": { "all": { "ko": "크랭크 축 끼우기" } },
  "durationMin": 3,
  "instruction": {
    "all": { "ko": "가장 긴 축을 두 빔의 4번 구멍에 넣으면서, 빔 사이에 24톱니 바퀴를 끼워요. 두 톱니바퀴가 맞물렸는지 확인해요." }
  },
  "goal": {
    "addParts": [
      { "instanceId": "crank-axle", "partId": "axle-10" },
      { "instanceId": "crank-gear", "partId": "gear-24t" }
    ],
    "connections": [
      { "a": { "instanceId": "crank-axle", "portId": "body" }, "b": { "instanceId": "side-left", "portId": "hole-4" } },
      { "a": { "instanceId": "crank-axle", "portId": "body" }, "b": { "instanceId": "side-right", "portId": "hole-4" } },
      { "a": { "instanceId": "crank-gear", "portId": "axle-hole" }, "b": { "instanceId": "crank-axle", "portId": "body" } },
      { "a": { "instanceId": "crank-gear", "portId": "teeth" }, "b": { "instanceId": "wheel-gear", "portId": "teeth" }, "note": "mesh" }
    ],
    "camera": "side-left"
  },
  "check": "teacher",
  "hints": [
    { "id": "h1", "level": 1, "text": "1번 구멍에서 3칸 떨어진 곳이 4번 구멍이에요." },
    { "id": "h2", "level": 2, "text": "두 톱니바퀴가 같은 줄에 오도록 위의 톱니바퀴를 옆으로 밀어 보세요." }
  ]
}
```

(String values for `text` use the GTextInput shorthand and are normalized by the loader.)

---

## 9. Validation rules

### 9.1 Shape (zod)

- All IDs match §2 regexes. `labId` equals the prefix of lesson `id`.
- `schemaVersion === 1`. `version` is valid semver. `updatedAt` is an ISO date.
- `gradeBands.length ≥ 1`, no duplicates.
- `L10n.ko` is non-empty after trim. No HTML tags (`/<[a-z]/i` rejected). Allowed inline markup: `**bold**` only.
- `MediaRef.alt` required when `kind` is `image` or `video`. `credit` required when `src` is under `assets/content/**/third-party/`.
- `Hint.level` ∈ {1,2,3}. `durationMin` > 0 and ≤ 30.
- `QuizItem`:
  - multipleChoice/imageSelect: 2–4 choices (g1-2: 2–3), `answer` non-empty, `answer.length === 1` unless `multiSelect`.
  - ordering: 3–5 items; `answer` is a permutation of item IDs.
  - trueFalse: boolean answer.
- `ExperimentStep`: `trials.length ≥ 2`; `independent.length ≥ 1`; `dependent.length ≥ 1`.

### 9.2 Cross-reference (content-loader, build/test time)

1. **Step order:** first step is `intro`, last is `wrapUp`; at least one `quiz`; at least one `explain`. Labs with `assembly` capability: at least one `assemble` before the first `experiment`.
2. **Unique IDs:** step IDs unique in lesson (step ID `webtoon` is reserved for the webtoon route); quiz item/choice/hint/trial/variable IDs unique in their parent; instanceIds unique in lesson.
3. **Capabilities:** `assemble` steps and `setupGoal` only in labs with `assembly`; `experiment.simulation` only with `simulation`; `observe.subject.type = "model"` with hotspots only with `specimenObserve` or `assembly`. `observe.subject.type = "assembly"` only with `assembly` and after an assemble step; its `simulation` only with `simulation`, with a known `scenarioId` and a `params.driver` (when given) that is in the assembly at that step (CR-12).
4. **Catalog:** every `partId` exists in the lab's catalog; every `portId` exists on that part; every `kit.parts` entry covers the max simultaneous count used in the build (loader computes it from goals).
5. **Assembly replay:** replaying goals in order never references an instance before it is added or after it is removed.
6. **Simulation:** `scenarioId` exists in the engine scenario registry; params match the scenario's declared param names.
7. **Experiment:** every `trial.setup` key is an independent variable ID and its value is a valid value ID (categorical) or number; every dependent variable has exactly one `ExpectedObservation` per trial.
8. **Quiz answers:** answer IDs exist among choices/items.
9. **Bands:** every `bands` filter ⊆ `lesson.gradeBands`. For every band in `gradeBands`, every `GText` resolves to non-empty Korean (either band-specific or `all`). For every band, the quiz step resolves to **3–5** items.
10. **Misconceptions:** every `misconceptionId` references `lesson.misconceptions[].id`.
11. **Links:** `prerequisites`, `nextLessonId`, `lab.lessonOrder` reference existing lesson IDs; no prerequisite cycles.
12. **Timing (warning, not error):** sum of non-optional `durationMin` within ±15% of `defaultMinutes`; each `sessionPlan` within ±15% of its `minutes`.
13. **Readability (warning):** Korean sentence length per band (see §11.3): g1-2 ≤ 25 syllables, g3-4 ≤ 35, g5-6 ≤ 45; instructions in g1-2 at most 2 sentences.
14. **Published gate:** `status: "published"` requires `review.scienceReviewer` and zero warnings marked `blocking`.

---

## 10. Category-agnostic example — Insect Lab

An Insect Lab lesson uses the same model, with no `assemble` steps. The lab declares `capabilities: ["specimenObserve"]` and has no part catalog.

```json
{
  "schemaVersion": 1,
  "id": "insect/insect-body-01",
  "labId": "insect",
  "version": "0.1.0",
  "status": "draft",
  "updatedAt": "2026-12-08",
  "title": { "all": { "ko": "곤충의 몸 살펴보기" } },
  "keyQuestion": { "all": { "ko": "곤충의 몸은 어떻게 나뉘어 있을까요?" } },
  "summary": { "all": { "ko": "개미 모형을 관찰하고 곤충의 몸이 머리, 가슴, 배로 나뉘며 다리가 6개임을 알아봅니다." } },
  "gradeBands": ["g3-4"],
  "defaultMinutes": 40,
  "objectives": [{ "id": "o1", "text": "곤충의 몸이 머리, 가슴, 배 세 부분으로 나뉘는 것을 말할 수 있어요." }],
  "concepts": ["insect-body-parts"],
  "curriculumLinks": [{ "framework": "kr-2022", "gradeGroup": "3-4", "subject": "과학", "area": "생명", "alignment": "core" }],
  "misconceptions": [{
    "id": "mc-spider-is-insect",
    "belief": { "ko": "거미도 곤충이다." },
    "correction": { "ko": "거미는 몸이 두 부분(머리가슴, 배)이고 다리가 8개라서 곤충이 아니다." }
  }],
  "steps": [
    { "id": "intro", "kind": "intro", "title": "곤충 친구를 만나요", "durationMin": 4,
      "hook": "개미와 거미, 둘 다 곤충일까요?", "showKeyQuestion": true },
    { "id": "observe-ant", "kind": "observe", "title": "개미 몸 관찰", "durationMin": 10,
      "subject": { "type": "model",
        "model": { "id": "ant", "kind": "model", "src": "assets/content/insect/insect-body-01/ant.glb", "alt": { "ko": "개미 3D 모형" } },
        "hotspots": [
          { "id": "head", "label": "머리", "anchor": "node:head" },
          { "id": "thorax", "label": "가슴", "description": "다리 6개와 날개가 붙는 곳이에요.", "anchor": "node:thorax" },
          { "id": "abdomen", "label": "배", "anchor": "node:abdomen" },
          { "id": "antennae", "label": "더듬이", "anchor": "node:antenna-l" }
        ] },
      "prompts": ["몸이 몇 부분으로 나뉘어 있나요?", "다리는 몇 개이고, 어디에 붙어 있나요?"] },
    { "id": "explain", "kind": "explain", "title": "곤충의 몸", "durationMin": 6,
      "body": ["곤충의 몸은 머리, 가슴, 배 세 부분으로 나뉘어요.", "다리 6개는 모두 가슴에 붙어 있어요."],
      "misconceptionIds": ["mc-spider-is-insect"] },
    { "id": "quiz", "kind": "quiz", "title": "확인 퀴즈", "durationMin": 5, "revealMode": "teacher",
      "items": [
        { "id": "q1", "type": "imageSelect", "multiSelect": true, "prompt": "곤충을 모두 골라 보세요.",
          "choices": [
            { "id": "ant", "media": { "id": "q-ant", "kind": "image", "src": "assets/content/insect/insect-body-01/ant.webp", "alt": { "ko": "개미" } } },
            { "id": "butterfly", "media": { "id": "q-bf", "kind": "image", "src": "assets/content/insect/insect-body-01/butterfly.webp", "alt": { "ko": "나비" } } },
            { "id": "spider", "media": { "id": "q-sp", "kind": "image", "src": "assets/content/insect/insect-body-01/spider.webp", "alt": { "ko": "거미" } } }
          ],
          "answer": ["ant", "butterfly"],
          "feedback": { "correct": "맞아요! 개미와 나비는 다리가 6개인 곤충이에요.",
                        "incorrect": "다리 개수를 세어 보세요. 곤충은 다리가 6개예요.",
                        "perChoice": { "spider": "거미는 다리가 8개라서 곤충이 아니에요." } },
          "misconceptionId": "mc-spider-is-insect" },
        { "id": "q2", "type": "trueFalse", "prompt": "곤충의 다리는 모두 가슴에 붙어 있다.", "answer": true,
          "feedback": { "correct": "맞아요!", "incorrect": "개미 모형에서 다리가 붙은 곳을 다시 봐요." } },
        { "id": "q3", "type": "ordering", "prompt": "머리부터 꼬리 쪽으로 순서대로 놓아 보세요.",
          "items": [{ "id": "abdomen", "text": "배" }, { "id": "head", "text": "머리" }, { "id": "thorax", "text": "가슴" }],
          "answer": ["head", "thorax", "abdomen"],
          "feedback": { "correct": "잘했어요! 머리, 가슴, 배 순서예요.", "incorrect": "모형에서 더듬이가 있는 쪽부터 살펴봐요." } }
      ] },
    { "id": "wrap", "kind": "wrapUp", "title": "정리", "durationMin": 5,
      "takeaways": ["곤충의 몸은 머리, 가슴, 배로 나뉘어요.", "곤충은 다리가 6개예요.", "거미는 다리가 8개라서 곤충이 아니에요."],
      "homeConnection": "집 근처에서 본 작은 동물이 곤충인지 다리를 세어 확인해 봐요." }
  ]
}
```

Plant and Animal labs fit the same way (e.g. `experiment` with independent variable “빛 있음/없음” and dependent variable “싹 길이 (cm)” over days; `observe` with a leaf model and hotspots). A future “growth over days” need would be a new optional field on `ExperimentStep` (e.g. `timeline`) — additive, no engine rewrite.

---

## 11. Authoring guide

### 11.1 File layout

```
content/
  concepts.json                          # concept IDs (Science Designer)
  glossary/
    ko.json                              # kid-facing vocabulary by band (Science Designer)
  catalogs/
    making-parts.json                    # part IDs, ports, models (3D Engineer)
    making-parts.ko.json                 # kid-facing part names by band (Science Designer) — see report D3
  labs/
    making/
      lab.json                           # Lab (id "making")
      stable-tower-01.json               # Lesson "making/stable-tower-01"
      gear-car-01.json
      ...
    insect/
      lab.json
      insect-body-01.json
public/
  assets/
    content/
      making/
        gear-car-01/                     # lesson media (webp/mp4/mp3)
          bike-gears.webp
          third-party/                   # licensed media; `credit` required
    models/                              # part models (3D Engineer)
```

- One lesson per file. File name = slug part of the lesson ID.
- Media: `webp` for images (≤ 300 KB, ≥ 1600 px wide for projector), `mp4/h.264` for video (≤ 30 s, no audio required), `mp3` for read-aloud audio.
- No media is embedded in JSON (no base64).

### 11.2 Korean style — 존댓말 policy

| Audience | Register | Example |
|---|---|---|
| Students (all bands) | **해요체** (friendly polite) everywhere. Never 반말, never 합쇼체. | “톱니바퀴를 끼워요.” “어떻게 되었나요?” “한번 돌려 볼까요?” |
| Instructions | Imperative-polite: `~해요` / `~해 보세요`. Same pattern throughout a lesson. | “핀 1개를 꾹 꽂아요.” |
| Questions | `~할까요?` / `~나요?` | “어느 쪽이 더 튼튼할까요?” |
| Feedback (correct) | Specific praise + reason. | “맞아요! 대각선이 세모를 만들어서 튼튼해졌어요.” |
| Feedback (incorrect) | No “틀렸어요”. Redirect to evidence. | “다시 생각해 봐요. 네모 틀을 밀었을 때 어떻게 되었나요?” |
| Teacher notes | Concise 개조식 or `~합니다`. | “40톱니가 바닥에 닿을 수 있음 → 받침대 위에서 실험.” |

### 11.3 Sentence length and vocabulary by band

| | g1-2 | g3-4 | g5-6 |
|---|---|---|---|
| Max sentence length (음절, excl. spaces) | ~25 | ~35 | ~45 |
| Sentences per instruction | 1–2 | ≤ 2 | ≤ 3 |
| Actions per build step | 1 | 1–2 | 1–2 |
| Vocabulary | Everyday 고유어; avoid 한자어 terms (“고정하다” → “꽉 끼우다”, “회전” → “빙글 돌다”) | Introduce science terms with a gloss on first use: “받침점(막대를 받쳐 주는 곳)” | Science terms freely: 톱니 수, 비율, 마찰, 탄성, 에너지, 속력 |
| Numbers | Digits, small (≤ 20); counting words OK | Digits, cm | Digits, fractions, ÷, averages |
| Part names (glossary) | 막대, 판, 핀, 막대 축, 바퀴, 톱니바퀴, 손잡이 | 빔(막대), 판, 핀, 축, 바퀴, 톱니바퀴, 크랭크(손잡이), 도르래 | same as g3-4 + 멈춤 고리(부싱) |
| Avoid | 외래어 when a Korean word exists (기어 → 톱니바퀴, 풀리 → 도르래) | same | same; “토크”, “일” are teacher-note words only |

Other rules:
- One idea per sentence. Subject first, verb last. Avoid double negatives and passive voice.
- Name part + count + place in every build step: “짧은 막대(구멍 7개) 1개를 긴 막대 왼쪽 끝 구멍에 겹쳐요.”
- Numbers and units without space is allowed and preferred for readability: `5cm`, `3바퀴` (한글 맞춤법 제43항 단서).
- Follow 표준어 and 국립국어원 띄어쓰기 for everything else.
- At most one “!” per screen. No emoji in content text (UI may add icons).
- Avoid gendered or stereotyped examples; vary names (if any) and roles.
- Do not anthropomorphize mechanics in ways that mislead (“톱니바퀴가 힘을 만들어요” ✗).

### 11.4 Science accuracy review checklist

Every lesson must pass before `status: "published"`:

**Concepts**
- [ ] Each statement in `explain`, `quiz.feedback` and `takeaways` is scientifically correct at the stated simplification level, and the simplification does not have to be “unlearned” later (simplify, don't distort).
- [ ] No “free lunch” wording: force savings are always paired with longer distance / more turns.
- [ ] Gear statements use **number of turns** (회전 수), not vague “faster”; direction claims checked (meshed = opposite).
- [ ] Energy vs. force used correctly (stored **energy** in rubber bands/springs; g1-2 avoids both words).
- [ ] Friction presented as both useful and limiting.
- [ ] Every misconception listed in `misconceptions` is actually addressed in an explain step or quiz feedback.

**Experiment**
- [ ] Exactly one independent variable for g1-2 and g3-4; controlled conditions listed.
- [ ] Expected values were **measured with the real kit** (record who/when in `review`), not only computed.
- [ ] Expected values are physically possible with the kit's real parts (gear spacing, beam hole geometry, wheel clearance).
- [ ] `realVsSimNote` explains likely differences (friction, wobble, slip).
- [ ] Measurement method suits the band (non-standard units g1-2, cm g3-4, repeats + average g5-6).

**Build**
- [ ] All build steps were performed with the physical kit in the stated order by someone other than the author.
- [ ] Part counts in `kit.parts` match the build.
- [ ] Geometry is realizable (e.g. diagonal braces land on holes; meshing gears sit at the correct axle distance).

**Quiz**
- [ ] Each item has exactly one defensible answer set; distractors are plausible but clearly wrong given the lesson.
- [ ] Answerable from what students did/saw on their desks.
- [ ] Feedback for incorrect answers points back to evidence.

**Safety & media**
- [ ] Safety notes present for elastic energy, moving parts, launches, lifted loads.
- [ ] Images have `alt`; third-party media have `credit` and license.
- [ ] Real-world examples are accurate (e.g. a truss bridge photo actually shows triangles).

**Curriculum**
- [ ] `curriculumLinks` verified against 2022 개정 교육과정 (or marked `enrichment`).

---

## 12. Open items for the Team Leader / 3D Engineer

1. Confirm `GText` fallback rule and the shorthand normalization (loader responsibility).
2. Confirm port naming and the “goal = required connections” semantics (§6.1).
3. Confirm simulation scenario registry location (`src/engine/scenarios`?) and that content-loader may import it (pure TS).
4. Decide catalog name ownership split (report D3).
5. Decide whether `check: "engine"` is in MVP scope (tablet build mode) or post-MVP.
