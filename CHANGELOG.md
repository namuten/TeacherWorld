# Changelog

All notable changes to SciencePlay Lab. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-12-10

The first release. It is a teacher-led set of 3D science simulations for Korean elementary grades 1–5, delivered as a static web app with no backend.

### Added
- **Classroom foundation (Stage 1)**
  - Lab picker; lesson list with grade filter; lesson overview.
  - A step player for intro, observe, assemble, experiment, explain, quiz and wrap-up steps.
  - Grade-band text (g1-2 / g3-4 / g5-6).
  - Content validated with zod at build time.
- **Assembly engine (Stage 2)**
  - A pure-TypeScript engine with snap ports, undo/redo, goals and a solution playback.
  - An R3F workspace with a parts tray, part toolbar and camera presets.
- **Making content (Stage 3)**
  - A catalog of 21 parts.
  - Simulations: gear train, lever, winch, pulley, rubber-band car and cam-follower.
  - Experiments with trials, records and on-screen visuals.
- **Teacher presentation mode (Stage 4)**
  - Fullscreen 40px captions and an auto-hiding control dock.
  - Hint and solution reveal; remote keys with debounce; blank screen, spotlight and timer.
  - Student lock with PIN or long-press unlock.
  - Camera presets and focus-on-part; auto/low/high 3D quality.
  - Per-lesson resume; font scale and high contrast.
  - A measured readability checklist (R1–R17).
- **Insect lab prototype (Stage 5)**
  - Procedural ant and spider specimens with anatomy covered by unit tests.
  - Hotspot callouts (anchor dot, leader line, button off the body).
  - A prompt caption in presentation.
  - Labs without an assembly catalog are supported, with no contract change.
- **Release tooling (Stage 6)**
  - A three-browser Playwright regression (`pnpm test:e2e:all`).
  - An initial-JS size budget (`pnpm check:size`).
  - A Vercel configuration and a deployment runbook (`docs/deployment.md`).
  - Production serves only published labs and lessons; preview builds can include drafts with `VITE_INCLUDE_DRAFTS=true`.
- **Hardening (Stage 6)**
  - WebGL context loss shows an overlay and recovers when the context is restored.
  - On touch screens, a second finger starts a pinch zoom even when the first finger is on a part.
  - When the OS cancels a touch (for example, palm rejection), the part drag is dropped.
  - Each Esc closes exactly one layer, even around fullscreen transitions in Chromium, WebKit and Firefox.
  - Leaving fullscreen exits presentation the same way Esc does.

### Content
- **Published in this release (production): 4 lessons.**
  - Making Lab: stable-tower-01, seesaw-01, gear-spinner-01. Insect Lab: insect-body-01.
  - The owner approved them on 2026-12-10, using the §13 release-readiness table.
  - The other 7 Making lessons ship as drafts. Production hides them, and preview builds show them.
- **Making Lab: 10 lessons.**
  - The lessons: stable-tower-01, rolling-car-01, seesaw-01, strong-bridge-01, gear-spinner-01, crank-winch-01, gear-car-01, pulley-crane-01, rubber-car-01, cam-toy-01.
  - Each runs intro → observe → build → experiment → explain → quiz → wrap-up.
  - Each has Korean text per grade band (1–2 / 3–4 / 5–6), misconceptions and teacher notes.
- **Insect Lab prototype: insect/insect-body-01** (bands 1–2 / 3–4).
  - Procedural ant and spider specimens, with hotspots the teacher can reveal.
  - It uses the same schema as the Making Lab, without the assembly engine.
- **Simulated expected values match the engine scenario fixtures.**
  - This covers gear ratio and direction, lever tilt, winch force and turns, pulley force, rope and direction, cam travel, and frame rigidity and load.
  - A golden replay test checks this for every lesson and grade band.
- **Part names and concepts.** Korean names for the 0.3.0 Making part catalog, and 19 concepts.
- **Presentation captions.**
  - The limit is ≤ 3 lines at 32 characters per line, and the loader warns when a caption goes over.
  - Content is written to 24 characters per line so it still fits at the 150% font scale.
- **Docs.**
  - The Making Lab curriculum, with a science accuracy checklist per lesson (§11–12).
  - A release-readiness table (§13).
  - A Korean teacher quick-start: `docs/teacher-guide.ko.md`.

### Known limitations
- The FPS target (≥ 50 fps on an integrated-GPU laptop, ≥ 30 fps on a tablet) has not been measured on reference hardware yet.
- The human readability checks H1–H4 (65" display at 6 m, projector, remote) are pending.
- Curriculum standard codes are not yet verified against the NCIC source. Kit-measured values (🧪) and photos are pending.
