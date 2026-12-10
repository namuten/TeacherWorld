# Architecture

Status: **Approved at Stage 0 (Leader)** — pending human approval of Stage 0.
Inputs: `stage0-reports/01..03`. Decisions here override teammate drafts where they conflict.

## 1. System overview

Static single-page app. No backend, no accounts. All content ships as JSON in the bundle (lazy-loaded per lesson).

```
            content/*.json (A03 + A01 catalog)
                    │  zod validation + compilation (build/test time and runtime)
                    ▼
            src/content-loader  ── Lesson, Lab, PartCatalog, CompiledAssemblyStep
                    │
   ┌────────────────┼─────────────────────────────┐
   ▼                ▼                             ▼
src/features    src/scene  ◄── store/events ── src/engine
 (A02 UI)        (A01 R3F)  ── dispatch(cmd) ─►  (A01 pure TS)
   │   ▲            ▲                             ▲
   │   └─ WorkspaceApi / selectors / events ──────┘
   ▼
src/app (router, shell)        src/contracts: shared data types + zod (Leader)
```

## 2. Layers and dependency rules

| Layer | Owner | Purpose | May import |
|---|---|---|---|
| `src/contracts` | Leader | Data that crosses a file/serialization boundary: content schema, part catalog, `SavedAssembly`, `StepGoal`, `EngineCommand`, ID types | `zod` only |
| `src/content-loader` | Leader | Load, normalize (`GText` shorthand), validate cross-refs, compile assembly steps, resolve band text | `contracts`, `engine` (pure compile helpers + scenario registry only) |
| `src/engine` | A01 | Assembly state, snap, commands, history, goal validation, kinematic + scenario simulations. Runtime-only types (`AssemblyEngine`, `Simulation`, events) exported from its barrel | `contracts`, `zustand/vanilla` |
| `src/scene` | A01 | R3F rendering, interaction, camera, GSAP choreography, `<Workspace>` + `WorkspaceApi` | `engine`, `contracts`, three/R3F/Drei/GSAP |
| `src/features` | A02 | Lesson list, lesson player, presentation, panels, quiz, settings; feature stores colocated | everything above via barrels, `ui` |
| `src/ui` | A02 | Primitives, tokens, `strings/ko.ts` (UI chrome text) | — |
| `src/app` | A02 | Router, shell, providers, app-wide `prefs` store | all via barrels |

Rules: imports across layers only via `index.ts` barrels (ESLint `no-restricted-imports`). Engine never imports `three` (own tuple math; three math allowed only inside function bodies if a later CR approves). GSAP only in `src/scene`.

## 3. Key decisions (ADR log)

| # | Decision | Rationale | Alternatives rejected |
|---|---|---|---|
| ADR-01 | **TypeScript 6.0.x** (not 7.0) | `typescript-eslint` 8.75 peer range is `>=4.8.4 <6.1.0`; TS 7 breaks typed lint. Re-evaluate when typescript-eslint supports 7 | TS 7 without typed lint |
| ADR-02 | pnpm, Vite 8, React 19, Vitest 5, Playwright 1.65 | Current stable; static build | Next.js (SSR unneeded) |
| ADR-03 | react-router 8 `createHashRouter` (library mode) | Works on any static host / intranet / file share; deep links per step | Framework mode; custom router (fallback if v8 spike fails) |
| ADR-04 | Zustand 5: engine store (`zustand/vanilla`, A01) separate from UI stores (A02). Per-frame data never in stores | Perf on tablets; engine testable in Node | Redux, single global store |
| ADR-05 | Engine: immutable JSON state, snapshot undo, synchronous deterministic `dispatch` | Simple, testable, cheap at ≤150 parts | Inverse commands |
| ADR-06 | **Kinematic simulation + analytic scenario models**; Rapier deferred | MVP outcomes (ratios, direction, balance, rigidity) are exactly computable | Rapier now (+~2 MB WASM, nondeterminism) |
| ADR-07 | Rapier admitted only by a CR when a lesson's learning goal depends on emergent dynamics (tipping, ramps, collisions, free sandbox); lazy chunk | Keep bundle small | — |
| ADR-08 | Procedural geometry for Making parts; GLB for organic models (later labs) | Zero asset pipeline; exact ports | GLB for everything |
| ADR-09 | Tailwind 4 CSS-first `@theme` tokens; Pretendard Variable (OFL) self-hosted subset | School networks block CDNs; projector readability | CDN fonts |
| ADR-10 | Content = JSON, one lesson per file, zod-validated; band text via `GText` with `all` fallback | No-code authoring; diffable | MDX/YAML (revisit post-MVP) |
| ADR-11 | Persistence: localStorage (prefs, last position, per-step autosave ≤ 50 KB/lesson) + sessionStorage (in-class session: hints revealed, timer, quiz reveals) | No backend | IndexedDB (unneeded) |
| ADR-12 | Icons: `lucide-react` (ISC), tree-shaken | Consistent, licensed | Custom SVG set |
| ADR-13 | GSAP 3 only for scene choreography; UI motion = CSS / View Transitions | One animation system per layer | GSAP everywhere |
| ADR-14 | Avoid LEGO/Technic names, logos, stud look; generic Korean part names | IP safety | — |

