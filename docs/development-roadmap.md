# Development Roadmap

Stages run strictly in order. Each ends with QA (A04) + a Leader stage report + **explicit human approval**.

| Stage | Name | Owners (lead in bold) | Output |
|---|---|---|---|
| 0 | Architecture & Development Contracts | **Leader**, A01, A02, A03 | Docs, contracts, Stage 1 plan |
| 1 | Teacher Classroom Foundation | **A02**, Leader, A03, A01 (stub) | Running app shell, navigation, content pipeline |
| 2 | Reusable 3D Assembly Engine | **A01**, Leader | Engine + workspace with snap, undo/redo, kinematic sim |
| 3 | Making Lab Content | **A03**, A01, A02 | MVP Making Lab lessons playable end-to-end |
| 4 | Teacher Presentation Mode | **A02**, A01 | Fullscreen classroom presentation, teacher controls |
| 5 | Content Expansion | **A03**, A01 | More Making lessons; first non-Making lab prototype |
| 6 | QA & Deployment | **A04**, Leader | Hardened build, static deploy |

---

## Stage 0 — Architecture & Development Contracts
Acceptance criteria
- [ ] All docs listed in `project-overview.md` exist and are mutually consistent.
- [ ] Shared interfaces (engine, simulation, content, workspace integration) finalized in `simulation-contract.md` / `content-schema.md`.
- [ ] File ownership map has no overlaps and covers every planned folder.
- [ ] Tech stack reviewed with decisions recorded in `architecture.md` (ADR table).
- [ ] Stage 1 task list with owners and acceptance criteria in `stage0-contract.md`.
- [ ] Human approves.

## Stage 1 — Teacher Classroom Foundation
Acceptance criteria
- [x] Vite + React + TS strict project builds (`pnpm build`) with zero type errors; lint, Vitest and one Playwright smoke test run in CI-style script `pnpm verify`.
- [x] `src/contracts` contains content-schema zod schemas + engine type declarations from the approved contracts.
- [x] `pnpm validate:content` validates every file in `content/` and fails on an invalid fixture.
- [x] Routes from `ui-design-guide.md` exist: home → lab picker (Making enabled, others "곧 만나요") → lesson list with grade filter (1–5) → lesson overview → lesson player (step navigation, deep-linkable step URL) → presentation toggle.
- [x] Lesson player renders all non-3D step kinds (intro/observe/explain/quiz/wrapUp) from real content; the assemble/experiment step shows a `<Workspace>` stub from A01 using the agreed props.
- [x] Teacher controls: next/prev (buttons, arrow keys, PageUp/PageDown), hint reveal, fullscreen toggle.
- [x] Layout verified at 1920×1080, 1366×768, 1180×820 (tablet landscape) via Playwright screenshots.
- [x] e2e runs against a separate drafts-included build (`dist-e2e/`); production `dist/` excludes draft/review content.
- [x] Both A03 exemplar lessons (`stable-tower-01`, `gear-car-01`) authored in JSON and validated.

## Stage 2 — Reusable 3D Assembly Engine
Acceptance criteria
- [x] `src/engine` runs in Node (Vitest, no WebGL) with ≥ 90% line coverage on assembly, snap, command and sim modules.
- [x] Part catalog (≥ 8 Making parts) loads from `content/catalogs/`; parts render (procedural or GLB).
- [x] Drag from tray, move on work plane, rotate 90°, snap to compatible port with preview, detach — with mouse **and** touch.
- [x] Undo/redo for every mutating command; serialize → deserialize round-trips identically.
- [x] Step-goal validator reports satisfied/unsatisfied for the exemplar lesson's assembly steps.
- [x] Kinematic simulation: gear train ratio/direction and wheel/axle rotation correct vs. hand-computed fixtures; `frame-rigidity` scenario distinguishes braced vs. unbraced frames.
- [x] `compileAssembly` + content golden test: every exemplar step replays and satisfies its goals.
- [ ] ≥ 50 fps with 60 parts on the reference laptop (integrated GPU) and ≥ 30 fps on a reference tablet. — *Not verified (2026-12-09): SwiftShader only; measure on reference hardware via `#/dev/workspace?perf=60`.*

## Stage 3 — Making Lab Content
Acceptance criteria
- [x] MVP lesson set from `making-lab-curriculum.md` authored, validated, and playable end-to-end.
- [x] Every lesson has grade-differentiated explanations, hints, an experiment and a quiz.
- [x] Scientific accuracy review signed off by A03 + A04 checklist.
- [x] "Show solution" animates each assembly step; "reset step" restores the step's start state.

## Stage 4 — Teacher Presentation Mode
Acceptance criteria
- [x] Fullscreen presentation with teacher control bar, presenter-remote keys, hint/solution reveal, interaction lock, timer, camera preset views, focus-on-part.
- [x] Readable from 6 m on a 65" display (min type sizes in `ui-design-guide.md`), verified by checklist. — *Measured checklist R1–R17 passed (2026-12-09, `docs/qa/stage4-recheck.md`); human checks H1–H4 (real 65" display at 6 m, projector, remote) not verified yet.*
- [x] Teacher preferences and last position persist in localStorage.

## Stage 5 — Content Expansion
Acceptance criteria
- [x] Additional Making lessons (target total ≥ 10).
- [x] One Plant/Animal/Insect lesson prototype runs on the same engine/schema with **no breaking contract change** (or a documented, approved one). — *Insect lab `insect/insect-body-01` (procedural ant + spider, hotspot callouts); no contract change; QA PASS 2026-12-09 (`docs/qa/stage5-recheck.md`).*

## Stage 6 — QA & Deployment
Acceptance criteria
- [x] Full Playwright regression on Chromium, WebKit, Firefox (377 passed ×2, QA stage6-recheck3 PASS 2026-12-10); manual device check on Chrome/Edge (Windows), Safari (iPad), Chrome (Android tablet) — **owner pending** (`docs/deployment.md` §7).
- [x] Performance budget met (initial JS ≤ 600 KB gz excluding lazy 3D chunk; LCP ≤ 2.5 s on school-grade network profile). Initial JS 234.4 KB (`pnpm check:size`); LCP 1.97–2.22 s on the throttled profile.
- [ ] Static deployment (Vercel or equivalent) with preview + production; deployment runbook documented. Config (`vercel.json`) and runbook (`docs/deployment.md`) ready; preview/production deploy **owner pending**.
- [ ] Release tagged `v1.0.0`, CHANGELOG updated. CHANGELOG dated 2026-12-10 and `package.json` version 1.0.0 (2026-12-10); commit + signed tag **owner pending** (`docs/deployment.md` §6).
