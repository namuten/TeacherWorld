# SciencePlay Lab — Project Overview

Project: TeacherWorld · Product: **SciencePlay Lab** · Status: Stage 0 (architecture & contracts)

## What it is
An interactive science platform that pairs **physical science kits** with **3D simulations**. A teacher runs the lesson on a classroom display; students observe, assemble, experiment and explain scientific principles. The digital layer mirrors and extends the physical kit — it does not replace hands-on building.

## Users
| User | Role | Primary device |
|---|---|---|
| After-school science teacher | Drives the lesson, controls pacing, reveals hints/solutions | PC + projector / classroom TV |
| Elementary students, grades 1–5 | Watch, answer, come to the board or use a handed-over tablet | Classroom display, tablet (touch) |

No student accounts, no backend, no personal data in the MVP.

## Content categories
| Category | Korean | MVP |
|---|---|---|
| Making Lab | 만들기 실험실 | **Yes — only category in MVP** |
| Plant Lab | 식물 실험실 | Later (Stage 5+) |
| Animal Lab | 동물 실험실 | Later |
| Insect Lab | 곤충 실험실 | Later |

## Product principles
1. **Teacher-led first.** Every screen must be operable by one teacher with a mouse, keyboard or presenter remote, readable from the back of a classroom.
2. **3D-first.** The 3D workspace is the main stage; text panels support it.
3. **Data-driven content.** Lessons are JSON data validated by schema; adding a lesson requires no code.
4. **Reusable engine.** The assembly/simulation engine is UI-independent and category-agnostic.
5. **Scientifically accurate, age-appropriate.** Grade-differentiated explanations, explicit misconception handling.
6. **Static and offline-friendly.** Static SPA, works on school networks with no login.

## References
Interaction patterns and learning flow were analysed from backcountry-101.vercel.app and ionloft.com/esp-labs. No visual design or code is reused. Findings: `docs/stage0-reports/02-frontend-report.md`.

## Document map
| Doc | Purpose | Owner |
|---|---|---|
| `architecture.md` | System architecture, tech decisions, integration rules | Leader |
| `agent-responsibilities.md` | Who owns what | Leader |
| `agent-team-contract.md` | How the team works together | Leader |
| `simulation-contract.md` | Engine & simulation interfaces | Leader (drafted by Agent 01) |
| `content-schema.md` | Content data model | Leader (drafted by Agent 03) |
| `making-lab-curriculum.md` | Making Lab lessons | Agent 03 |
| `ui-design-guide.md` | UX, screens, tokens | Leader (drafted by Agent 02) |
| `development-roadmap.md` | Stages 0–6 with acceptance criteria | Leader |
| `stage0-contract.md` | Stage 0 decisions + Stage 1 task list | Leader |
| `stage0-reports/` | Raw teammate reports (historical record) | Each author |
| `qa/` | A04 (Gemini) QA reports; `qa/briefs/` by Leader | A04 / Leader |
