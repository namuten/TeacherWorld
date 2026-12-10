# QA Report — stage5-review
Verdict: FAIL
Scope: Independent verification of Stage 5 (Content Expansion — Insect Lab prototype `insect/insect-body-01`, procedural 3D specimens, hotspot observe player, Stage 4 HelpOverlay carry-over, contract no-break check, readability R1–R17, graceful fallbacks, and full Stage 1–5 Playwright regression) against `docs/development-roadmap.md` (Stage 5), `docs/stage5-brief.md`, `docs/making-lab-curriculum.md` §12, and `docs/qa/readability-checklist.md`. Updated `tests/e2e/stage1-classroom.spec.ts` for the enabled Insect lab, added `tests/e2e/stage5-insect.spec.ts`, and saved 50 screenshots under `docs/qa/stage5-screenshots/`.

## Checks run
| Command | Result |
|---|---|
| `pnpm typecheck` | PASS (`tsc --noEmit -p tsconfig.json`, exit 0 — verified before and after e2e edits) |
| `pnpm lint` | PASS (`eslint .`, exit 0 — 0 errors, 0 warnings, verified after e2e edits) |
| `pnpm validate:content` | PASS (`content: 16 files, 2 labs, 11 lessons, 1 catalogs — 0 error(s), 0 warning(s)`) |
| `pnpm test` | PASS (44 test files, 374 tests passed in 8.22s) |
| `pnpm test:coverage` | PASS (44 files, 374 tests passed in 16.39s; overall Lines 85.96%; `src/engine` 99.75%, `src/engine/assembly` 99.64%, `src/engine/sim` 98.97% — all above the 90% gate; `src/scene/specimen` 69.6% lines: `specimen-geometry.ts` 100%, `specimen-src.ts` 96.42%, `specimen-anchors.ts` 86.41%, `SpecimenWorkspace.tsx` 42.59%; `hotspots.ts` 100%, `HotspotPanel.tsx` 100%) |
| `pnpm build` | PASS (`vite build`, 3109 modules in 1.98s; `SpecimenWorkspace-Ca6VfE4i.js` 14.13 kB / 6.12 kB gz is a separate lazy chunk and imports no `engine` or `Workspace` chunk; initial core JS `index` 51.24 + `vendor-react` 101.57 + `vendor-zod` 26.99 + `rolldown-runtime` 0.44 = **180.24 kB gz**, excluding lazy 3D/route chunks) |
| `git diff -- src/contracts/` | PASS (0 Stage 5 changes; all 3 files in the Stage 1→current diff are documented Stage 2 additive optional fields: CR-1 `through?`, CR-5 `orient?`/`axialOffset?`, CR-6 `simOutput?`, all matching `docs/content-schema.md`) |
| `pnpm test:e2e` (Run 1 of 2) | FAIL (**115 passed, 1 failed** in 2.8m — Stage 1–4 regression 96/96 PASS; Stage 5 19/20 PASS; only failure is Finding #1: `CameraMenu` `"왼쪽"` button click intercepted by `hotspot-marker` 4 at 150% scale) |
| `pnpm test:e2e` (Run 2 of 2) | FAIL (**115 passed, 1 failed** in 2.8m — identical deterministic result; Stage 1–4 96/96 PASS; same single failure on Finding #1) |

## Acceptance criteria
| Criterion | Status (met/unmet/not verifiable) | Evidence |
|---|---|---|
| Additional Making lessons (target total ≥ 10) | **met** | 10 Making lessons remain in `content/labs/making/` (untouched in Stage 5), all validate (`0 error(s), 0 warning(s)`) and pass `golden-replay.test.ts` and `stage3-lessons.spec.ts`. |
| One Plant/Animal/Insect lesson prototype runs on the same engine/schema with no breaking contract change | **unmet** (2 major UI/label findings) | Zero breaking contract changes (`src/contracts/**` untouched in Stage 5; all 10 Making lessons and 96/96 Stage 1–4 e2e tests pass after updating `stage1-classroom.spec.ts:13-20` for 2 enabled labs). `insect/insect-body-01` runs end-to-end in `g1-2` and `g3-4`, normal and `?present=1`, with lazy `SpecimenWorkspace` loading no assembly engine. Blocked by two major presentation bugs on the specimen observe steps: `CameraMenu` click interception by hotspot markers (#1) and displaced hotspot labels landing on the wrong body part (#2). |
| Insect lesson play-through (`g1-2` & `g3-4`, normal & `?present=1`, hotspots, F5 persistence, prompt nav, quiz, student lock, help overlay) | **met** | Verified in `tests/e2e/stage5-insect.spec.ts` (all play-through, hotspot, student lock, and HelpOverlay tests pass): all 6 steps render with 0 `pageerror`s and no `parts-tray`; tap on marker/list, `S`/`Enter`, `V`, `Shift+V`, and dock eye toggle reveals; selecting focuses & highlights; `✕` closes detail and restores prompt caption (`1/3`–`3/3` with `‹`/`›`); per-step reveal state survives F5 without leaking from `observe-ant` to `observe-spider`; quiz resolves to 4 items in `g1-2` and 5 items in `g3-4` (including ordering `"머리부터 꼬리 쪽으로 순서대로 놓아 보세요."`); student lock disables `S`/`V`/`Shift+V`/`Enter` and `"이름표 모두 보기"` while allowing tap reveal and keeping camera keys `Q`/`E`, `+/-`, `0`/`C` active; HelpOverlay (`?`) opens at `scrollTop === 0` in 2 columns at 100% and 150% (`help-overlay-present-100.png`, `help-overlay-present-150.png`). |
| Science accuracy & visual check of 3D specimens (`docs/making-lab-curriculum.md` §12) | **unmet** (geometry/text met; label pointing unmet) | Clean specimen views (`demo-insect-*-clean.png`, `demo-spider-*-clean.png`) confirm accurate anatomy: ant has 3 body parts (head, thorax, petiole+abdomen), 6 legs all attached to thorax, 2 elbowed antennae on head, 2 compound eyes, no wings; spider has 2 body parts (cephalothorax, abdomen), 8 legs on cephalothorax, 8 simple eyes, no antennae, short thin pedipalps distinct from legs, and spinnerets. Korean student text uses 해요체 throughout, matches grade differentiation (`g1-2` `"눈"` vs `g3-4` `"겹눈"`, `g3-4` thorax attachment), addresses all 4 misconceptions, and marks unverified curriculum codes honestly. **However**, revealed DOM labels do not reliably point at the right part (Finding #2: `"5 겹눈"` lands on the ant's front leg in default `side-left`). |
| Framing at 1920×1080 (100% & 150%, `?present=1`) | **met** (with minor 150% trade-off noted) | `specimen-host` sets `data-view-insets` (`top,right,bottom,left`). Visual check of `ant-present-{100,150}-*.png` and `spider-present-{100,150}-*.png` confirms the whole ant and whole spider sit cleanly in the free area (right of hotspot rail, above caption/detail/dock, below phase chip) for no selection, each focused hotspot, and every camera preset, and are large enough to count legs when labels are hidden. See Finding #3 for the 150% all-labels-revealed trade-off rating. |
| Readability checklist R1–R17 (100% & 150%, normal & high contrast) | **met** | Verified in `tests/e2e/stage5-insect.spec.ts` across all 6 insect steps, prompt caption, all-revealed labels, selected `HotspotDetail`, and `HelpOverlay` at 100% and 150% in both normal and high-contrast modes (R1–R17 all pass; R15 focus ring passed 5/5 repeats after a 50 ms frame settle). Human checks H1–H4 stay not verified. |
| Graceful fallback (no WebGL & `anchorsMissing`) | **met** | Verified in `tests/e2e/stage5-insect.spec.ts`: with `HTMLCanvasElement.prototype.getContext = () => null`, `specimen-fallback` renders the media card with Korean `alt` text (`"개미 3D 모형..."`) and `hotspot-list` remains functional; patching `"node:eyes"` to `"node:unknown-qa-anchor"` triggers `anchorsMissing`, hides the missing marker (5 markers on canvas), and keeps all 6 items revealable in `hotspot-list` with 0 `pageerror`s. |
| Stage 1–4 regression (2 full `pnpm test:e2e` runs) | **met** (for Stage 1–4) | 96/96 Stage 1–4 tests pass identically in both full `pnpm test:e2e` runs (including updated `stage1-classroom.spec.ts`). |

## Findings (most severe first)

### [major] Presentation `CameraMenu` renders behind specimen hotspot markers and becomes unclickable
- Where: `src/features/lesson-player/PlayerPage.tsx:470`, `src/features/lesson-player/TeacherControlBar.tsx:19`, `src/features/lesson-player/CameraMenu.tsx:33`, `src/features/lesson-player/SpecimenHost.tsx:240`
- Evidence:
  - Both full `pnpm test:e2e` runs failed deterministically on `tests/e2e/stage5-insect.spec.ts:950` (`Presentation framing at 1920×1080 (150%): Ant`): after switching to `"위"` (`top`) and opening `CameraMenu`, clicking `"왼쪽"` timed out with Playwright reporting: `<span aria-hidden="true" ...>4</span> from <div class="absolute inset-0">…</div> subtree intercepts pointer events`.
  - Visual proof in `docs/qa/stage5-screenshots/ant-present-150-camera-menu-overlap.png`: marker `4` floats directly on top of the `"왼쪽"` button inside `CameraMenu`, and marker `1` overlaps the popover's top border.
  - Root cause: `bottom-stack` (`PlayerPage.tsx:470`) has no `z-index`, while `TeacherControlBar.tsx:19` uses `backdrop-blur`, establishing a stacking context at `z-index: auto` that traps `CameraMenu` (`z-20`) underneath `SpecimenHost`'s `hotspot-marker` buttons (`z-10` in the root stacking context).
- Expected vs actual: `CameraMenu` popover floats above all 3D canvas markers so every camera preset button is visible and clickable; actual markers render over the popover and block clicks.
- Suggested owner: A02 (e.g., elevate `bottom-stack` to `z-20` or isolate the workspace wrapper at `z-0`).

### [major] Revealed hotspot labels drift onto unrelated body parts without leader lines (e.g., `"5 겹눈"` on the ant's front leg)
- Where: `src/features/lesson-player/hotspots.ts:111-129`, `src/features/lesson-player/SpecimenHost.tsx:200-261`
- Evidence:
  - `docs/qa/stage5-screenshots/ant-present-100-all-revealed.png`, `ant-present-100-high-contrast.png`, and `ant-present-100-focus-legs.png` (1920×1080, 100%, default `side-left` view with labels revealed): `"5 겹눈"` (compound eyes) is displaced downward past `"1 머리"` and `"2 가슴"` so it sits directly on top of the ant's front leg, level with `"6 다리"`, with no leader line pointing to the eye.
  - `docs/qa/stage5-screenshots/ant-present-150-preset-top.png` (150%, `top` view): markers `5` (eyes) and `6` (legs) stack vertically *above/behind the abdomen* (`3 배`), far from the head and legs.
  - `docs/qa/stage5-screenshots/spider-present-100-focus-pedipalps.png` and `spider-present-150-focus-pedipalps.png`: the highlighted pedipalps are almost completely hidden under the `"1 머리가슴"` pill while `"4 더듬이다리"` floats above the cephalothorax.
  - Root cause: `placeMarkers()` resolves overlaps purely vertically (`[y0 + d, y0 - d]`, preferring downward displacement first) with no SVG leader line connecting a displaced marker back to its 3D anchor and no left/right pill flipping.
- Expected vs actual: Brief §4 requires "Labels must point at the right part." Elementary students viewing the default `side-left` view with labels revealed see `"5 겹눈"` directly labeling the front leg and cannot clearly see the spider's pedipalps when focused.
- Suggested owner: A02 (add SVG leader lines from anchor to displaced markers and/or allow upward/horizontal placement so colliding labels stay clearly tied to their anatomical anchor).

### [minor] Known trade-off evaluation: at 150% scale with all labels revealed, markers heavily obscure the ant
- Where: `src/features/lesson-player/SpecimenHost.tsx:240-258`
- Evidence: `docs/qa/stage5-screenshots/ant-present-150-all-revealed.png`, `ant-present-150-focus-head.png`, `ant-present-150-focus-legs.png`, and `spider-present-150-all-revealed.png`.
- Expected vs actual: At 150% scale (`1rem = 24px`), 6 simultaneous revealed markers (84 px circles + 48 px pills) cover the ant's head, thorax, and 4 of its 6 legs — leaving only the abdomen and 1 hind leg cleanly visible. Similarly on the spider, `"1 머리가슴"` covers the front legs and pedipalps.
  - **Teacher impact rating: Minor (manageable trade-off, not a blocker).** Teachers can reveal one label at a time (`V`), hide all labels (`S` / `Shift+V`) while counting legs, or use 100% scale where all 6 legs remain countable. Optionally, showing only the selected label pill (or compacting non-selected revealed markers) at 150% would further improve leg visibility, and pairing with leader lines from Finding #2 would pull pills off the specimen silhouette.
- Suggested owner: A02

### [minor] Dev demo `#/dev/workspace?specimen=…` does not update on in-app hash query changes
- Where: `src/scene/WorkspaceDemo.tsx:60-64`
- Evidence: `const [specimen] = useState(specimenFromHash);` reads `window.location.hash` only on initial mount (unlike `qualityFromHash` on lines 83–93 which listens to `hashchange`/`popstate`). Navigating within the SPA from `#/dev/workspace?specimen=insect` to `#/dev/workspace?specimen=spider` keeps rendering the ant until reload; direct loads of either URL work (`tests/e2e/stage5-insect.spec.ts`).
- Expected vs actual: Changing `?specimen=` in the hash query updates the rendered specimen without requiring a full page reload; actual stays stuck on the first specimen.
- Suggested owner: A01

## Not verified
- **Human readability checks H1–H4** (`docs/qa/readability-checklist.md`): viewing from 6 m on a real 65" display, 3D parts at 6 m, classroom projector washout, and a physical presenter remote clicker.
- **Stage 2 FPS performance gate**: ≥ 50 fps on reference integrated-GPU laptop and ≥ 30 fps on reference tablet (only SwiftShader software WebGL available in headless Chromium).
- **2022 개정 교육과정 `standardCode` verification**: `insect/insect-body-01` curriculum links remain marked `"성취기준 코드 미확인 — NCIC 원문 확인 필요"` pending teacher reviewer check against official NCIC text.
- **Real-specimen classroom pilot**: optional live ant/spider observation notes (`status: "draft"`).
- **Cross-browser / physical tablet compatibility** (WebKit, Firefox, Windows Chrome/Edge, iPad Safari, Android Chrome): scheduled for Stage 6.
