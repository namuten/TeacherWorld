# Brief: stage5-recheck — verify the stage5-review findings are fixed

`docs/qa/stage5-review.md` found 2 major and 2 minor issues. The owners report them fixed and have added more precision fixes. Verify each one independently. Then run a full regression. Write `docs/qa/stage5-recheck.md` in the GEMINI.md format, and update the screenshots in `docs/qa/stage5-screenshots/`.

## What the owners say changed (verify it; don't trust it)
1. **[major] CameraMenu under the markers (A02).**
   - In presentation, the workspace wrapper is `isolate z-0`, SpecimenHost is `isolate`, and `bottom-stack` is `z-20`.
   - Claimed result: every dock popover and overlay sits above the markers, dots and leaders.
2. **[major] Labels on the wrong part (A01 and A02).**
   - **Callout design:**
     - each hotspot has a 16px non-interactive anchor dot (`hotspot-anchor`) at its exact anchor; the dot goes hollow (`data-hollow`) while its part is highlighted;
     - the numbered button (`hotspot-marker`, ≥ 56px) is placed off the specimen inside the safe area;
     - an SVG leader (`hotspot-leader`) joins the button to the dot.
   - **Placement:** `placeMarkers()` uses A01's projected `useSpecimenScreenRect()` to stay off the body. It adds costs for leaders that graze another part's dot or point toward a nearby part.
   - **A01:** group anchors (antennae, legs, wings, abdomen and others) now resolve their *screen point* to a real part. For example, `node:antennae` resolves to the near antenna's scape instead of the empty centroid. Focus and highlight still cover the whole group.
3. **[minor] 150% coverage (A02).** In presentation at 150%, or whenever the pills can't all sit off the body, non-selected revealed markers are number-only (`data-compact="true"`). The selected marker shows its full pill.
4. **[minor] Demo hash (A01).** `#/dev/workspace?specimen=` is re-read on `hashchange` and `popstate`.

## Leader pre-check (frozen tree)
`pnpm verify` shows 389 unit tests passing and content at 0/0. e2e:
- First full run: 115 passed and 1 failed. The failure is `stage5-insect.spec.ts:709` (Student lock), at an assertion `expected < 15, received 53.4`.
- Running that test alone with `--repeat-each=3` passed 3/3.
- Find out whether this is spec timing or a real product issue. For example, the test may measure a marker position while a camera animation or the callout re-layout is still settling, and the new callout placement moves buttons on purpose.
- If it's timing, or if the assertion is out of date for the callout design, fix the spec under `tests/e2e`. Say what you changed and why. If it's a product bug, report it.

## Do
1. Run typecheck, lint, test, test:coverage, validate:content and build.
2. For each of findings 1–4, gather evidence: specs, screenshots, and a code reference.
   - Update `stage5-insect.spec.ts` wherever the callout design changed what can be observed. For example, check that each displaced marker has a leader ending at its dot, and that no marker covers an overlay.
3. **Label accuracy (visual).** Take screenshots of the ant and the spider at 100% and 150%, in presentation, with everything revealed, in the default view and in the `top` and `side-right` presets.
   - Confirm that every leader and dot points at the named part: 겹눈 on an eye, 더듬이 on an antenna, 다리 on a leg or its base, 배 on the gaster/abdomen, 더듬이다리 on a pedipalp.
   - Confirm that no leader reads as labelling a neighbouring part.
4. Re-run R1–R17 on the insect steps (including the dots and leaders) at 100% and 150%, in normal and high contrast. Leaders and dots are non-text graphics, so R12 requires ≥ 3:1.
5. Regression: run the full `pnpm test:e2e` **twice**, and report any failures in either run.

## Verdict
PASS only if:
- all 4 findings are fixed, with evidence;
- the Stage 5 acceptance criteria are met;
- there is no breaking contract change;
- there is no new blocker or major issue.

H1–H4 and the FPS gate remain not verified.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
