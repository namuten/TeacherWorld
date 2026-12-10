# Stage 5 Brief: Content Expansion (all teammates)

The product owner approved this stage on 2026-12-09. Stage 4 passed QA in `docs/qa/stage4-recheck.md`. Two things are still open from earlier stages:
- the owner's FPS measurement on reference hardware (Stage 2);
- the owner's human readability checks H1–H4 (Stage 4).

**Branch.** After the owner commits Stages 1–4, work continues on `feature/stage-5-content-expansion`.

**Acceptance criteria.** These come from `docs/development-roadmap.md`, Stage 5:
- **Additional Making lessons, with a target total of at least 10.** This is already met: 10 lessons were authored in Stage 3. No new Making lesson is required.
- **One Plant, Animal or Insect lesson prototype runs on the same engine and schema with no breaking contract change.** A documented, approved change is the only exception.

All earlier rules still apply. These include ownership, Change Requests, barrels, no commit or push, the §6 report format, the coverage gate and the readability checklist for presentation.

## Decisions taken at kickoff (Leader)
- **Domain: Insect, as the default.** `docs/content-schema.md` §10 already sketches `insect/insect-body-01`:
  - capability `specimenObserve`;
  - no part catalog;
  - an `observe` step with a `model` subject and hotspots.

  The 2022 grade 3–4 science curriculum covers insect bodies and life cycles. A03 may propose Plant or Animal instead within the first report, with a reason. Otherwise we stay with Insect.
- **No licensed photos or GLB files yet.** The prototype specimen is **procedural**. A01 renders it from parameters: head, thorax and abdomen, 6 legs on the thorax, 2 antennae, and optional wings. The rendering lives in the scene layer. `MediaRef.kind = "model"` must still work for a future GLB. A procedural specimen is chosen through a `src` scheme or an id, which A01 proposes. If that needs a contract change, A01 raises a CR.
- **The "no breaking change" rule is the test.** Every Stage 1–4 test must stay green, and every Making lesson must stay valid, with no edits. New contract fields must be optional and additive, each with a CR in `docs/change-requests.md`.
- **Hotspots** are teacher-revealable labels on the 3D specimen. They need:
  - keyboard and remote access;
  - readable text in presentation, which means the readability checklist applies;
  - correct behaviour in student-lock mode.
- **Comparison.** The prototype should let students tell an insect from a non-insect. The schema example uses a spider. That can be a second procedural specimen, with 2 body parts and 8 legs, or a quiz only. A03 decides.
- **Lab picker** shows two labs: Making and Insect. The Insect lab stays `status: "draft"`, the same as Making.

## Tasks

| ID | Owner | Task | Done when |
|---|---|---|---|
| L9 | Leader | CR triage; content-loader and compile for a lab without assembly (no catalog, no golden assembly replay; other rules apply); docs | Loader tests cover a non-assembly lab; `validate:content` is 0/0 with both labs |
| A01-11 | A01 | Procedural specimen rendering (insect, plus spider if A03 wants it), with hotspot anchors and a camera framing a specimen (presets and focus on a hotspot), in a `specimenObserve` workspace that loads no assembly engine UI | Unit tests; demo route; no FPS regression |
| A02-11 | A02 | The player for a non-assembly lab: the observe step with a model and hotspots (reveal by click, key and teacher control), lab picker with 2 labs, presentation readability for hotspot labels. **First:** the Stage 4 carry-over minor, where `?` HelpOverlay opens scrolled to the bottom in presentation | Unit tests; every step of the insect lesson renders (the all-lessons test picks it up); the help overlay opens at the top |
| A03-7 | A03 | Insect lab and the `insect-body-01` lesson in all bands it targets: content, misconceptions (e.g. spider-is-insect), quiz and hotspot texts, plus an accuracy checklist entry and curriculum notes | `validate:content` 0/0; accuracy checklist done; captions within the loader limit |
| A04-5 | A04 (Gemini) | Stage 5 QA: insect lesson play-through, hotspots in normal and presentation modes, readability, a full regression of all Making lessons, and the contract no-break check | `docs/qa/stage5-review.md` |

## Integration order
1. **A03** sends a short lesson outline: steps, bands, the specimens and hotspots needed, and any domain change. **A01** sends the specimen design: params, hotspot anchor ids, the `src` scheme, and whether a CR is needed. Send both before writing code.
2. **The Leader** confirms the scope and the CRs. A01 and A03 agree the hotspot ids, which act as the contract between specimen and content.
3. **A02** fixes the help overlay first, then builds the observe and hotspot player against A01's API.
4. **The Leader** runs `pnpm verify` and `test:coverage`, freezes the code, and runs A04 QA.
