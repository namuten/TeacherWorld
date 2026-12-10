# QA Report — stage5-recheck
Verdict: PASS
Scope: Independent re-verification of all 4 findings (2 major, 2 minor) from `docs/qa/stage5-review.md`, root-cause investigation of the Leader pre-check `stage5-insect.spec.ts:709` failure, visual label-accuracy audit across ant and spider at 100% and 150% in default/`top`/`side-right` presets, updated R1–R17 readability checks including non-text contrast (≥ 3:1) on callout dots and SVG leaders, updated screenshots in `docs/qa/stage5-screenshots/`, and two full Stage 1–5 Playwright regression runs.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — initial and after final `tests/e2e/stage5-insect.spec.ts` edits) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — 0 errors, 0 warnings, initial and after final spec edits) |
| `pnpm validate:content` | PASS (`content: 16 files, 2 labs, 11 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (45 test files, 389 tests passed in 8.12s) |
| `pnpm test:coverage` | PASS (45 test files, 389 tests passed in 13.57s; overall Lines 86.29%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97% — all above 90% gate; `src/scene/specimen` 75.16% lines: `specimen-geometry.ts` 100%, `specimen-src.ts` 96.42%, `specimen-anchors.ts` 90.98%, `SpecimenWorkspace.tsx` 41.91%; `hotspots.ts` 97.34%, `HotspotPanel.tsx` 100%) |
| `pnpm build` | PASS (`vite build`, 3110 modules in 824ms; `SpecimenWorkspace-CcqS53kv.js` 15.47 kB / 6.62 kB gz is a separate lazy chunk importing no `engine` or `Workspace` chunk; initial core JS `index` 51.23 + `vendor-react` 101.57 + `vendor-zod` 26.99 + `rolldown-runtime` 0.44 = **180.23 kB gz**, excluding lazy 3D/route chunks) |
| `git diff --stat -- src/contracts/` | PASS (0 Stage 5 changes; only the 3 documented Stage 2 additive optional-field diffs remain) |
| `pnpm exec playwright test tests/e2e/stage5-insect.spec.ts` | PASS (**21 passed / 21** in 40.1s after updating spec for callouts, R12 dots/leaders, live hashchange, and Student lock settle check) |
| `pnpm test:e2e` (Run 1 of 2) | PASS (**117 passed / 117** in 2.9m — Stage 1–4 regression 96/96 PASS; Stage 5 21/21 PASS; 0 failures) |
| `pnpm test:e2e` (Run 2 of 2) | PASS (**117 passed / 117** in 2.8m — Stage 1–4 regression 96/96 PASS; Stage 5 21/21 PASS; 0 failures) |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Additional Making lessons (target total ≥ 10) | **met** | 10 Making lessons in `content/labs/making/` validate with `0 error(s), 0 warning(s)` and pass `golden-replay.test.ts` plus all Stage 1–4 Playwright tests (96/96 twice). |
| One Plant/Animal/Insect lesson prototype runs on the same engine/schema with no breaking contract change | **met** | Zero breaking contract changes (`src/contracts/**` untouched in Stage 5). `insect/insect-body-01` runs end-to-end across `g1-2` and `g3-4` in normal and `?present=1` modes on lazy `SpecimenWorkspace` with no assembly engine loaded; all 4 `stage5-review` findings are verified fixed below. |
| Insect lesson play-through (`g1-2` & `g3-4`, normal & `?present=1`, hotspots, F5 persistence, prompt nav, quiz, student lock, help overlay) | **met** | Verified in `tests/e2e/stage5-insect.spec.ts` (21/21 pass in both full runs): all 6 steps render cleanly with 0 `pageerror`s and no `parts-tray`; callout dots (`data-hollow` when highlighted), leaders, and ≥ 56px numbered markers match geometry invariants; prompt nav, `✕` close, F5 persistence, quiz bands (4 vs 5 items), student lock, and 2-column top-scrolled `HelpOverlay` all pass. |
| Science accuracy & visual label accuracy (`docs/making-lab-curriculum.md` §12) | **met** | Visual inspection of all 12 all-revealed presentation views (ant & spider × 100% & 150% × default `side-left`, `top`, `side-right`) plus focus shots confirms every anchor dot and leader points at the named anatomical part (`겹눈` on eye, `더듬이` on antenna scape, `다리` on middle leg femur/base, `배` on gaster/opisthosoma, `더듬이다리` on pedipalp) with no label reading as an unrelated part. |
| Framing at 1920×1080 (100% & 150%, `?present=1`) | **met** | `specimen-host` computes live `data-view-insets`; all callout markers stay inside the safe bounds (zero overlap with rail, phase chip, caption, detail, or dock) and off the specimen silhouette at both 100% and 150% (compact number-only pills at 150% keep all 6 ant legs and all 8 spider legs + pedipalps uncovered). |
| Readability checklist R1–R17 (100% & 150%, normal & high contrast, incl. dots & leaders) | **met** | Verified in `tests/e2e/stage5-insect.spec.ts` across all 6 insect steps (prompt, all-revealed, selected detail, help overlay) at 100% and 150% in normal and high contrast. Non-text graphics check confirms R12 ≥ 3:1 for every `hotspot-leader` (white halo vs dark specimen, `stroke-accent` `#1d5bc9`/`#0f3f96` vs halo and `#e7ebf1` canvas) and every `hotspot-anchor` (`rgb(20, 23, 28)` outer ring vs `#e7ebf1` and white border, white border vs specimen, solid fill vs border). Human checks H1–H4 remain not verified. |
| Graceful fallback (no WebGL & `anchorsMissing`) | **met** | Verified in `tests/e2e/stage5-insect.spec.ts`: no-WebGL renders `specimen-fallback` with Korean `alt` text and working `hotspot-list`; unknown anchor hides both its `hotspot-marker` and `hotspot-anchor` (5 on canvas) while keeping all 6 hotspots revealable in `hotspot-list` with 0 `pageerror`s. |
| Stage 1–5 regression (2 full `pnpm test:e2e` runs) | **met** | 117/117 PASS in Run 1 (2.9m) and 117/117 PASS in Run 2 (2.8m) — 0 failures, 0 flakes. |

### Verification of `stage5-review` findings (4 / 4 fixed)
| # | Original finding | Owner | Status | Verification evidence |
|---|---|---|---|---|
| 1 | [major] `CameraMenu` under hotspot markers | A02 | **FIXED** | Code: `PlayerPage.tsx:447` wraps workspace in `isolate z-0`, `SpecimenHost.tsx:158` adds `isolate`, and `PlayerPage.tsx:470` sets `bottom-stack` to `z-20`. E2E: `assertCameraMenuOnTop()` verifies via `document.elementFromPoint()` that every button inside `camera-menu` is topmost and clickable on all 6 presets at 100% and 150% (including on `top` with all labels revealed). Visual: `docs/qa/stage5-screenshots/ant-present-150-camera-menu-overlap.png` shows `CameraMenu` cleanly above marker `1` and leader `4`. |
| 2 | [major] Displaced labels on wrong part without leaders | A01, A02 | **FIXED** | Code: `SpecimenHost.tsx:252-317` renders 16px (`1rem`) non-interactive `hotspot-anchor` dots (`data-hollow` while highlighted), `hotspot-leader` SVG lines (6px white halo + 3px `stroke-accent`), and ≥ 56px `hotspot-marker` buttons placed off-specimen by `placeMarkers()` (`hotspots.ts:179-239`) using `useSpecimenScreenRect()` plus grazing/neighbour penalties. `specimen-anchors.ts:61-85` + `specimen-geometry.ts:56,138,175,202,217,262` resolve group anchors (`antennae`, `legs`, `wings`, `abdomen`, `eyes`, `pedipalps`) to a real camera-near mesh (`LABEL_PART`/`LABEL_CANDIDATES`) while keeping full-group focus/highlight. E2E: `assertCalloutGeometry()` checks every displaced marker's leader endpoints (≤ 3px of anchor center, circle perimeter), zero marker-marker/marker-dot/marker-overlay overlap, and hollow-dot toggling. Visual: verified in all 12 all-revealed views (`ant-present-{100,150}-all-revealed{,-top,-side-right}.png`, `spider-present-{100,150}-all-revealed{,-top,-side-right}.png`) and focus shots (`ant-present-100-focus-{eyes,antennae,legs,thorax}.png`, `spider-present-{100,150}-focus-pedipalps.png`). |
| 3 | [minor] 150% revealed labels obscure specimen | A02 | **FIXED** | Code: `SpecimenHost.tsx:240-246,286,299` forces compact mode (`data-compact="true"`, number-only) for non-selected revealed markers in presentation at ≥ 150% (`rem >= 24`) or whenever full pills would overlap the specimen; selected marker renders `data-compact="false"` with its full `hotspot-label` pill. E2E: verified `data-compact="true"` on 6/6 (ant) and 4/4 (spider) when all revealed with no selection, switching to 1 full pill + 5/3 compact when selecting any hotspot. Visual: `ant-present-150-all-revealed.png`, `ant-present-150-focus-head.png`, `spider-present-150-all-revealed.png`, `spider-present-150-focus-pedipalps.png` keep the entire specimen silhouette uncovered. |
| 4 | [minor] Demo `#/dev/workspace?specimen=` ignores hash updates | A01 | **FIXED** | Code: `src/scene/WorkspaceDemo.tsx:60-75` listens to `hashchange` and `popstate` and keys `<SpecimenDemo>` by `kind:variant:present`. E2E: new test `Dev demo route updates live on hashchange without reload (QA S5 #4)` confirms `insect` → `spider` → `insect` switches `data-specimen` and logs `ready` while preserving a `window.__noReloadMarker` sentinel. |

### Leader pre-check investigation (`stage5-insect.spec.ts:709`, Student lock `expected < 15, received 53.4`)
- **Classification:** Spec timing + out-of-date callout target (not a product bug).
- **Evidence:** On the first recheck run, polling `hotspot-anchor` immediately after `Digit0` reproduced the exact ~52px delta (`52.09px`), while the failure screenshot confirmed the ant had actually returned cleanly to `side-left`. Two factors combined in the old spec:
  1. Immediately before measuring `initM0`, the test closed `HotspotDetail` (focused on `"머리"`) and pressed `Digit0` with only a fixed 300ms wait. Under 6-worker parallel SwiftShader load, `initM0` was sampled before `Digit0`'s reset frame rendered — capturing the head-focused position (~52–53px away from `side-left`) — so after `Q`/`Q` + `E`/`E` returned to `side-left`, the delta against the stale baseline was `53.4px`.
  2. The old spec measured `hotspot-marker` (now quantized by `placeMarkers()` onto discrete 8-direction × `33.6px` callout slots) instead of `hotspot-anchor` (the exact projected 3D anchor dot).
- **Spec fix applied (`tests/e2e/stage5-insect.spec.ts`):** Switched camera-motion measurements to `hotspot-anchor`, recorded `focusedA0` before `Digit0`, waited via `expect.poll` for `Digit0` to shift the anchor `> 20px` off the focused position before capturing `initA0`/`initA2`, and used `expect.poll` for `Q`/`E` (`< 5px` return), `+/-`, `0` (`< 10px`), and `C` (`< 5px`). Passed 3/3 subsequent runs (targeted + both full 6-worker `pnpm test:e2e` runs).

### Visual label-accuracy audit (`docs/qa/stage5-screenshots/`)
- **Ant 100% (all revealed):**
  - `ant-present-100-all-revealed.png` (default `side-left`): `1 머리`→head, `2 가슴`→thorax, `3 배`→gaster, `4 더듬이`→near antenna scape, `5 겹눈`→compound eye, `6 다리`→middle leg base. Zero crossings, zero body overlap.
  - `ant-present-100-all-revealed-top.png` (`top`): all 6 dots sit on their exact parts (`2 가슴` pill extends left cleanly, `6 다리` on right middle leg femur, `4 더듬이` on antenna base, `5 겹눈` on eye). Zero crossings.
  - `ant-present-100-all-revealed-side-right.png` (`side-right`): all 6 dots and leaders accurately target head, thorax, gaster, antenna scape, eye, and middle leg base.
  - High contrast (`ant-present-100-high-contrast.png`) & focus shots (`ant-present-100-focus-{head,thorax,abdomen,antennae,eyes,legs}.png`): hollow anchor dots leave highlighted small parts (`겹눈`, `더듬이`) completely visible; dark high-contrast accent (`#0f3f96`) and 2px borders are crisp.
- **Spider 100% (all revealed):**
  - `spider-present-100-all-revealed.png` (`side-left`), `spider-present-100-all-revealed-top.png` (`top`), `spider-present-100-all-revealed-side-right.png` (`side-right`): `1 머리가슴`→cephalothorax, `2 배`→abdomen, `3 다리`→2nd leg femur, `4 더듬이다리`→pedipalp. All 8 legs, 8 simple eyes, and thin pedipalps are clear and unobstructed; hollow dot in `spider-present-100-focus-pedipalps.png` keeps the highlighted pedipalp clearly visible.
- **Ant & Spider 150% (all revealed):**
  - `ant-present-150-all-revealed.png`, `ant-present-150-all-revealed-side-right.png`, `spider-present-150-all-revealed.png`, `spider-present-150-all-revealed-top.png`: compact number-only buttons sit off the body with zero crossings and exact anchor dots.
  - `ant-present-150-all-revealed-top.png`, `spider-present-150-all-revealed-side-right.png`, and tight 150% `HotspotDetail` focus shots (`ant-present-150-focus-head.png`, `spider-present-150-focus-pedipalps.png`): see minor polish finding below.

## Findings (most severe first)

### [minor] Occasional leader-to-leader crossing and tight-space upward leg leader at 150% scale
- Where: `src/features/lesson-player/hotspots.ts:206-220`
- Evidence:
  - In `docs/qa/stage5-screenshots/ant-present-150-all-revealed-top.png` (150%, `top`), leader `6` (`다리`) goes upward past the abdomen and crosses leader `3` (`배`); in `spider-present-150-all-revealed-side-right.png` and `spider-present-150-focus-pedipalps.png` (150%), two non-selected leaders cross each other in empty space above the body.
  - In `docs/qa/stage5-screenshots/ant-present-150-focus-head.png` (150% with tall `HotspotDetail` reducing space below the ant), button `6` (`다리`) moves above the thorax and its leader runs vertically across the thorax anchor dot (`2`), because `towardNeighbour` (`1500`) costs less than `onSpecimen` (`3000+`) while `grazes` skips pairs within `NEAR_DOT * 0.8` (24px).
- Expected vs actual: Leaders ideally avoid intersecting other leaders or crossing over a stacked neighbour dot even when 150% `HotspotDetail` narrows the bottom margin. Non-blocking: every anchor dot sits on the correct part, the selected/highlighted part (`1 머리` / `6 다리` / `4 더듬이다리`) is unmistakable in gold with a hollow dot, and all 100% views have zero crossings.
- Suggested owner: A02

## Not verified
- **Human readability checks H1–H4** (`docs/qa/readability-checklist.md`): viewing from 6 m on a real 65" display, 3D parts at 6 m, classroom projector washout, and a physical presenter remote clicker.
- **Stage 2 FPS performance gate**: ≥ 50 fps on reference integrated-GPU laptop and ≥ 30 fps on reference tablet (only SwiftShader software WebGL available in headless Chromium).
- **2022 개정 교육과정 `standardCode` verification**: `insect/insect-body-01` curriculum links remain marked `"성취기준 코드 미확인 — NCIC 원문 확인 필요"` pending teacher reviewer check against official NCIC text.
- **Real-specimen classroom pilot**: optional live ant/spider observation notes (`status: "draft"`).
- **Cross-browser / physical tablet compatibility** (WebKit, Firefox, Windows Chrome/Edge, iPad Safari, Android Chrome): scheduled for Stage 6.
