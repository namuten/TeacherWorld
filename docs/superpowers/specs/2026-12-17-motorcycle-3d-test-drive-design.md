# Toy motorcycle 3D test drive — design

Status: draft for owner approval (2026-12-17). Owner chose approach 가 in conversation; CR-12 is accepted by the
Leader (main session) once the owner approves this document.
Lesson: `making/toy-motorcycle-01`, step `build-14-test-drive` (「시운전」)

## Intent

Step 14 is an observe step that shows a four-panel picture of the test-drive order: put it on the floor, teacher
check, switch on, hands off. The owner wants the assembled 3D motorcycle there instead. The teacher presses a
「스위치 켜기」 button and the motorcycle drives: the motor turns the rear wheel and the front wheel rolls along.
Students see the machine they just built come alive before the real test drive. The button is the switch, so the
screen follows the real order: it is already on the floor, someone switches it on, nobody holds it.

## Goals

- Step 14 shows the finished 12-part motorcycle from the earlier build steps, view-only, with orbit/zoom and the
  camera menu as on other 3D steps.
- A floating control bar holds three controls. 「스위치 켜기」 starts the drive. While driving, the same button reads
  「스위치 끄기」 and stops the motorcycle where it is. 「처음 자리로」 puts it back at the start.
- The rear wheel turns, the motorcycle moves toward its front wheel (+X in the model), and the front wheel rolls at
  the matching speed.
- The motorcycle stops by itself before it leaves the camera view.
- Step title 「시운전」, its three prompts and its teacher notes stay. A new teacher note says what the screen does
  not show.

## Non-goals

- No circuit judgement (content-spec D2 still holds). No wires, no batteries in the model, no polarity.
- No physics: no friction, inertia, coasting or tipping. Switching off stops it at once.
- No speed slider, no input range, no record table, no trials.
- No sound.

## Anti-goals (a failure even if it works)

- Showing a hand holding the motorcycle while it is switched on.
- Presenting the screen's direction as the real answer. The real direction is open (Q24) and depends on unconfirmed
  polarity (Q3). The prompt 「어느 쪽으로 가는지 적어요」 stays a real-kit observation.
- Students in student mode (locked) driving it on their own. Sim controls are disabled when locked, as they are on
  experiment steps.

## Constraints

- Shared types change only through a CR to the Leader (the main session acts as Leader): this is **CR-12**.
- The engine stays UI-independent. The simulation is the existing `vehicle` scenario (`src/engine/sim/scenarios.ts`,
  simulation contract §11 item 4). No engine change is expected.
- Content is data. The scenario, its params and the button labels live in the lesson JSON.
- Cross-layer imports go only through each layer's `index.ts`.
- Code and docs are in English. Student-facing text is Korean and lives in `content/`.
- `pnpm verify` must pass before anything is called done.

## Approaches

The owner picked the "what" first: an interactive 3D the teacher switches on, not a recorded clip (approach B,
dropped). Then the owner picked how:

- **가. Keep the observe step, add a 3D assembly subject with a run button (picked).** A new observe subject type
  shows the assembly as built so far, with an optional simulation and its own on/off/back-to-start controls. The
  step stays a 「시운전」 observe step and keeps its prompts. It costs a contract change, loader, player and tests.
  Other vehicle lessons can reuse it.
- **나. Turn step 14 into an experiment step.** No contract change: the existing experiment screen runs the
  `vehicle` scenario. Rejected: the step would show as 「실험」, need at least two forced trials (켜기/끄기), carry a
  record table into grades 1–2, and the button would read 「실행」 rather than switch on.

## Design

### Contract (CR-12, `src/contracts/content/steps.ts`)

Add a fourth `ObserveSubject` variant:

```ts
z.object({
  type: z.literal('assembly'),
  camera: CameraPresetId.optional(),          // default 'overview'
  simulation: z.object({
    scenarioId: KebabId,
    params: SimParams,                        // same record type the experiment step uses
    runLabel: GTextInput.optional(),          // default UI string sim.run
    stopLabel: GTextInput.optional(),         // default UI string sim.pause
  }).optional(),
})
```

Meaning: show the lesson's assembly as it stands at this step, replayed from the earlier assemble steps. It is
view-only and has no goals. With `simulation`, the player builds that scenario on the assembly and shows the run
controls.

Update `docs/content-schema.md`:
- §observe: add the variant.
- §capabilities rule 3: `type: "assembly"` only in labs with `assembly`; `simulation` on it only with `simulation`.

Log CR-12 in `docs/change-requests.md` in the existing one-line format.

### Content loader

- `compileLessonAssembly` gives an observe step with an `assembly` subject a compiled entry of kind `'observe'`.
  Its `start` and `end` are the assembly after all earlier assemble steps for the band. It has no solution, no
  goals and no trials.
- `StepAssemblyPlan.kind` becomes `'assemble' | 'experiment' | 'observe'`. The runtime's `enter` and `reset`
  already load `start` for non-experiment steps, and `leave` keeps snapshots only for assemble steps, so the 3D
  always opens at the finished build.
- Validation errors:
  - an `assembly` subject with no earlier assemble step in the band;
  - an unknown `scenarioId`, checked the same way experiment simulations are;
  - the capability rule above.

### Player (`src/features/lesson-player`)

- `hostsWorkspace` takes the step, not its kind. It is true for assemble steps, experiment steps and observe steps
  with an `assembly` subject. Every caller is updated: PlayerPage, the side-panel tabs and use-player-controls
  (reset/camera).
