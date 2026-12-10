# Stage 0 Contract

Status: **Complete — Stage 1 approved by the product owner on 2026-12-08.**
Date: 2026-12-08

## 1. Deliverables
| Doc | State |
|---|---|
| `project-overview.md`, `architecture.md`, `agent-responsibilities.md`, `agent-team-contract.md`, `development-roadmap.md`, `stage0-contract.md`, `CLAUDE.md`, `GEMINI.md` | Final (Leader) |
| `simulation-contract.md` (A01 draft) | Accepted with amendments §2 |
| `ui-design-guide.md` (A02 draft) | Accepted with amendments §2 |
| `content-schema.md` (A03 draft) | Accepted with amendments §2 |
| `making-lab-curriculum.md` (A03) | Accepted; exemplar values unverified against a real kit |
| `stage0-reports/00..03` | Frozen record |

Where an amended draft and `architecture.md` disagree, `architecture.md` and this file win. Drafts get folded in when the types are written into `src/contracts` in Stage 1/2.

## 2. Resolved disagreements
| # | Issue | Proposals | Decision |
|---|---|---|---|
| R1 | TypeScript version | Baseline 7.0; A01 flagged risk | **6.0.x** (ADR-01: typescript-eslint < 6.1) |
| R2 | What lives in `src/contracts` | Baseline: all shared types; A01: data-crossing only | **A01**: data-crossing types + zod; runtime engine types in `src/engine` barrel |
| R3 | Doc name `simulation-contract.md` | A01: rename to engine-contract | **Keep name** (required list); scope = engine + simulation |
| R4 | Assembly step authoring | A01: `StepGoal` + command solution; A03: reference connections | **A03 authors reference build; loader compiles to solution + goals** (architecture §4). `via` removed; `orient?` added; `goalOverride?` added |
| R5 | `startAssembly` | A01: derive; A03: replay | **Derived** by replay; golden test enforces |
| R6 | Workspace API shape | A01: engine-prop + handle; A02: config-prop + api | **Merged** (architecture §5) |
| R7 | Event naming | A01 camelCase; A02 kebab-case | **camelCase** |
| R8 | Keys `R`/`T` | A01 rotate; A02 reset/timer | **Teacher keys win**; rotate = `[` `]` (architecture §6) |
| R9 | Grade selection | Baseline screen; A02 filter | **Filter on lesson list**; roadmap updated |
| R10 | Grade bands | — | `g1-2`/`g3-4`/`g5-6`, multi-band lessons with `GText` |
| R11 | Step kinds / phases | A02 `wrapup` + phase field; A03 `kind` | **`kind`** is the phase; `wrapUp` spelling; prediction allowed in `observe` and `experiment` |
| R12 | Store location | Baseline `src/stores`; A02 colocate | **Colocate** in features; `prefs` in `src/app/stores`; `src/stores/` dropped |
| R13 | Persistence | Baseline localStorage; A02 +sessionStorage | **Both** (ADR-11) |
| R14 | Part catalog ownership | A03: split names | `content/catalogs/making-parts.json` = **A01** (geometry, ports, compatibility); `making-parts.ko.json` = **A03** (kid names) |
| R15 | Lesson media path | Baseline `public/assets/media`; A03 `public/assets/content` | **`public/assets/content/<lab>/<lesson>/`** (A03) |
| R16 | Simulation reference from content | A03 `scenarioId` | **Accepted**; registry `src/engine/scenarios`; MVP ids in architecture §4 |
| R17 | Teacher-facing text language | A03: Korean | **Korean** (teacher notes, answers) |
| R18 | Quiz | A02 teacher reveal; A03 class-level only | **Teacher reveal, no per-student data**; optional class tally kept in sessionStorage only |
| R19 | UI chrome strings | A02 `src/ui/strings` | **Accepted** (`ko.ts`, typed `t(key)`) |
| R20 | `frame-rigidity` lesson (stable-tower-01) needs "square racks, triangle holds" | Not covered by gear kinematics | Analytic scenario `frame-rigidity` (A01, Stage 2): detect un-braced quad loops of revolute joints and animate shear |

