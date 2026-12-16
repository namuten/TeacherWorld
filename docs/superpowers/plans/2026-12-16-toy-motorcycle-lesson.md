# Toy Motorcycle Draft Lesson Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `making/toy-motorcycle-01` as a validated draft lesson with three 3D assembly steps, ten self-drawn real-kit diagrams, and a generated lesson design doc.

**Architecture:** SVG diagrams are rendered to webp by a script and served from `public/`. The lesson JSON follows the existing Making lessons; real-kit steps are `observe` steps with `media`, 3D steps are `assemble` steps reusing the demo fixture's instance ids/ports. The design-doc generator learns to print `media` subjects.

**Tech Stack:** JSON content + zod validation, Vitest, Playwright (also used to rasterise SVG), `cwebp`, Python 3 (design.py).

**Spec:** `docs/superpowers/specs/2026-12-16-toy-motorcycle-lesson-design.md`

## Global Constraints
- `status: "draft"`; invisible in production (`publishedOnly`); visible in dev and `dist-e2e` builds.
- Never state battery size/voltage, motor polarity, switch pins or wire-joining method as fact (Q1, Q3, Q20–Q23). Wiring topology only: holder black → switch; switch's other lead → motor; holder red → motor's other terminal; no +/− on motor terminals.
- No student text copied from the source video captions; our own wording; students in 해요체; presentation captions ≤ 24 chars × 3 lines.
- Safety (from `docs/making/toy-motorcycle/safety-guide.md`): teacher inserts batteries last in every band; test run = floor first → teacher check → switch on → hands off; teacher pre-strips wires; no blades for students; wiring steps 5–8: g1-2 teacher demo, g3-4 and g5-6 students with teacher check.
- Nothing from `lesson-sources/` is read into or committed with the lesson.
- Media: webp, width ≥ 1600 px, ≤ 300 KB, `alt` on every media ref, under `public/assets/content/making/toy-motorcycle-01/`.
- No schema, engine or catalog change. Agents do not `git commit` (propose messages). Done = `pnpm verify` green, `pnpm validate:content` 0 errors and 0 warnings.

## Review Focus
1. **A closing connect in step 12/13** (axle into side B after side B is already placed by step 11) misaligns → the cumulative replay test must run all three assemble steps in order for every band. Task 2.
2. **Band filtering leaves a band with < 3 or > 5 quiz items or a step with empty prompts** → test per band. Task 2.
3. **A diagram contradicts the wiring rule** (both holder leads on the switch, +/− shown) → controller views every webp before Task 2 starts. Task 1.
4. **A media ref points to a missing/oversized file** → unit test checks existence, size and width. Task 2.
5. **Draft leaks to production** → existing `publishedOnly` test plus an e2e/unit check that the production index has no `making/toy-motorcycle-01`. Task 3.

---

### Task 1: Diagrams and render script

**Files:**
- Create: `scripts/lesson-media/render-svg.mjs`, `scripts/lesson-media/toy-motorcycle-01/*.svg` (10), `public/assets/content/making/toy-motorcycle-01/*.webp` (10), `scripts/lesson-media/README.md` (how to re-render)

**Interfaces:**
- Produces media files (exact names; ids = file stem):
  `step-02-rear-wheel`, `step-03-front-wheel`, `step-04-wheel-finish`, `step-05-switch-wire`, `step-06-switch-body`, `step-07-holder-switch`, `step-08-motor-wire`, `step-09-motor-wheel`, `step-10-holder-fix`, `step-14-test-drive`.
- `node scripts/lesson-media/render-svg.mjs <svg-dir> <out-dir>`: renders each SVG at 1600 px wide with Playwright chromium to PNG, converts with `cwebp -q 80`, fails if any output > 300 KB.

- [ ] **Step 1:** Draw the 10 SVGs (viewBox 1600×900, flat shapes, 4–6 px outlines, wood `#d8b98a` for MDF, red `#d9453b` / black `#2b2f36` wires, at most 3 short Korean labels each, Pretendard/sans fallback). Content per file: 02–04 stacking two discs + ring onto the hub (rear, front, finish); 05 a wire on the switch; 06 switch pushed into the body slot; 07 holder black lead to switch, red lead left free; 08 switch lead and holder red lead to the two motor terminals (no +/−); 09 orange wheel on the motor shaft and double-sided tape; 10 holder fixed on the body with tape, no batteries in it; 14 four panels: on the floor → teacher checks → switch on → hands away.
- [ ] **Step 2:** Write `render-svg.mjs`; run it; Expected: 10 webp files, each ≤ 300 KB and 1600 px wide (`cwebp` log / `file`).
- [ ] **Step 3:** Controller views each webp (downscaled copy) against Review Focus 3 before Task 2.
- [ ] **Step 4:** Propose commit: `feat(content): add toy motorcycle real-kit diagrams`

