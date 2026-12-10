# Brief: stage1-review — Stage 1 (Teacher Classroom Foundation) gate review

You are reviewing the integrated Stage 1 work. Be independent and evidence-based. Report file: `docs/qa/stage1-review.md` (format in GEMINI.md).

## Acceptance criteria to check
`docs/development-roadmap.md` → "Stage 1 — Teacher Classroom Foundation" (every checkbox). Task list: `docs/stage0-contract.md` §6. Architecture rules: `docs/architecture.md` §2 (layers), §5 (workspace integration + Stage 1 amendments), §6 (keyboard map), §7 (grade model).

## Context you need
- Lessons are `status: "draft"`. Production `dist/` hides drafts on purpose. The Playwright webServer builds a separate `dist-e2e/` with `VITE_INCLUDE_DRAFTS=true`, so e2e tests see both lessons (`making/stable-tower-01`, `making/gear-car-01`).
- Routes (A02, accepted): home `#/`; lesson list `#/labs/making?grade=1..5`; overview `#/labs/making/lessons/<slug>`; player `#/labs/making/lessons/<slug>/<stepId>?band=g1-2|g3-4|g5-6&present=1`.
- The 3D engine is a Stage 1 stub (dispatch rejects commands; undo/redo no-ops). The Workspace must mount and not crash; WebGL in headless Chromium uses SwiftShader. Do not file stub behaviour as a bug.
- Known warnings that are expected: 10 content warnings about lessons not yet written.

## Do
1. Run and record: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm validate:content`, `pnpm build`.
2. Write Playwright specs in `tests/e2e/` (keep `smoke.spec.ts`), then run `pnpm test:e2e`:
   - Navigation: home → Making → lesson list with grade filter (grade 1 shows stable-tower, grade 5 shows gear-car only) → overview → player first step.
   - Deep link to a specific step URL loads that step; an unknown stepId redirects to the first step.
   - Keyboard: `ArrowRight`/`PageDown` next, `ArrowLeft`/`PageUp` prev (URL changes), `H` reveals a hint, `F` toggles presentation (`?present=1`), `L` student mode blocks step keys.
   - Assemble step mounts the 3D workspace without page errors.
   - Screenshots of home, lesson list, player (intro + assemble + quiz) at 1920×1080, 1366×768 and 1180×820 saved under `docs/qa/stage1-screenshots/`; check visually for overflow/overlap/clipped text and note findings.
3. Scientific/language review of the two lessons in `content/labs/making/`: accuracy (gear ratios 8/24/40, direction of rotation, triangle rigidity), grade-appropriate Korean (해요체, sentence length), misconceptions handled. Cite JSON paths.
4. Check the layer rules hold (e.g. `src/engine` imports no React/three; scene does not import content-loader).

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`. Do not change configs, package.json, src or content. If something must change, file a finding with a suggested owner.
