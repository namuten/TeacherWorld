# Readability checklist — presentation mode (Stage 4)

**Source:** `docs/ui-design-guide.md` §5, with the assumption that a 1080p projector or a 65–75" TV is viewed from the last row, 7–9 m away.

**Gate:** every **measured** row must pass. The **human** rows are recorded as *not verified* until someone checks them on a real display.

## How to measure
- Run Playwright in Chromium at a **1920×1080** viewport, `deviceScaleFactor: 1`.
- Open the player with `?present=1`.
- Repeat the measured checks at the teacher font scale **100%** and again at **150%** (`html[data-scale="150"]`).
- Read sizes with `getComputedStyle(el).fontSize`, read colours with `getComputedStyle(el).color` and the resolved background colour, and read target sizes with `boundingBox()`.
- Contrast is the WCAG 2.x relative-luminance ratio. If the background is the 3D canvas, measure against the caption bar's own background, which must be opaque or ≥ 90% opaque.
- **Sample:** for each step kind (`intro`, `observe`, `assemble`, `experiment`, `explain`, `quiz`, `wrap`), take one step from each of these lessons:
  - `stable-tower-01` g1-2
  - `gear-car-01` g5-6
  - `seesaw-01` g3-4
  - `pulley-crane-01` g5-6
- Save a screenshot of every sampled step to `docs/qa/stage4-screenshots/`.

## Measured checks (presentation, 1920×1080)

| # | Element | Rule | How |
|---|---|---|---|
| R1 | Caption (student instruction) | font-size **≥ 40px**, weight ≥ 500 | computed style |
| R2 | Caption line length | **≤ 32 Korean characters per rendered line** and **≤ 3 lines** | `Range.getClientRects()` per line, or the text length at the measured width |
| R3 | Caption contrast | **≥ 7:1** against its background | luminance ratio |
| R4 | Quiz question | font-size **≥ 48px**, weight 700 | computed style |
| R5 | Quiz choice tiles | text **≥ 28px**; tile ≥ 56px tall; numbered ①②③④ | computed style, box |
| R6 | Step title, where shown | **48–56px**, weight 700 | computed style |
| R7 | Panel body, if a panel is open | **≥ 28px** | computed style |
| R8 | UI labels and buttons (ControlDock, phase chip, timer) | **≥ 24px** | computed style |
| R9 | Minimum anywhere | no visible text element below **24px** | walk all visible text nodes; ignore `sr-only` and `aria-hidden` |
| R10 | Click targets | **≥ 56×56px** | `boundingBox()` of every `button` and `[role=button]` in the ControlDock and the quiz |
| R11 | Gap between adjacent targets | **≥ 12px** | box geometry |
| R12 | Text and UI contrast (non-caption) | text ≥ 4.5:1; icons ≥ 3:1; **borders that identify a control** (buttons, inputs, quiz tiles, segmented controls, tray items) ≥ 3:1 against the adjacent background (WCAG 1.4.11). Purely decorative container dividers are exempt when the container is identifiable without them | luminance ratio |
| R13 | High-contrast mode | caption, instruction and body text ≥ 7:1; borders 2px | toggle the setting, then repeat R3 and R12 |
| R14 | State not by colour alone | correct and incorrect quiz states show ✓/✕ plus text | after `S` reveal |
| R15 | Focus ring | visible on Tab: 3px solid, 2px offset | computed outline |
| R16 | 150% scale | R1–R11 still hold; no text is clipped or overflows its container; captions still ≤ 3 lines or scroll gracefully | repeat at `data-scale="150"` |
| R17 | Overlays | Blank screen text ≥ 48px; the timer at 0 is centred and ≥ 96px | computed style |

## Human checks (owner or teacher, real display)

| # | Check | How |
|---|---|---|
| H1 | Caption and quiz text readable from **6 m** on a **65"** display | Present one assemble step, one experiment step and one quiz step. Can a viewer at 6 m read every word? |
| H2 | 3D parts distinguishable from 6 m | Can the viewer tell which part is being placed, and see the focus-on-part framing? |
| H3 | Projector washout | On a classroom projector, with high contrast on and off, is the caption still crisp? |
| H4 | Remote clicker | With a real presenter remote, do next, prev, blank and F5 work, without double-steps? |

Record each human check with the device, the distance, the room lighting, PASS or FAIL, and any notes. Until someone does that, report it as **not verified**.