## 4. Content ↔ engine integration (resolved conflict)

A01 proposed tolerant `StepGoal`s + `solution: EngineCommand[]`; A03 proposed authoring "which instance port connects to which". **Decision: authors write the reference build; the loader compiles it.**

```
AssembleStep.goal (A03 authors)          content-loader compileAssembly()          engine
  addParts:[{instanceId,partId}]   ──►   solution: EngineCommand[]  (addPart + connect;  ──► playScript / replay
  connections:[{a:{instanceId,portId},          poses resolved by port alignment)
                b:{...}, orient?}]   ──►   goals: StepGoal[] (hasPart/connected with        ──► validate()
  removeParts?                               bind = instanceId, useSymmetry = true)
  goalOverride?: StepGoal[]          ──►   APPENDED to compiled goals (e.g. meshes, simOutput)
                                     ──►   startAssembly of step N = replay of steps < N
```

- Connector parts (pins, axles) are ordinary instances with their own `instanceId`; A03's `Connection.via` is **removed**.
- `Connection.orient?` (quarter-turn spin about the connection axis) disambiguates orientation when needed; default = engine's canonical snap.
- `instanceId` in content = engine `InstanceId` = goal binding name (kebab-case, unique per lesson).
- `startAssembly` is **derived**, never authored. A golden test replays every lesson and asserts goals pass after each step.
- Experiment `setupGoal` per trial compiles the same way (applied on top of the last assemble step).
- Simulation in content: `experiment.simulation.scenarioId` → engine scenario registry `src/engine/scenarios` (pure TS; loader validates IDs). MVP scenarios: `gear-train`, `vehicle`, `lever-balance`, `pulley-lift`, `frame-rigidity`.

## 5. Workspace integration (A01 ↔ A02, resolved)

Merge of `simulation-contract.md` §12 and `ui-design-guide.md` §10:

```ts
// src/scene/index.ts (A01)
export interface WorkspaceProps {
  engine: AssemblyEngine;                    // created by features via createLessonWorkspace() (engine barrel)
  simulation?: Simulation;
  step: CompiledStepView | null;             // from content-loader: tray, camera preset, highlights, callouts, interaction default
  interaction: 'full' | 'view-only' | 'locked';
  quality?: 'auto' | 'low' | 'high';
  reducedMotion?: boolean;
  onEvent?(e: WorkspaceEvent): void;         // camelCase type names
  className?: string;
}
export interface WorkspaceApi {               // via ref and useWorkspaceApi()
  resetToStepStart(): void;  playSolution(opts?): ScriptPlayback;  showGhost(on: boolean): void;
  beginPlacement(partId: PartId): void;  cancelPlacement(): void;
  camera: { setPreset(id): void; reset(): void; rotateBy(rad): void; zoomBy(f): void; focus(anchors: AnchorId[]): void };
  highlight(anchors: AnchorId[], style?: 'pulse' | 'outline'): void;  clearHighlights(): void;
  screenshot(): Promise<Blob>;
}
export function useAnchorScreenPosition(id: AnchorId): { x: number; y: number; visible: boolean } | null;
// AnchorId = "<instanceId>" | "<instanceId>.<portId>" | "<hotspotId>"
```

