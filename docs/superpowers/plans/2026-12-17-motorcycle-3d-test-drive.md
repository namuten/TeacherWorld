# Toy Motorcycle 3D Test Drive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Step `build-14-test-drive` shows the assembled 3D motorcycle with 「스위치 켜기」/「스위치 끄기」/「처음 자리로」 controls that drive it with the existing `vehicle` simulation.

**Architecture:** CR-12 adds an `assembly` variant to `ObserveSubject` (view the build so far, optional simulation). The content loader validates it and compiles an `'observe'` entry whose start is the build so far. The player hosts the 3D `Workspace` for that subject. A small observe-simulation provider reuses the experiment simulation lifecycle and renders `RunControls`. The engine is unchanged.

**Tech Stack:** React 19, TypeScript 6 strict, Zod, Zustand, R3F, Vitest, Playwright, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-17-motorcycle-3d-test-drive-design.md`

## Global Constraints

- Shared types change only via CR. This is **CR-12**, logged in `docs/change-requests.md`. The main session is the Leader and accepts it on owner approval.
- Engine stays UI-independent. No engine change. The simulation is the existing `vehicle` scenario.
- Content is data. The scenario, params and button labels live in the lesson JSON.
- Cross-layer imports only through each layer's `index.ts` (`@/contracts`, `@/engine`, `@/content-loader`, `@/scene`, `@/ui`).
- Code, identifiers and docs are in English. Student-facing text is Korean and lives in `content/`. UI strings live in `src/ui/strings/ko.ts`.
- No circuit judgement (D2). No physics: switching off stops at once. No speed slider, record table, trials or sound.
- Sim controls are disabled in student mode (`useSessionStore` `locked`), as on experiment steps.
- The real kit's driving direction is not judged (Q24). The 3D drives toward the front wheel (+X).
- Done only after `pnpm verify` passes. Afterwards restore the unrelated `docs/qa/*.png` the E2E run rewrote.
- Agents do not `git commit`/`git push`. Commit steps below mean "stage and propose the message". The owner commits, or asks Claude to.

## Review Focus

1. **Teacher leaves step 14 while the motorcycle drives** (Next/Prev/keys). The next 3D step must load its own assembly, with no `simulation-running` rejection and no "load-failed" toast. Pinned by the E2E in Task 5 (drive, then go back to step 13: 12 parts, tray, 조립 시연 works).
2. **Pressing 「스위치 켜기」 after the auto-stop.** A plain `start()` would pause again at once, because the angle is at the limit, and the button would look dead. It must restart from the start. Pinned by the `nextRunAction` unit test (Task 4) and the E2E (Task 5).
3. **A typo in `params.driver`** silently gives a simulation that never moves. The loader must report an instance that is not in the build at that step. Pinned in Task 2.
4. **Student mode on step 14.** The controls are disabled, and the 3D is not editable. Pinned by a RunControls render test (Task 4).
5. **Lesson in every band.** The scenario builds `ok` and drives +X on the compiled start for g1-2, g3-4 and g5-6, with no `groundContact` warning. Pinned in Task 5.

---

## File Structure

| File | Responsibility | Task |
|---|---|---|
| `src/contracts/content/steps.ts` | `ObserveSubject` gains `assembly`; export `ObserveAssemblySubject`, `SimConfig` | 1 |
| `src/contracts/contracts.test.ts` | schema tests | 1 |
| `docs/content-schema.md`, `docs/change-requests.md`, `docs/simulation-contract.md` | CR-12 docs | 1 |
| `src/content-loader/load.ts` | validation of the new subject | 2 |
| `src/content-loader/compile-lesson.ts` | compiled `'observe'` entry | 2 |
| `src/content-loader/content-loader.test.ts` | loader + compile tests | 2 |
| `src/features/shared/kind.ts` (+ new `kind.test.ts`) | `observeAssembly(step)`, `showsWorkspace(step)` | 3 |
| `src/features/lesson-player/assembly-plan.ts` | plan kind `'observe'` | 3 |
| `src/features/lesson-player/workspace-view.ts` (+ test) | `toStepView` for the observe step | 3 |
| `src/features/lesson-player/sim-factory.ts`, `use-step-simulation.ts` | config-based factory, shared lifecycle hook | 3 |
| `src/features/lesson-player/observe-sim.tsx` (new) + `observe-sim.test.tsx` | provider, context, `nextRunAction`, `RunControls` | 4 |
| `src/features/lesson-player/WorkspaceHost.tsx`, `PlayerPage.tsx`, `use-player-controls.ts`, `steps/ObserveStepView.tsx` | wiring | 4 |
| `src/ui/strings/ko.ts` | `sim.backToStart` | 4 |
| `content/labs/making/toy-motorcycle-01.json` | step 14 subject, notes, 0.1.9 | 5 |
| `public/assets/content/making/toy-motorcycle-01/step-14-test-drive.webp`, `scripts/lesson-media/toy-motorcycle-01/step-14-test-drive.svg` | deleted | 5 |
| `src/content-loader/toy-motorcycle-lesson.test.ts`, `tests/e2e/toy-motorcycle-lesson.spec.ts` | lesson + E2E tests | 5 |
| `scripts/lesson-designs/design.py`, `scripts/lesson-designs/tips.py`, `docs/lesson-designs/toy-motorcycle-01.md` | design doc | 5 |
| `docs/making/toy-motorcycle/content-spec.md`, `teacher-guide.md` | lesson docs | 5 |

---

### Task 1: Contract CR-12 — `assembly` observe subject

**Files:**
- Modify: `src/contracts/content/steps.ts:33-37` (ObserveSubject), `:131-135` (experiment `simulation` reuses `SimConfig` fields)
- Test: `src/contracts/contracts.test.ts`
- Docs: `docs/content-schema.md` (§observe `ObserveSubject`, §capabilities rule 3 at line ~511), `docs/change-requests.md` (append CR-12 line in the CR-11 format), `docs/simulation-contract.md` §11 (one line: simulations are hosted by experiment steps and by observe `assembly` subjects)

**Interfaces:**
- Produces:
  - `ObserveSubject` variant `{ type: 'assembly'; camera?: CameraPresetId; simulation?: SimConfig }`;
  - `export const SimConfig = z.object({ scenarioId: KebabId, params: SimParams, runLabel: GTextInput.optional(), stopLabel: GTextInput.optional() })`;
  - `export type ObserveAssemblySubject = Extract<ObserveSubject, { type: 'assembly' }>`.

- [ ] **Step 1: Write the failing tests** in a new `describe('observe assembly subject (CR-12)')`:

```ts
it('accepts an assembly subject with and without a simulation', () => {
  expect(ObserveSubject.safeParse({ type: 'assembly' }).success).toBe(true);
  const r = ObserveSubject.safeParse({ type: 'assembly', camera: 'side-left',
    simulation: { scenarioId: 'vehicle', params: { driver: 'wheel-rear', inputRpm: -30 }, runLabel: '스위치 켜기', stopLabel: '스위치 끄기' } });
  expect(r.success).toBe(true);
  expect(r.data).toMatchObject({ simulation: { runLabel: { all: { ko: '스위치 켜기' } } } });
});
it('rejects a bad camera or scenario id on an assembly subject', () => {
  expect(ObserveSubject.safeParse({ type: 'assembly', camera: 'below' }).success).toBe(false);
  expect(ObserveSubject.safeParse({ type: 'assembly', simulation: { scenarioId: 'Vehicle', params: {} } }).success).toBe(false);
});
```

- [ ] **Step 2: Run** `pnpm exec vitest run src/contracts/contracts.test.ts`. Expected: the 2 new tests FAIL (the assembly type is not in the union).
- [ ] **Step 3: Implement** the variant and `SimConfig` in `steps.ts`. Import `CameraPresetId` from `../assembly/geometry`. Move `SimParams` above `ObserveSubject`. Keep the experiment `simulation` shape unchanged.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `pnpm typecheck`. Expected: errors only where code switches over every subject or plan kind. Those are fixed in Tasks 2–4. If typecheck shows none, continue.
- [ ] **Step 5: Docs + stage.** Update the three docs. Stage the files. Proposed message: `feat(contracts): add the observe assembly subject (CR-12)`.

---

### Task 2: Content loader — validate and compile the subject

**Files:**
- Modify: `src/content-loader/load.ts` (step loop ~line 129–151; extract the scenario check from `validateExperiment` ~line 216–222)
- Modify: `src/content-loader/compile-lesson.ts:30` (kind union), `:133-157` (loop)
- Test: `src/content-loader/content-loader.test.ts`

**Interfaces:**
- Consumes: `ObserveAssemblySubject` (Task 1).
- Produces: `CompiledStepAssembly.kind: 'assemble' | 'experiment' | 'observe'`. An observe entry has `solution: []`, `goals: []`, `stepGoalCount: 0`, `start = end =` the build after all earlier band-visible assemble steps, and `trials: []`.

- [ ] **Step 1: Write the failing tests.** Add a helper `withObserve(at: number, subject: object)`. It clones the valid fixture `pin-beam-01.json` and inserts `{ id: 'look', kind: 'observe', title: '봐요', durationMin: 2, prompts: ['무엇이 보이나요?'], subject }` at index `at` (index 2 = after `build-01`, index 1 = before it). Then it runs `buildContentIndex({ files }, { knownScenarioIds: ['vehicle'] })`.

```ts
it('accepts an assembly subject after an assemble step', () => {
  const { issues } = withObserve(2, { type: 'assembly', simulation: { scenarioId: 'vehicle', params: { driver: 'beam-a' } } });
  expect(issues.filter((i) => i.level === 'error')).toEqual([]);
});
it('rejects an assembly subject before any assemble step', () => {
  const { issues } = withObserve(1, { type: 'assembly' });
  expect(issues.some((i) => i.level === 'error' && i.message === 'observe assembly subject needs an earlier assemble step' && i.path === 'steps.1.subject')).toBe(true);
});
it('rejects an unknown scenario and a driver that is not in the build', () => {
  const a = withObserve(2, { type: 'assembly', simulation: { scenarioId: 'rocket', params: {} } });
  expect(a.issues.some((i) => i.level === 'error' && i.message === 'unknown simulation scenario rocket')).toBe(true);
  const b = withObserve(2, { type: 'assembly', simulation: { scenarioId: 'vehicle', params: { driver: 'wheel-x' } } });
  expect(b.issues.some((i) => i.level === 'error' && i.message === 'simulation driver wheel-x is not in the assembly')).toBe(true);
});
it('compiles an observe entry whose start is the build so far', () => {
  const { index } = withObserve(2, { type: 'assembly' });
  const lesson = index.lessons.get('making/pin-beam-01')!;
  const compiled = compileLessonAssembly(lesson, lesson.gradeBands[0]!, getCatalogForLab(index, 'making')!);
  const build = compiled.steps.find((s) => s.stepId === 'build-01')!;
  const look = compiled.steps.find((s) => s.stepId === 'look')!;
  expect(look).toMatchObject({ kind: 'observe', solution: [], goals: [], stepGoalCount: 0, trials: [] });
  expect(look.start).toEqual(build.end);
  expect(look.end).toEqual(look.start);
});
```

Also add the capability case: the same fixture with lab `capabilities: []` gives the error `observe assembly subject requires the lab "assembly" capability`. A `simulation` without the `simulation` capability gives `observe assembly simulation requires the lab "simulation" capability`.

- [ ] **Step 2: Run** `pnpm exec vitest run src/content-loader/content-loader.test.ts`. Expected: the new tests FAIL. The Zod parse already passes after Task 1, so the failures are missing validation messages and a missing compiled entry.
- [ ] **Step 3: Implement in `load.ts`.**
  - Inside `steps.forEach`, for `step.kind === 'observe' && step.subject.type === 'assembly'`:
    - capability errors as above, at path `${sp}.subject`;
    - `needs an earlier assemble step` when `!steps.slice(0, i).some((s) => s.kind === 'assemble')`;
    - if `simulation`, call the extracted `checkScenario(id, path)`;
    - if `simulation.params.driver` is a string and is not in `live`, push the error `simulation driver <id> is not in the assembly`.
  - `live` holds the build at this point of the loop, because assemble steps before it already ran `applyBuild`.
- [ ] **Step 4: Implement in `compile-lesson.ts`.** Add `'observe'` to the kind union. In the loop:

  `else if (step.kind === 'observe' && step.subject.type === 'assembly') { const start = engine.serialize(); steps.push({ stepId: step.id, kind: 'observe', solution: [], goals: [], stepGoalCount: 0, start, end: start, trials: [] }); }`

- [ ] **Step 5: Run** the loader tests, then `pnpm exec vitest run src/content-loader`. Expected: all PASS. The golden replay is unchanged: no lesson has the subject yet.
- [ ] **Step 6: Stage.** Proposed message: `feat(content-loader): validate and compile observe assembly subjects`.

---

### Task 3: Player plumbing — helpers, plan, step view, simulation hook

**Files:**
- Modify: `src/features/shared/kind.ts`; Create: `src/features/shared/kind.test.ts`
- Modify: `src/features/lesson-player/assembly-plan.ts:15` (kind union)
- Modify: `src/features/lesson-player/workspace-view.ts`; Test: `workspace-view.test.ts`
- Modify: `src/features/lesson-player/sim-factory.ts`, `src/features/lesson-player/use-step-simulation.ts`

**Interfaces:**
- Consumes: `ObserveAssemblySubject`, `SimConfig` (Task 1); compiled `'observe'` entries (Task 2).
- Produces:
  - `observeAssembly(step: LessonStep): ObserveAssemblySubject | null` (`kind.ts`).
  - `showsWorkspace(step: LessonStep): boolean`, which is `hostsWorkspace(step.kind) || observeAssembly(step) !== null`. `hostsWorkspace(kind)` stays as it is: it still decides the 「안내」 tab and the teacher reset.
  - `StepAssemblyPlan.kind: 'assemble' | 'experiment' | 'observe'`.
  - `toStepView(step: AssembleStep | ExperimentStep | ObserveStep, plan?, trialId?)`. For an observe step: `cameraPreset = observeAssembly(step)?.camera ?? 'overview'`, `tray: []`, `highlights: []`, and with a plan `start = end = plan.start`, `solution: []`.
  - `createConfiguredSimulation(cfg: Pick<SimConfig, 'scenarioId' | 'params'> | undefined, engine: AssemblyEngine): Simulation | null` (`sim-factory.ts`). `createStepSimulation` calls it with the merged trial params.
  - `useSimulationState(sim: Simulation | null): StepSimulationState` holds the current lifecycle effects and actions, unchanged. `useStepSimulation(step, trialId)` becomes `useMemo(create) + useSimulationState`. Experiment behaviour must not change.

- [ ] **Step 1: Write the failing tests.**
  - `kind.test.ts`: `showsWorkspace` is true for an assemble step, an experiment step and an observe step with `{ type: 'assembly' }`. It is false for an observe step with a `media` subject and for intro. `observeAssembly` returns the subject object, or null.
  - `workspace-view.test.ts`: `toStepView(observeStep with { type: 'assembly', camera: 'side-left' }, plan)` gives `{ cameraPreset: 'side-left', tray: [], highlights: [], start: plan.start, end: plan.start, solution: [] }`. Without `camera` it gives `'overview'`.
- [ ] **Step 2: Run** `pnpm exec vitest run src/features/shared/kind.test.ts src/features/lesson-player/workspace-view.test.ts`. Expected: FAIL (`showsWorkspace` is not exported; `toStepView` rejects an observe step).
- [ ] **Step 3: Implement** the helpers, the plan kind, `toStepView`, the factory split and the hook split.
- [ ] **Step 4: Run** the two tests, then `pnpm exec vitest run src/features` and `pnpm typecheck`. Expected: PASS and 0 errors. If typecheck fails on `PlayerPage`/`WorkspaceHost`, only the type unions are widened here; the rendering comes in Task 4.
- [ ] **Step 5: Stage.** Proposed message: `refactor(player): prepare 3d hosting for observe assembly steps`.

---

### Task 4: Observe simulation, RunControls and player wiring

**Files:**
- Create: `src/features/lesson-player/observe-sim.tsx`, `src/features/lesson-player/observe-sim.test.tsx`
- Modify: `src/features/lesson-player/WorkspaceHost.tsx`
  - prop type;
  - `simulation={exp?.sim.sim ?? obs?.sim.sim ?? undefined}`;
  - `RunControls` overlay placed exactly like the `SimControls` block.
- Modify: `src/features/lesson-player/PlayerPage.tsx`
  - `useStepAssembly` and `PlayerView` use `showsWorkspace(step)`;
  - the normal layout takes the specimen branch (`h-[55%]` 3D on top, `StepContent` below) for `specimen || observeAssembly(step)`;
  - `PresentationLayout` shows `PromptCaption` when `workspace && (controls.hasHotspots || observeAssembly(step))`;
  - the `body` is wrapped in `<ObserveSimProvider key={step.id} step={step}>` when `observeAssembly(step)?.simulation`.
- Modify: `src/features/lesson-player/use-player-controls.ts:142-144`: `canReset` stays `hostsWorkspace(step.kind)`. Observe steps reset through 「처음 자리로」 because the engine is sim-locked while it drives. `canCamera = showsWorkspace(step) || !!stepSpecimen(step)`.
- Modify: `src/features/lesson-player/steps/ObserveStepView.tsx`: render nothing for the `assembly` subject (the prompts only).
- Modify: `src/ui/strings/ko.ts`: `'sim.backToStart': '처음 자리로'` after `'sim.reset'`.

**Interfaces:**
- Consumes: `useSimulationState`, `createConfiguredSimulation`, `observeAssembly` (Task 3).
- Produces (`observe-sim.tsx`):
  - `export type RunAction = 'run' | 'pause' | 'restart' | 'none'`.
  - `export function nextRunAction(status: SimStatus, stoppedByUser: boolean): RunAction`:
    - `idle` → `run`; `running` → `pause`;
    - `paused` and stoppedByUser → `run`; `paused` and not stoppedByUser → `restart` (the scenario auto-stopped at its limit);
    - `jammed` → `none`.
  - `export interface ObserveSimValue { sim: StepSimulationState; runLabel: GText | undefined; stopLabel: GText | undefined; toggle(): void; backToStart(): void }`.
  - `export function ObserveSimProvider({ step, children }: { step: ObserveStep; children: ReactNode })`. It builds with `useMemo(() => createConfiguredSimulation(observeAssembly(step)?.simulation, engine))` and `useSimulationState`. `stoppedByUser` lives in a ref:
    - `toggle` applies `nextRunAction`. `pause` sets the ref true. `run` and `restart` set it false. `restart` is `sim.reset()` then `sim.run()`.
    - `backToStart` is `sim.reset()` and sets the ref false.
  - `export function useObserveSim(): ObserveSimValue | null`.
  - `export function RunControls({ large }: { large?: boolean })`:
    - root: `role="group"`, `aria-label={t('sim.label')}`, `data-testid="run-controls"`;
    - a primary `Button`: label `tx(stopLabel) ?? t('sim.pause')` with a `Pause` icon while running, else `tx(runLabel) ?? t('sim.run')` with a `Play` icon;
    - an `IconButton` `t('sim.backToStart')` with a `RotateCcw` icon;
    - a `role="status"` line using `t(\`sim.status.${status}\`)`;
    - everything is disabled when `!sim.sim || locked`;
    - same container classes as `SimControls`, without speed or inputs.

- [ ] **Step 1: Write the failing tests** (`observe-sim.test.tsx`).
  - Table test of `nextRunAction` over all 5 cases above.
  - Render test with `@testing-library/react`. Follow the pattern of the nearest existing component test in `src/features/lesson-player` (e.g. the one rendering `SimControls` or `PlayerPage`, found with `grep -l "render(" src/features/lesson-player/*.test.tsx`).
    - Render `RunControls` inside an `ObserveSimContext` value with `runLabel: { all: { ko: '스위치 켜기' } }`, status `idle`. Expect the button 「스위치 켜기」 to be enabled.
    - With status `running`, expect 「스위치 끄기」.
    - With `useSessionStore.setState({ locked: true })`, expect both buttons disabled.
- [ ] **Step 2: Run** `pnpm exec vitest run src/features/lesson-player/observe-sim.test.tsx`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `observe-sim.tsx` (export the context too, for the test), then the wiring in the files above.
- [ ] **Step 4: Run** `pnpm exec vitest run src/features` and `pnpm typecheck && pnpm lint`. Expected: all PASS and 0 errors.
- [ ] **Step 5: Stage.** Proposed message: `feat(player): drive observe assembly steps with run controls`.

---

### Task 5: Lesson step 14, tests, docs and visual tuning

**Files:**
- Modify: `content/labs/making/toy-motorcycle-01.json` (version `0.1.9`, step `build-14-test-drive`, lesson-level materials note)
- Delete: `public/assets/content/making/toy-motorcycle-01/step-14-test-drive.webp`, `scripts/lesson-media/toy-motorcycle-01/step-14-test-drive.svg` (`git rm`)
- Test: `src/content-loader/toy-motorcycle-lesson.test.ts`, `tests/e2e/toy-motorcycle-lesson.spec.ts`
- Modify: `scripts/lesson-designs/design.py` (`k_observe` `assembly` branch), `scripts/lesson-designs/tips.py:503,507` (`2–10, 14단계` → `2–10단계`); regenerate `docs/lesson-designs/toy-motorcycle-01.md`
- Modify: `docs/making/toy-motorcycle/content-spec.md`
  - row `build-14-test-drive` (line 52): `observe (3D 조립 + 주행 시뮬레이션)` · `3D 주행 근사 사용 (2026-12-17 소유자). 방향은 판정 안 함 (Q24)`;
  - G7 (line 89) and D5 (line 143): reversed by the owner on 2026-12-17, with a pointer to the spec;
  - M14 (line 121): no longer needed (3D).
- Modify: `docs/making/toy-motorcycle/teacher-guide.md`: one line under `### 단계 14` (line 189): `- 앱 수업 반영 (2026-12-17): 그림 대신 3D 오토바이를 「스위치 켜기」로 달리게 보여 준다. 화면 방향은 실물 판정 기준이 아니다 (Q24).`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Write the failing lesson test** (`toy-motorcycle-lesson.test.ts`):

```ts
describe.each(['g1-2', 'g3-4', 'g5-6'] as const)('step 14 3D test drive @ %s', (band) => {
  it('drives toward the front wheel and auto-stops', () => {
    const step = lesson!.steps.find((s) => s.id === 'build-14-test-drive')!;
    expect(step.kind === 'observe' && step.subject.type).toBe('assembly');
    const subject = (step as ObserveStep).subject as ObserveAssemblySubject;
    expect(subject.simulation).toMatchObject({ scenarioId: 'vehicle', params: { driver: 'wheel-rear' } });
    const entry = compileLessonAssembly(lesson!, band, catalog).steps.find((s) => s.stepId === step.id)!;
    expect(Object.keys(entry.start.instances)).toHaveLength(12);
    const engine = createAssemblyEngine({ catalog, initial: entry.start });
    const sim = createScenarioSimulation('vehicle', { engine, params: subject.simulation!.params });
    expect(sim.build(engine.store.getState().assembly, catalog, [])).toEqual({ ok: true });
    sim.start();
    for (let t = 0; t < 1; t += 1 / 50) sim.step(1 / 50);
    expect(sim.frame().rootOffset[0]).toBeGreaterThan(0);
    expect(Math.abs(sim.outputs().perInstance['wheel-front']!.rpm)).toBeGreaterThan(0);
    for (let t = 0; t < 30; t += 1 / 50) sim.step(1 / 50);
    expect(sim.status).toBe('paused');
    const turns = Number(subject.simulation!.params['crankTurns']);
    expect(sim.outputs().vehicle!.distance).toBeCloseTo(turns * 2 * Math.PI * 2, 3);
  });
});
```

  Also update the media test: step 14 no longer has media. In the NOT_TEXT/forbidden-text test, add `scenarioId`, `driver`, `camera` and `type` to `NOT_TEXT` if the test walks those values as text.

- [ ] **Step 2: Run** `pnpm exec vitest run src/content-loader/toy-motorcycle-lesson.test.ts`. Expected: FAIL (step 14 is still a `media` subject).
- [ ] **Step 3: Edit the lesson JSON.**
  - Step 14 `subject`:

    ```json
    { "type": "assembly", "camera": "side-left",
      "simulation": { "scenarioId": "vehicle",
        "params": { "driver": "wheel-rear", "inputRpm": -30, "crankTurns": 1.5 },
        "runLabel": "스위치 켜기", "stopLabel": "스위치 끄기" } }
    ```

  - Add the teacher note `{ "kind": "tip", "text": { "ko": "3D 화면에서는 스위치를 켜면 앞바퀴 쪽으로 달리고, 끄면 바로 멈춥니다. 실물이 가는 방향(Q24)과 끈 뒤에 더 굴러가는 거리는 실물로 확인합니다." } }`.
  - Lesson-level materials note: `2–10, 14단계의 그림은` → `2–10단계의 그림은`. Append the sentence `14단계에서는 3D 오토바이를 스위치로 켜서 달리는 모습을 보여 줍니다.`
  - Version `0.1.9`.
  - `git rm` the two step-14 media files.
- [ ] **Step 4: Run** the lesson test, then `pnpm exec vitest run src/content-loader`. Expected: PASS, including the golden replay. If `rootOffset[0] <= 0`, flip the sign of `inputRpm`. That is a ruling: ledger it.
- [ ] **Step 5: Write the E2E** (`tests/e2e/toy-motorcycle-lesson.spec.ts`).
  - In the every-step loop: observe `build-` steps whose `subject.type === 'assembly'` check `getByTestId('workspace').locator('canvas')` visible and the button 「스위치 켜기」 enabled. The others keep the image check. Add `subject?: { type: string }` to `StepDef`.
  - New chromium-only test `build-14 test drive: switch on, off, back to start; leaving while driving` @ g1-2, at viewport 1366×768. The first two clicks are inside `run-controls`.
    1. Go to `build-14-test-drive`.
    2. Wait for the canvas.
    3. Screenshot `docs/qa/toy-motorcycle-test-drive-start.png`.
    4. Click 「스위치 켜기」. Expect the button 「스위치 끄기」 and the status 「움직이는 중」.
    5. Click 「스위치 끄기」. Expect 「스위치 켜기」 and the status 「멈춤」.
    6. Click 「스위치 켜기」, then wait until the status is 「멈춤」 (auto-stop, timeout 10 s).
    7. Screenshot `docs/qa/toy-motorcycle-test-drive-end.png`.
    8. Click 「스위치 켜기」 again. Expect 「움직이는 중」: the restart after the auto-stop.
    9. While it drives, click teacher-controls 「이전」. Expect the URL `build-13-front-axle`, an enabled tray, and that 「조립 시연」 completes. Expect no "불러오지 못했어요" toast and 0 page errors.
- [ ] **Step 6: Run** `pnpm build && pnpm exec playwright test tests/e2e/toy-motorcycle-lesson.spec.ts --project=chromium`. Expected: PASS.
- [ ] **Step 7: Visual tuning.**
  - Shrink both screenshots with `sips -s formatOptions 60 -Z 900` and look at them.
  - Accept only if the whole motorcycle is inside the 3D view at the start and at the auto-stop, at 1366×768 normal layout.
  - Otherwise adjust `crankTurns`, keeping it ≥ 1, and/or `camera` (`side-left`, `side-right`, `overview`, `iso`), then re-run Steps 4 and 6. Ledger the final values as a ruling.
- [ ] **Step 8: Docs.**
  - `design.py` `k_observe`: for `assembly`, write `- 무엇을 보나요: 3D 조립 모형 (앞 단계까지 만든 것)`. With `simulation`, add `- 화면 조작: 「{runLabel}」 / 「{stopLabel}」 / 「처음 자리로」 — 주행 시뮬레이션({scenarioId})`.
  - Update `tips.py`, `content-spec.md` and `teacher-guide.md` as listed under Files.
  - Run `python3 scripts/lesson-designs/design.py`. Expected: `caption overflows: []`, and only `docs/lesson-designs/toy-motorcycle-01.md` changes among the lesson designs.
- [ ] **Step 9: Stage.** Proposed message: `feat(making): drive the 3d motorcycle in the test drive step`.

---

### Task 6: Full verification

- [ ] **Step 1: Run** `pnpm verify > <workspace>/verify.log 2>&1; echo $?` and read the tail. Expected: exit 0. Typecheck, lint, all Vitest files, `validate:content` with 0 errors, build, check:size and chromium E2E all pass.
- [ ] **Step 2: Restore the unrelated screenshots:** `git diff --name-only -- docs/qa | grep -v 'toy-motorcycle-test-drive' | xargs -r git checkout --`. Keep the two new test-drive screenshots only if `docs/qa` holds other lesson screenshots by the same convention; otherwise drop them.
- [ ] **Step 3:** Update the memory note `toy-motorcycle-lesson.md` (step 14 3D test drive, CR-12, lesson 0.1.9). Report to the owner in Korean with the screenshots, and ask about commit and deploy.
