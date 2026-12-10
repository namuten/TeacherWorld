# Agent Responsibilities & File Ownership

Every path has exactly one owner. Only the owner edits it. Others request changes via the Leader (see `agent-team-contract.md`).

## Roster
| ID | Role | Mandate |
|---|---|---|
| Leader | Team Leader / Chief Architect | Architecture, shared contracts, integration, build config, stage gates, final review |
| A01 | 3D Simulation Engineer | Engine (assembly, snap, commands, undo/redo, simulation) and R3F scene |
| A02 | Frontend / UX Engineer | App shell, routes, teacher dashboard, lesson player, presentation mode, panels, design system |
| A03 | Science Learning Designer | Curriculum, lesson content, part catalog semantics, explanations, quizzes, scientific accuracy |
| A04 | QA / Reviewer — **Gemini model via Antigravity CLI `agy`** (external, headless) | On demand at stage completion: functional, integration, browser, accuracy, performance, regression. Independent non-Claude review. Rules in `GEMINI.md`; invoked only by the Leader via `scripts/gemini-qa.sh` |

## File ownership map
| Path | Owner | Notes |
|---|---|---|
| `CLAUDE.md`, `GEMINI.md`, `README.md` | Leader | |
| `scripts/**`, `.gitignore` | Leader | incl. `scripts/gemini-qa.sh` |
| `package.json`, lockfile, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `playwright.config.ts`, `vitest.config.ts` | Leader | Teammates request dependency additions |
| `src/contracts/**` | Leader | Shared types + zod schemas. Single source of truth |
| `src/content-loader/**` | Leader | Loads + validates `content/` |
| `src/engine/**` | A01 | Pure TS. No React, no DOM, no WebGL, no `three`. Includes `scenarios/` registry |
| `src/scene/**` | A01 | R3F/Drei components. Exposes `<Workspace>` only via `src/scene/index.ts` |
| `public/assets/models/**` | A01 | GLB part models |
| `src/app/**`, `src/main.tsx`, `index.html` | A02 | Router, shell, providers, entry (L1 placeholders handed over) |
| `src/test-setup.ts`, `src/content-loader/fixtures/**` | Leader | |
| `src/features/**` | A02 | Dashboard, lesson player, presentation, panels |
| `src/ui/**` | A02 | Design-system primitives |
| `src/styles/**` | A02 | Tailwind entry + tokens |
| Feature stores (colocated in `src/features/**`), `src/app/stores/**` | A02 | App/UI/session stores (engine store lives in `src/engine`). No top-level `src/stores/` |
| `content/**` (except below) | A03 | JSON data only |
| `content/catalogs/making-parts.json` (and future `*-parts.json`) | A01 | Geometry params, ports, compatibility |
| `content/catalogs/*.ko.json` | A03 | Kid-facing part names |
| `public/assets/content/**` | A03 | Lesson media `<lab>/<lesson>/` (A02 reviews size budget) |
| `tests/e2e/**`, `docs/qa/**` (except `docs/qa/briefs/`) | A04 (Gemini) | Only paths A04 may write; enforced by the guard in `scripts/gemini-qa.sh`. `docs/qa/runs/` = raw run logs (written by the script) |
| `docs/qa/briefs/**` | Leader | Task briefs for A04 |
| Unit tests | Co-located with the code owner (`*.test.ts` next to source) | |
| `docs/simulation-contract.md` | Leader (A01 drafts edits) | |
| `docs/ui-design-guide.md` | Leader (A02 drafts edits) | |
| `docs/content-schema.md` | Leader (A03 drafts edits) | |
| `docs/making-lab-curriculum.md` | A03 | |
| `docs/change-requests.md` | Leader (teammates append CRs) | |
| other `docs/*.md` | Leader | |
| `docs/stage0-reports/0N-*.md` | Author of each report | Frozen after Stage 0 |

## Public surfaces between owners
| Producer → Consumer | Surface | Defined in |
|---|---|---|
| Leader → all | `src/contracts` types & schemas | `simulation-contract.md`, `content-schema.md` |
| A01 → A02 | `src/scene/index.ts` (`<Workspace>`, hooks), `src/engine/index.ts` (engine factory, commands, selectors) | `simulation-contract.md` §Integration |
| A03 → A01/A02 | `content/**` JSON validated by contracts | `content-schema.md` |
| Leader → A02 | `src/content-loader` (`getLab`, `getLesson`, `listLessons`) | `architecture.md` |

Cross-boundary imports are allowed **only** through these `index.ts` barrels. Enforced by ESLint `no-restricted-imports` from Stage 1.
