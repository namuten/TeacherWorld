# Stage 1 Brief — Teacher Classroom Foundation (all teammates)

Branch: `feature/stage-1-classroom-foundation` (already checked out). Approved by the product owner on 2026-12-08.
Tasks and acceptance criteria: `docs/stage0-contract.md` §6 and `docs/development-roadmap.md` Stage 1.

## Already done by the Leader (L1–L3) — build on it, do not modify
- Scaffold: pnpm 12, Vite 8, React 19, TS 6.0 strict, ESLint (typed + layer boundaries), Tailwind 4, Vitest 5 (node env by default; UI tests put `// @vitest-environment jsdom` on line 1), Playwright (Chromium/SwiftShader).
- Scripts: `pnpm dev | build | typecheck | lint | test | validate:content | test:e2e | verify`.
- `src/contracts` (import only from `@/contracts`): content schemas (`Lesson`, `Lab`, `LessonStep`, `GTextInput`, `resolveText`, `CatalogLabels`, `ConceptsFile`…) and assembly data (`PartCatalog`, `SavedAssembly`, `EngineCommand`, `StepGoal`, `Pose`…). Note: folder is `src/contracts/assembly/` (not `engine/`).
- `src/content-loader` (import from `@/content-loader`): `loadBundledContent()` (Vite glob of `/content/**/*.json`), `listLessons(index,{labId,grade,includeDrafts})`, `getLesson`, `stepsForBand`, `gradeToBand`, `partName`, `compileAssembly`.
- Installed deps beyond the stack: `pretendard` (font, OFL), `@react-three/test-renderer`. Need another package → message the Leader (CR format), do not edit `package.json`.

## Rules for this stage
1. Edit only files you own (`docs/agent-responsibilities.md`). New files inside your folders are fine.
2. Shared contract changes → Change Request to the Leader (`docs/agent-team-contract.md` §3) and append to `docs/change-requests.md`. Do not edit `src/contracts` or `src/content-loader`.
3. Cross-layer imports only via barrels (`@/engine`, `@/scene`, `@/contracts`, `@/content-loader`, `@/ui`). Lint enforces it.
4. Verification you run: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm validate:content`, `pnpm build`. **Do not run `pnpm test:e2e` or `pnpm verify`** (shared port/`dist`; the Leader runs them at integration). If a failure is in another owner's files, report it — don't fix it.
5. No `git commit`/`git push`. No `console.log`.
6. Coordinate directly with the teammate concerned via SendMessage (`agent01-3d`, `agent02-frontend`, `agent03-science`); contract decisions go to the Leader.
7. Final report in the format of `docs/agent-team-contract.md` §6 (changed files, verified commands + results, not verified, contract impact, open issues).

## Integration timeline
- **A01 first** (≈ first step): publish typed barrels `src/engine/index.ts` and `src/scene/index.ts` matching `docs/architecture.md` §5 (stubs are fine), then message `agent02-frontend`. Then publish `content/catalogs/making-parts.json` and message `agent03-science` with the part and port IDs.
- **A03** authors content against A01's catalog IDs; until it exists, write lessons and fix IDs afterwards.
- **A02** builds against the architecture §5 interface; use the loader fixtures in `src/content-loader/fixtures/valid/` until A03's content lands.