- `WorkspaceEvent`: `ready | loadError | webglUnavailable | webglContextLost | webglContextRestored | partPlaced | connectionMade | invalidAction{reason: CommandError} | goalProgress{done,total} | goalSatisfied | simState`.
- Undo/redo/dispatch go directly to `engine`; selectors via `useStore(engine.store, sel)`.
- **Stage 1 amendment (accepted):** `WorkspaceProps.step` is the scene-owned `WorkspaceStepView` (scene may not import content-loader); features map the loaded step onto it. `useWorkspaceApi()` requires a `<WorkspaceProvider>` ancestor. `createLessonWorkspace()` is deferred to Stage 2; features use `createAssemblyEngine` meanwhile. Scene keys are registered through the features keyboard dispatcher via the optional `WorkspaceProps.registerKeys` (`KeyRegistrar`/`SceneKeyBinding` from `@/scene`); the scene installs no global key listeners. `WorkspaceProps.contrast?: 'normal' | 'high'` (projector/high-contrast grid colours) is fed from the teacher prefs. Camera presets are the contract enum `CameraPresetId` (CR-4); the scene implements all of them.
- **Stage 2 amendment (Leader, 2026-12-08):** `createLessonWorkspace()` is replaced by `compileLessonAssembly(lesson, band, catalog)` in `@/content-loader` → per assemble/experiment step `{ stepId, solution, goals, start: SavedAssembly }` (start derived by replay through a real engine). Features create one engine per lesson session and dispatch `loadAssembly(start)` on step entry. CR-1 (`ConnectorPort.through`) accepted. Build: vendor chunks `vendor-react`/`vendor-zod` (initial) and `vendor-three`/`vendor-r3f` (lazy, 3D only); `chunkSizeWarningLimit` 800 kB because three.js core is one ~740 kB module — budgets stay gzipped (§8).
- Reason codes only; Korean messages live in `src/ui/strings/ko.ts`.

## 6. Keyboard map (resolved conflict)

Teacher/lesson shortcuts (A02) take priority. Part manipulation moves off letters used by the teacher bar.

| Keys | Action | Owner |
|---|---|---|
| `→` `PageDown` `Space` / `←` `PageUp` | next / prev step | A02 |
| `H` `S` `R` `L` `T` `Z` | hint, solution, reset, lock, timer, spotlight | A02 |
| `F`/`F5`, `Esc`, `B`/`.`, `?` | presentation, exit, blank, help | A02 |
| `Q` / `E` | camera orbit left/right | A01 (via WorkspaceApi) |
| `[` / `]`, `Shift+[` / `Shift+]` | rotate selected part about Y / about X | A01 |
| `Delete`/`Backspace`, `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` | remove part, undo, redo | A01 |

Keyboard handling: one dispatcher in `src/features/lesson-player` routes keys (by `KeyboardEvent.code`, IME-safe); scene registers its keys through it (no competing global listeners).

**Stage 1 amendments (accepted):** panel toggle `\`; extra keys `N`/`P` next/prev, `Home`/`End` first/last step, `Shift+F5` presentation; 250 ms debounce against doubled remote presses; on a quiz step next/prev move through items before leaving the step. Workspace interaction is `full` on assemble steps and `view-only` on experiment steps.

## 7. Grade model (resolved)

- Bands: `g1-2`, `g3-4`, `g5-6` (MVP content to grade 5). Lessons are **multi-band** with `GText` variants.
- UI: grade is a segmented filter on the lesson list (`?grade=1..5`, remembered in prefs); grade → band mapping is in content-loader.
- Routes (Stage 1, accepted): overview `#/labs/:labId/lessons/:lessonSlug`; player `#/labs/:labId/lessons/:lessonSlug/:stepId?band=g1-2|g3-4|g5-6&present=1`. The URL uses the slug because lesson ids contain `/`; an unknown `stepId` redirects to the first step.
- In the player, the active band is chosen from the selected grade and can be switched by the teacher.

## 8. Performance budget

| Item | Budget |
|---|---|
| Initial JS (gz), excluding lazy 3D chunk | ≤ 250 KB at Stage 1, ≤ 600 KB at release |
| FPS | ≥ 50 laptop iGPU / ≥ 30 tablet at 60 parts |
| Draw calls / triangles | ≤ 150 / ≤ 300 k |
| DPR | clamp 1–1.5 (`low` → 1); `frameloop="demand"` when idle |
| Lesson media | webp ≤ 300 KB, video ≤ 30 s |

## 9. Testing strategy

| Level | Tool | Owner |
|---|---|---|
| Contracts / content | Vitest: zod schemas, `pnpm validate:content`, invalid fixtures | Leader, A03 data |
| Engine | Vitest (Node), coverage ≥ 90% on assembly/snap/commands/sim | A01 |
| Content golden | Vitest: replay every lesson, assert goals + scenario outputs | Leader (harness), A03/A01 fix |
| Scene | `@react-three/test-renderer` 9.x smoke | A01 |
| UI | Vitest + Testing Library smoke | A02 |
| E2E / visual | Playwright (Chromium SwiftShader, WebKit, Firefox); `window.__sciplay` test hook in dev/test builds only | A04 (Gemini) |

## 10. Deferred / out of MVP
Accounts, backend, student devices networked to teacher, per-student scores, pen annotation, TTS, physics sandbox, `check: "engine"` student tablet validation (kept in schema; enabled Stage 4+ if approved), additional locales.