### Task 2: Lesson JSON and app wiring

**Files:**
- Create: `content/labs/making/toy-motorcycle-01.json`, `src/content-loader/toy-motorcycle-lesson.test.ts`
- Modify: `content/labs/making/lab.json` (`lessonOrder` += `making/toy-motorcycle-01` at the end), `src/features/shared/help-links.ts` (`DESIGNED_LESSON_SLUGS` += `toy-motorcycle-01`)

**Interfaces:**
- Consumes: Task 1 media ids/paths; `src/engine/demo-assemblies.ts` instance ids (`side-a`, `side-b`, `cross-front`/`cross-rear` or whatever it uses — reuse verbatim), ports and axial offsets.
- Step ids in order (exact): `intro`, `observe-parts`, `build-02-rear-wheel`, `build-03-front-wheel`, `build-04-wheel-finish`, `build-05-switch-wire`, `build-06-switch-body`, `build-07-holder-switch`, `build-08-motor-wire`, `build-09-motor-wheel`, `build-10-holder-fix`, `build-11-body-plates`, `build-12-rear-wheel-body`, `build-13-front-axle`, `build-14-test-drive`, `explain`, `quiz`, `experiment-wheel-position`, `wrap`.
- Meta values exactly as the spec's "Lesson meta" section (title, keyQuestion, bands, 80 min, 60-min sessionPlan skipping `observe-parts` and `experiment-wheel-position`, concepts `wheel-axle` + `energy-transfer`, curriculum links, kit). Minutes per step from `docs/making/toy-motorcycle/content-spec.md` §3.

- [ ] **Step 1: Failing tests** in `toy-motorcycle-lesson.test.ts` (load via `loadBundledContent()` with drafts, pattern: `src/content-loader/golden-replay.test.ts`):
  - lesson exists, `status === 'draft'`, step ids equal the list above.
  - load issues for this lesson: 0 errors, 0 warnings.
  - for each band in `gradeBands`: `compileLessonAssembly(lesson, band, catalog)` succeeds; after the last assemble step the assembly has 2 `mdf-side`, 2 `mdf-cross`, 2 `mdf-wheel`, 2 `axle-4`, 4 `bushing` and no connect error.
  - for each band: quiz item count in 3–5; every observe step has ≥ 1 prompt for that band.
  - every `media.src` in the lesson resolves to a file under `public/`, ≤ 300 KB, width ≥ 1600 (parse the webp header), and has `alt.ko`.
  - no student-facing string contains `V`/`볼트`/`AA`/`+극`/`-극` (Global Constraint).
- [ ] **Step 2:** `pnpm vitest run src/content-loader/toy-motorcycle-lesson.test.ts` → FAIL (lesson missing).
- [ ] **Step 3:** Write the lesson JSON (Korean wording from `teacher-guide.md`, `assembly-guide.md`, `science-principles.md`, `safety-guide.md`, in our own words); experiment step per the spec's builder rule; update `lab.json` and `help-links.ts`.
- [ ] **Step 4:** Re-run → PASS; `pnpm validate:content` → 0 errors, 0 warnings; `pnpm vitest run src/features src/content-loader` → PASS (help-links test will still fail until Task 3 adds the design doc: note it, do not fake it).
- [ ] **Step 5:** Propose commit: `feat(content): add toy motorcycle draft lesson`

### Task 3: Design doc generation, e2e, verify

**Files:**
- Modify: `scripts/lesson-designs/design.py` (`k_observe` prints `media` subjects: each media id, caption, alt; lesson list += `('toy-motorcycle-01', 'making/toy-motorcycle-01')`), `scripts/lesson-designs/tips.py` (entry with aliases for every assemble instance id, `pending`, `remaining`, tips), `docs/lesson-designs/README.md` (초안 table row)
- Create: `docs/lesson-designs/toy-motorcycle-01.md` (generated), `tests/e2e/toy-motorcycle-lesson.spec.ts`

- [ ] **Step 1:** Extend `design.py` for `media` subjects; regenerate all docs (`python3 scripts/lesson-designs/design.py`); Expected: only `toy-motorcycle-01.md` and README differ from HEAD among `docs/lesson-designs/` (existing lessons have no media observe steps — if any other doc changes, inspect and explain).
- [ ] **Step 2:** e2e spec (draft build, 1366×768): for each band open the lesson's first step and press next through all 19 steps; no page errors; on each assemble step the solution can be shown (same mechanism other e2e lesson specs use) and the step reports done; the production-index check: `publishedOnly` result has no `making/toy-motorcycle-01` (unit or e2e).
- [ ] **Step 3:** `pnpm verify` → green; restore `docs/qa/` rewrites (`git checkout -- docs/qa/`).
- [ ] **Step 4:** Propose commit: `docs(lesson-designs): generate toy motorcycle design doc`
