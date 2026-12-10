# Brief: stage5-review — Stage 5 Content Expansion

Review Stage 5 against `docs/development-roadmap.md` (Stage 5) and `docs/stage5-brief.md`. Write the report to `docs/qa/stage5-review.md` in the GEMINI.md format. Save screenshots to `docs/qa/stage5-screenshots/`.

## What's new
- **Insect lab** (`content/labs/insect/lab.json`). Capability `specimenObserve`, no part catalog, status draft.
- **One lesson, `insect/insect-body-01`**, in bands g1-2 and g3-4. Steps: intro → observe-ant → observe-spider → explain → quiz → wrap.
- **Procedural 3D specimens (A01)** in `src/scene/specimen/**`, in a lazy `SpecimenWorkspace` that loads no assembly engine.
  - Model src values: `procedural:insect?variant=ant` and `procedural:spider`.
  - Hotspot anchors use `node:<name>`.
  - Framing: focus, presets and reset fit the whole specimen into the free area given by `viewInsets`, leaning toward the focused part.
  - Demo: `#/dev/workspace?specimen=insect|spider`.
- **Player (A02)**: the observe step hosts the specimen. Hotspots are DOM markers at least 56px, numbered.
  - **Reveal:**
    - tap a marker or list item;
    - `S`/`Enter` or the dock eye button toggles all;
    - `V` reveals the next one;
    - `Shift+V` hides all.
  - **Select:** selecting a hotspot focuses the camera on it and highlights it.
  - **Reveal state:** stored per step and survives F5.
  - **Presentation layout:**
    - the hotspot rail is on the left;
    - with no selection, the caption shows the step's prompt, with ‹ › buttons to step through prompts;
    - with a hotspot selected, its detail panel replaces the prompt, and ✕ closes it.
    - `specimen-host` has `data-view-insets`.
  - **Student lock:**
    - the teacher keys S/V and Shift+V and the "모두 보기" button are off;
    - students can still tap to reveal;
    - camera keys Q/E, +/- and 0/C stay on (specimen steps only).
  - **Lab picker:** Making and Insect are enabled; Plant and Animal show "곧 만나요".
  - **Help overlay (Stage 4 carry-over):** it opens at the top, and in presentation it uses two columns.
- **Loader (Leader):**
  - The golden replay covers only labs with the `assembly` capability.
  - New rules: model hotspots require `specimenObserve` or `assembly`; hotspot ids must be unique.
  - The caption check (rule 13) now covers observe prompts and hotspot descriptions.

## Leader pre-check (frozen tree)
`pnpm verify`:
- 374 unit tests passed; content 0/0 (2 labs, 11 lessons).
- e2e: 95 passed, 1 failed. The failure is `stage1-classroom.spec.ts:16`. It expects 3 disabled lab cards and now finds 2, because Insect is enabled.
  - This is an **expected product change**: the Stage 5 brief enables the Insect lab.
  - Update the spec to expect 2 disabled cards (Plant, Animal), with Insect enabled and linking to `#/labs/insect`. Then confirm nothing else regressed.

## Do
1. Run typecheck, lint, test, test:coverage, validate:content and build, and record the results. Check that coverage stays above the gates, and that the specimen code has tests.
2. **Contract no-break (acceptance criterion):**
   - Confirm `src/contracts/**` didn't change in a breaking way. Use a git diff if available; otherwise compare the schemas against `docs/content-schema.md`.
   - Confirm all 10 Making lessons still validate and replay with no content edits.
   - All Stage 1–4 e2e tests must pass, apart from the one expected update above.
3. **Insect lesson play-through:** in both bands, every step, normal and `?present=1`.
   - Hotspot reveal by tap, keys and the dock.
   - Focus and highlight.
   - F5 persistence.
   - The prompt caption and ‹ › buttons.
   - The ✕ on the detail panel.
   - The quiz: g1-2 has 4 items, g3-4 has 5, including an ordering item.
   - Student lock: confirm the rules above.
4. **Science accuracy, visual check of the 3D specimens:**
   - Ant: 3 body parts, 6 legs all on the thorax, 2 elbowed antennae on the head.
   - Spider: 2 body parts, 8 legs on the cephalothorax, no antennae, short pedipalps that don't look like legs.
   - Labels must point at the right part.
   - Compare against `docs/making-lab-curriculum.md` §12.
5. **Framing:** at 1920×1080, 100% and 150%, in presentation, the whole specimen sits in the free area (right of the rail, above the caption or detail, below the phase chip) for:
   - no selection;
   - each hotspot selected;
   - each camera preset.

   It should be large enough to count the legs.
   - **Known trade-off to judge:** at 150% with all labels revealed, the markers cover much of the ant. Rate how severe this is for a teacher.
6. **Readability checklist** (`docs/qa/readability-checklist.md`): run R1–R17 on the insect steps at 100% and 150%, normal and high contrast. Cover:
   - with labels revealed;
   - with a hotspot selected;
   - the prompt caption;
   - the help overlay.

   Extend `stage4-readability.spec.ts`, or add a `stage5-*.spec.ts`.
7. **Graceful fallback:** a model with no WebGL falls back to a media card; an unknown anchor raises `anchorsMissing` and its marker is hidden while it stays in the list. Check with a test or a temporary content copy under `tests/e2e` fixtures only.
8. **Regression:** run the full `pnpm test:e2e` twice.

## Verdict
PASS only if:
- the acceptance criteria are met with evidence;
- there is no breaking contract change;
- there is no blocker or major finding.

Human checks H1–H4 and the FPS gate stay not verified.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
