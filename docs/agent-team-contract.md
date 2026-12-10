# Agent Team Contract

Rules every teammate (and the Leader) follows. Violations block a stage gate.

## 1. Working tree
- One working tree (the repository root). No per-agent git worktrees.
- Parallel safety comes from **disjoint file ownership** (`agent-responsibilities.md`), not branches.
- Agents never run `git commit` / `git push`. The human owner commits. Agents may propose commit messages (`<type>(<scope>): <subject>`).
- One feature branch per stage: `feature/stage-N-<slug>`.

## 2. Ownership
- Edit only files you own. Need a change elsewhere? Write a **Change Request** (below) to the Leader.
- Creating a new file inside your owned folder is allowed. New top-level folders need Leader approval.
- Dependencies: only the Leader edits `package.json`. Request with: package, version, why, bundle-size impact, alternative considered.

## 3. Shared contracts (`src/contracts`)
- Owned by the Leader. Types are defined **before** parallel implementation starts in each stage.
- Change Request format (send to Leader, also append to `docs/change-requests.md`):
  ```
  CR-<n> | from: A0x | contract: <file/type> | change: <diff sketch> | reason | consumers affected | breaking? y/n
  ```
- Leader decides within the same work session; breaking changes require updating all consumers in the same change set.
- Content files carry `schemaVersion`; breaking content-schema changes bump it and ship a migration or re-authored data.

## 4. Layer rules (enforced by lint/tests from Stage 1)
| Layer | May import | Must not import |
|---|---|---|
| `src/contracts` | `zod` | anything else in `src/` |
| `src/engine` | `contracts`, small pure libs | React, three scene objects, DOM, `scene`, `features` |
| `src/scene` | `engine`, `contracts`, three/R3F/Drei/GSAP | `features`, `app`, `stores` |
| `src/content-loader` | `contracts` | `engine`, `scene`, `features` |
| `src/features`, `src/app` | everything above via barrels, `ui`, `stores` | engine internals (non-barrel paths) |
| `content/**` | — (data only) | — |

## 5. Definition of Done (every task)
1. `pnpm typecheck`, `pnpm lint`, `pnpm test` pass; `pnpm build` passes for integration tasks.
2. New logic has unit tests (engine logic: required; UI: smoke-level minimum).
3. Content changes pass schema validation (`pnpm validate:content`).
4. Report states what was **verified** (commands run + results) vs. not verified. No "should work".
5. No `console.log`/`debugger`, no secrets, no unused exports added.

## 6. Reporting format (to Leader)
```
Task: <id> | Status: done / blocked / partial
Changed files: ...
Verified: <commands + outcome>
Not verified: ...
Contract impact: none / CR-<n>
Open issues: ...
```

## 7. Stage gates
- Each stage has explicit acceptance criteria in `development-roadmap.md`.
- At stage end: Leader integrates → A04 QA runs → Leader writes stage report → **human approval** before the next stage starts.
- Stages are never skipped.

## 8. External teammate: A04 QA (Gemini via Antigravity CLI)
A04 is not a Claude subagent; it cannot receive `SendMessage`. It runs a **Gemini model** through the Antigravity CLI (`agy`), because Google rejects personal accounts on Gemini CLI (`IneligibleTierError`, verified 2026-12-08 on 0.37.2 and 0.72.1). Protocol:
1. Leader writes a brief to `docs/qa/briefs/<task-id>.md` (scope, stage criteria, files to focus on).
2. Leader runs `scripts/gemini-qa.sh <task-id> docs/qa/briefs/<task-id>.md` in the background: `agy -p` with `--dangerously-skip-permissions --sandbox --model gemini-4-neon-high` (override with `GEMINI_QA_MODEL`; non-Gemini models are refused so the review stays independent of Claude).
3. Live output streams to a reusable tmux pane titled `gemini-qa` (`tail -F` of `docs/qa/runs/<stamp>-<task-id>/output.log`).
4. After the run the guard diffs the file tree; any change outside `docs/qa/**` or `tests/e2e/**` → exit 3, Leader reviews and reverts.
5. Auth: the user's Google account login in Antigravity. Check quota with `agy usage`.
6. **Code freeze:** before starting a QA run the Leader announces a freeze to every teammate (no repo edits, no dev servers) and lifts it after the run. The guard diffs the whole tree, so any write by another agent during the run appears as a violation, and A04 would review a moving target.
7. A04 report: `docs/qa/<task-id>.md` (format in `GEMINI.md`). Leader triages findings into owner tasks; A04 findings are evidence, not orders — the Leader verifies each before acting.

## 9. Communication style
Concise and technical. Report actual state, not assumptions. Small, reviewable changes; no drive-by refactors outside the task.
