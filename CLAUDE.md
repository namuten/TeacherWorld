# TeacherWorld — SciencePlay Lab

Teacher-led 3D science simulations for Korean elementary grades 1–5. Static React SPA, no backend. MVP = Making Lab only.

Current stage: **Stage 6 — QA & Deployment (in progress, approved 2026-12-09)**; brief: `docs/stage6-brief.md`. Stage 5 complete (2026-12-09). Owner checks pending: Stage 2 FPS on reference hardware, readability H1–H4, curriculum codes/kit values. Deploy, push and tag only with explicit owner confirmation. Do not start a stage without explicit human approval.

## Read first
- `docs/architecture.md` — layers, tech decisions (ADRs), integration rules
- `docs/agent-responsibilities.md` — file ownership (edit only what you own)
- `docs/agent-team-contract.md` — change requests, Definition of Done, reporting
- `docs/simulation-contract.md`, `docs/content-schema.md`, `docs/ui-design-guide.md` — shared contracts
- `docs/development-roadmap.md` — stage acceptance criteria
- `docs/stage0-contract.md` — resolved decisions (wins over draft docs) + Stage 1 tasks

## Stack
React 19 · TypeScript 6.0 strict (not 7 — see ADR-01) · Vite · three.js + React Three Fiber + Drei · GSAP · Zustand · Zod · Tailwind CSS 4 · Vitest · Playwright · pnpm. Rapier only when a lesson needs real physics (ADR in `architecture.md`).

## Layout
```
content/           lesson + part-catalog JSON (data only)
src/contracts/     shared types + zod schemas (Leader only)
src/content-loader/ content loading/validation
src/engine/        pure-TS assembly/simulation engine (no React/DOM/WebGL)
src/scene/         R3F rendering of the engine
src/app, src/features, src/ui, src/styles   UI (stores colocated in features)
tests/e2e/         Playwright
```

## Rules
1. Inspect before editing; never overwrite a file you haven't read.
2. Engine is UI-independent: UI changes assembly state only through engine commands.
3. Content is data: no code in `content/`; validate with zod.
4. Shared types change only via a Change Request to the Leader (`docs/agent-team-contract.md` §3).
5. Cross-layer imports only through each layer's `index.ts`.
6. Code, identifiers, filenames, docs: English. Student-facing text: Korean (in `content/`).
7. Never claim done without running: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` (available from Stage 1; `pnpm verify` runs all).
8. QA (A04) is a Gemini model run through Antigravity CLI (`agy`) via `scripts/gemini-qa.sh` (see `GEMINI.md`); run only when no other agent is writing.
9. Agents do not `git commit`/`git push`; propose a commit message instead. Work on `feature/stage-N-<slug>` branches.
10. Prefer small, reviewable changes; no unrelated refactors.