- Layout: the same as the observe-with-specimen layout. Normal mode puts the 3D on top (55%) with StepContent (the
  prompts) below. Presentation mode puts the workspace where it goes for other 3D steps.
- `WorkspaceHost` accepts that observe step:
  - interaction is `'view-only'`;
  - the camera comes from `subject.camera`;
  - there are no tray, highlights or solution.
- Simulation: generalise the simulation hook and factory to take a simulation config (`scenarioId` + params) rather
  than an `ExperimentStep`. Experiments keep their trial-param merge. A small provider/context exposes the observe
  step's simulation state so `WorkspaceHost` can pass `sim` to `<Workspace simulation>` and render the controls.
- `RunControls`, a new component, floats where `SimControls` does:
  - a primary toggle: `runLabel` with a Play icon while idle or paused, `stopLabel` with a Pause icon while running;
  - an IconButton 「처음 자리로」 with `RotateCcw`, which calls `reset`;
  - a status line using the existing `sim.status.*` strings.

  All of it is disabled in student mode.
- Switch semantics (my call, builder check): after a manual 「스위치 끄기」, 「스위치 켜기」 continues from where the
  motorcycle stopped, like a real switch. After the scenario auto-stops at its limit, the next 「스위치 켜기」 first
  resets to the start and then runs, so it never drives out of view. Both cases leave the simulation `paused`, so the
  player tells them apart in UI state. For example, it records that the user pressed 끄기, or it compares the drive
  distance with the limit. No engine change.
- Leaving the step while it drives (my call, builder check): same as experiment steps. The hook's cleanup stops
  the simulation. Coming back opens the finished build at its start, idle.
- New UI string: `sim.backToStart` = 「처음 자리로」, in the existing string table.

### Lesson content (`content/labs/making/toy-motorcycle-01.json` → 0.1.9)

- Step 14 `subject`:

  ```json
  { "type": "assembly", "camera": "side-left",
    "simulation": { "scenarioId": "vehicle",
      "params": { "driver": "wheel-rear", "inputRpm": -30, "crankTurns": 1.5 },
      "runLabel": "스위치 켜기", "stopLabel": "스위치 끄기" } }
  ```

  - A spike on the demo model showed `driver: "wheel-rear"` builds `ok`, with no ground-contact warning.
    `inputRpm: 30` moves it toward −X (backwards, away from the front wheel), so the sign is −30. A test pins
    "moves toward +X".
  - The `crankTurns` value and the camera preset are starting points. The builder tunes them so the motorcycle is
    still in view when it auto-stops. See "Left to the builder".
- The step-14 picture is removed (webp and source SVG). The safety order stays in prompt 1 and in the safety
  teacher note.
- New teacher note (`kind: "tip"`): 「3D 화면에서는 스위치를 켜면 앞바퀴 쪽으로 달리고, 끄면 바로 멈춥니다. 실물이 가는 방향(Q24)과
  끈 뒤에 더 굴러가는 거리는 실물로 확인합니다.」
- The lesson-level materials note changes from 「2–10, 14단계의 그림은 설명용 도식입니다」 to 「2–10단계의 그림…」 and adds
  that step 14 shows the 3D motorcycle running. The same 14단계 mentions in `scripts/lesson-designs/tips.py` are
  updated, then `docs/lesson-designs/toy-motorcycle-01.md` is regenerated.

### Docs

- `docs/making/toy-motorcycle/content-spec.md`:
  - D5 is reversed by the owner (2026-12-17): a 3D approximation is used, and the direction stays unjudged.
  - Update the step-14 row, the G7 gap row and the step-14 media row.
- `docs/making/toy-motorcycle/teacher-guide.md`: add a one-line note at the step-14 section.

## Tests

- **Contracts**: the schema accepts an `assembly` subject with and without `simulation`, and rejects
  `type: "assembly"` with a bad `camera`.
- **Content loader**:
  - the compiled entry for step 14 is kind `'observe'` and its `start` equals step 13's `end` (12 parts);
  - an `assembly` subject before any assemble step is a validation error;
  - an unknown `scenarioId` on it is a validation error.
- **Lesson test** (`toy-motorcycle-lesson.test.ts`): step 14's subject is `assembly` with `scenarioId: "vehicle"`.
  Building the scenario on the compiled start, in every band, gives `ok: true`, and after 1 s `rootOffset[0] > 0`
  with the front wheel's rpm ≠ 0. It auto-stops: after a long run the status is `paused` and the distance is
  bounded.
- **Player unit**: `hostsWorkspace` covers assemble, experiment, observe+assembly, observe+media and intro.
- **E2E** (`tests/e2e/toy-motorcycle-lesson.spec.ts` or `toy-motorcycle-3d.spec.ts`), at step 14 in g1-2:
  - the 3D canvas is shown and 「스위치 켜기」 is enabled;
  - clicking it shows 「스위치 끄기」 and a running status, and clicking 「처음 자리로」 returns it to idle;
  - there are no page errors.
- The existing all-steps walk keeps passing in all bands.

## Left to the builder

- The exact `crankTurns` and camera preset. The acceptance bar is my call (builder check). With the step's default
  camera, in the normal (non-presentation) layout at 1366×768, the whole motorcycle is inside the 3D view both at
  the start and at the auto-stop, in every band. Visibility after the teacher orbits or zooms is not guaranteed.
  Check it with a screenshot.
- How the observe simulation state is shared: a separate small context, or a generalised one beside
  `ExperimentContext`. Experiment behaviour must not change.
- Keyboard: if experiment steps bind a key to run/pause, bind the same key for this subject. Otherwise add none.
- Reduced motion: whatever experiment simulations already do.
