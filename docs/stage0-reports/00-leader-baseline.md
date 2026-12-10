# Stage 0 — Team Leader Baseline (read before writing your report)

Status: binding baseline for Stage 0 analysis. Propose changes in your report; do not silently diverge.

## Repository state
Empty directory at start of Stage 0 (no code, no git). Everything is greenfield.

## Product constraints
- Users: elementary grades 1–5 students; after-school science teachers.
- Teacher-led: the teacher drives the classroom display (PC + projector/large TV). Students interact only when the teacher hands over a tablet or calls them to the board. No student accounts in MVP.
- Devices: PC (mouse) and classroom display primary; tablet (touch) supported.
- No backend in MVP. Static SPA. Persistence = localStorage only (teacher preferences, last lesson position).
- First category: Making Lab (plastic construction kit: beams, plates, connectors, axles, wheels, gears, pulleys, etc.). Plant / Animal / Insect Labs must be representable later without engine rewrites.
- Student-facing text is Korean. Code, identifiers, filenames, technical docs are English.
- Reference sites (backcountry-101.vercel.app lessons; ionloft.com esp-labs) — analyze interaction patterns and learning flow only. Never copy visuals or code.

## Stack (current npm latest, checked 2026-12-08)
react 19.3, typescript 7.0, vite 8.4, three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7, gsap 3.15, @react-three/rapier 2.2 (deferred; only if needed), tailwindcss 4.3, zustand 5.1, zod 4.6, vitest 5.1, @playwright/test 1.65, react-router 8.5.

## Proposed top-level layout and ownership (Leader owns final say)
```
content/                 Science Designer — lesson/part data (JSON), no code
  catalogs/making-parts.json
  labs/making/<lesson-id>.json
src/
  contracts/             Team Leader — shared TS types + zod schemas (single source of truth)
  engine/                3D Engineer — pure TypeScript, NO React / NO three.js scene objects
                         (assembly graph, snap math, commands/undo-redo, validation, simulation step)
  scene/                 3D Engineer — React Three Fiber components (workspace, part meshes, camera, gizmos)
  app/                   Frontend — routes, shell, providers
  features/              Frontend — teacher dashboard, lesson player, presentation mode, panels
  ui/                    Frontend — design system primitives
  stores/                Frontend owns app/UI stores; engine store lives in src/engine
  content-loader/        Team Leader — validates content/ via zod at build/test time
public/assets/models/    3D Engineer — glTF/GLB part models
tests/e2e/               QA
docs/                    Team Leader (teammates own their assigned doc sections)
```

## Hard rules
1. `src/engine` must be importable and unit-testable in Node without a DOM or WebGL.
2. UI never mutates assembly state directly — only via engine commands.
3. Content is data. Lessons reference parts and steps by string IDs; no component imports in content.
4. Shared types live in `src/contracts`. Propose type shapes in your report; the Leader merges them.
5. Stage 0 produces documents only. Do not scaffold the app or install packages.