## 3. Final common interfaces (to implement in Stage 1/2)
- Content: `content-schema.md` types, amended by R4/R11/R14/R15. Stage 1 implements all content zod schemas in `src/contracts/content/*`.
- Engine data: `simulation-contract.md` §2–§6 (`Vec3`, `Quat`, `Pose`, `PartDefinition`, `ConnectorPort`, `SavedAssembly`, `EngineCommand`, `StepGoal`) → `src/contracts/engine/*` in Stage 1 (types + zod), behaviour in Stage 2.
- Runtime: `AssemblyEngine`, `Simulation`, `EngineEvent` → `src/engine/index.ts` (Stage 2; Stage 1 ships a typed stub).
- Integration: architecture §5 `WorkspaceProps` / `WorkspaceApi` / `WorkspaceEvent` → Stage 1 stub by A01.

## 4. Final file ownership
`agent-responsibilities.md` (updated for R12, R14, R15). No overlapping paths.

## 5. Open questions for the product owner (do not block Stage 1)
| # | Question | Affects | Default if unanswered |
|---|---|---|---|
| Q1 | Which physical kit (product, part list)? Students per kit? | Catalog, exemplar values | Generic kit per curriculum doc; `buildUnit: "group"` |
| Q2 | Who builds in class: teacher on display, or students on tablets? | Default placement mode, `check: "engine"` | Teacher on display; tap-to-place default |
| Q3 | Reference devices for FPS gates | Stage 2 gate | 2020 Intel iGPU laptop; iPad 9th gen |
| Q4 | Hosting: public static host, school intranet, offline? | Stage 6 | Vercel static + hash routing |
| Q5 | TTS read-aloud for grade 1? Sound effects? | Stage 4 | Off |
| Q6 | Free-build sandbox in MVP? | Rapier, tray quantities | No (guided only) |
| Q7 | Verified 2022 curriculum standard codes | Content metadata | Left optional, marked unverified |

## 6. Stage 1 — Teacher Classroom Foundation: task list
Branch: `feature/stage-1-classroom-foundation`. Order: L1 first (blocking), then parallel.

| ID | Owner | Task | Acceptance |
|---|---|---|---|
| L1 | Leader | Scaffold: pnpm, Vite 8, React 19, TS 6 strict, ESLint (typed) + boundary rules, Tailwind 4, Vitest, Playwright; scripts `dev build typecheck lint test test:e2e validate:content verify` | `pnpm verify` green on empty app |
| L2 | Leader | `src/contracts`: content zod schemas + engine data types (§3) | Schema unit tests incl. invalid fixtures |
| L3 | Leader | `src/content-loader`: load/normalize `GText`, cross-ref validation, grade→band, `listLessons/getLesson`, `compileAssembly` skeleton (types only; replay in Stage 2) | `pnpm validate:content` passes valid content, fails fixtures |
| A01-1 | A01 | `src/engine` barrel with typed stubs (`createAssemblyEngine` no-op store) and `src/scene` `<Workspace>` stub: canvas, grid, camera presets, WebGL-unavailable event | Mounts in player; `ready` event; smoke test |
| A01-2 | A01 | Draft `content/catalogs/making-parts.json` (≥ 8 parts: geometry params + ports) | Validates against contract schema |
| A02-1 | A02 | App shell, hash routes, home/lab picker (Making only enabled), lesson list with grade filter, lesson overview | Routes from UI guide reachable; deep links work |
| A02-2 | A02 | Lesson player: step navigation, renderers for intro/observe/explain/quiz/wrapUp, assemble/experiment host `<Workspace>` stub, hint reveal, quiz teacher reveal | Renders real exemplar content |
| A02-3 | A02 | Teacher controls + keyboard dispatcher (architecture §6), fullscreen toggle, prefs (localStorage), session (sessionStorage) | Keys verified by unit + e2e |
| A02-4 | A02 | Design tokens, Pretendard subset, `ui` primitives, `strings/ko.ts`, WebGL fallback | Layout screenshots at 1920×1080, 1366×768, 1180×820 |
| A03-1 | A03 | Author `content/labs/making/lab.json`, `stable-tower-01.json` (full), `gear-car-01.json` (full), `content/concepts.json`, `making-parts.ko.json` | Validates; Korean style checklist passed |
| A04-1 | A04 (Gemini) | Stage 1 QA per roadmap criteria; Playwright smoke + screenshot specs in `tests/e2e/` | `docs/qa/stage1-review.md` |

Stage 1 acceptance = `development-roadmap.md` Stage 1 list.

## 7. Checks run at Stage 0
See the Stage 0 completion report in the conversation; repository has no build yet, so checks are document-level only (link/heading/consistency scan).
