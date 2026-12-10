# Stage 2 Brief: Reusable 3D Assembly Engine (all teammates)

Approved by the product owner on 2026-12-08.

**Branch.** The Stage 1 work is staged and waiting for the owner's commit. After that commit, work moves to `feature/stage-2-assembly-engine`. Until then, keep working in the tree: Stage 2 edits stay unstaged and carry over.

**Acceptance criteria.** See `docs/development-roadmap.md`, Stage 2. Every criterion in that list must be met with evidence.

The Stage 1 brief rules still apply: ownership, Change Requests, barrels, which verification commands you may run, no commit or push, no `console.log`, and the §6 report format. The one addition is the coverage gate: `pnpm test:coverage` now enforces **at least 90% line coverage** on `src/engine/**`. A01 runs it.

## Decisions taken at kickoff (Leader)
- **CR-1 is accepted.** `ConnectorPort.through?: boolean` is now in `@/contracts`.
  - A female port with `through: true` accepts a male from either face, along `axis` or `-axis`.
  - The engine ignores `through` on male ports.
- **Q1 and Q2 are not answered yet.** Until the owner decides, build for both modes:
  - **Teacher demo** on a display, using a mouse.
  - **Students building** on a tablet, using touch.

  The kit is the generic procedural catalog (`making-parts.json`), and no vendor geometry is used.
- **Q3 (reference devices).** The FPS gate needs real hardware. A01 ships a perf harness. The Leader runs it on available hardware and reports anything that was not measured on the reference devices as **not verified**. SwiftShader e2e numbers are not FPS evidence.
- **Physics.** Simulation stays kinematic or analytic. Rapier stays deferred (ADR).
- **Workspace bootstrap.** `createLessonWorkspace()` from architecture §5 is replaced by the following split:
  - The content-loader (Leader) provides `compileLessonAssembly(lesson, band, catalog)`, which returns one entry per assemble or experiment step: `{ stepId, solution, goals, start: SavedAssembly }`. `start` is derived by replaying earlier steps through a real `createAssemblyEngine`.
  - Features (A02) create **one engine per lesson session**. On entering a step they dispatch `loadAssembly(start)`.

## Tasks

| ID | Owner | Task | Done when |
|---|---|---|---|
| L4 | Leader | CR-1 in contracts; engine coverage threshold | Done at kickoff |
| L5 | Leader | `compileLessonAssembly` + start derivation; **golden test**: every exemplar step replays, and its goals pass after the step | Golden test is green against A01's engine |
| L6 | Leader | Split the 3D vendor chunk (three, r3f, drei) so the >500 kB warning clears; keep the initial JS budget | `pnpm build` shows no chunk warning |
| A01-3 | A01 | Engine core | ≥90% line coverage on assembly, snap, command and sim modules |
| A01-4 | A01 | Simulation | Fixtures match hand-computed values |
| A01-5 | A01 | Scene interaction | Unit tests pass; demo route works |
| A01-6 | A01 | Catalog upkeep | `validate:content` reports 0 errors |
| A02-5 | A02 | Wire the real engine into the player | Unit tests pass; a player flow works with the real engine |
| A02-6 | A02 | Touch and tablet controls | Layout holds at 1180×820 |
| A03-2 | A03 | Content against the real engine | Golden test is green |
| A03-3 | A03 | Stage 3 preparation, docs only | Notes reviewed by the Leader |
| A04-2 | A04 (Gemini) | Stage 2 QA at the end of the stage | `docs/qa/stage2-review.md` |

**A01-3: engine core.**
- Implement every `EngineCommand` in a pure reducer, and run `transaction`s atomically.
- Snapshot undo and redo with `historyLimit`, plus history events.
- `serialize` and `loadAssembly` must round-trip identically.
- `querySnap`: port compatibility, `through` (CR-1), preview pose, and score.
- `connect`: align ports and move the rigid cluster.
- `checkCollision` (OBB), `rigidCluster`, `portWorldPose`.
- `derived()`: gear meshes and rotation groups.
- `validate(goals, sim?)`: `bind`, `useSymmetry`, and the `GoalReport`.

**A01-4: simulation.**
- Build a kinematic `Simulation`.
- Scenarios:
  - `gear-train`: ratio and direction.
  - `vehicle`: wheel and axle rotation, linear speed and distance.
  - `frame-rigidity`: an unbraced quad loop gives shear; a braced one stays rigid.
- `lever-balance` and `pulley-lift` may stay as typed stubs that return `noDriver`. They are needed in Stage 3.

**A01-5: scene interaction.**
- Procedural part meshes, using instancing where it helps.
- Drag from the tray, move on the work plane, rotate by 90° (`[`/`]` keys and a touch button), snap preview ghost, and detach.
- All input uses **pointer events**, so mouse and touch behave the same.
- Implement the `WorkspaceApi` methods: `resetToStepStart`, `playSolution`, `showGhost`, `highlight`, `beginPlacement`, and `camera.*`.
- Animate the simulation in `useFrame` from `SimFrame`.
- Perf harness: a dev-only route or query that loads 60 parts and shows FPS.

**A01-6: catalog upkeep.**
- Set `through` on two-sided holes.
- Keep port IDs stable. If one must change, tell A03 the old and new IDs.

**A02-5: wire the real engine into the player.**
- One engine per lesson session. On each step, dispatch `loadAssembly(start)`.
- Undo and redo buttons and keys.
- Reset, solution and ghost buttons call the `WorkspaceApi`.
- Show goal progress, and show `invalidAction` toasts. The Korean strings go in `ui/strings/ko.ts`.
- Experiment step: run, pause and reset, the speed control (0.1–2), and the input controls. The `SimOutputs` feed the record table.

**A02-6: touch and tablet controls.**
- Touch-friendly part toolbar (rotate, detach, delete) at least 44 px.
- Tray drag must not fight page scroll.

**A03-2: content against the real engine.**
- Fix the exemplar lessons until the golden test passes.
- Supply hand-computed expected values to A01 for its fixtures (gear ratios and directions, braced and unbraced frame).
- Add Korean labels for any new parts.

**A03-3: Stage 3 preparation (docs only).**
- Write outlines for the remaining 8 lessons in `docs/making-lab-curriculum.md`.
- List the photos needed.
- Verify the 2022 curriculum codes, marking each verified or unverified.
- Do not add lesson JSON yet.

## Integration order
1. **A01** publishes the engine's real `dispatch`, `serialize`, `loadAssembly` and `validate` first. Tell `agent02-frontend` and the Leader when they are in place. Snap, collision and simulation can follow.
2. **The Leader** runs the golden test (L5) against the engine. Failures are triaged as engine (A01), content (A03) or compile (Leader).
3. **A02** wires up the player against the engine barrel. Stub behaviour is fine until step 1 lands.
4. **The Leader** runs `pnpm verify` plus `test:coverage`, announces a code freeze, then runs A04 QA.
