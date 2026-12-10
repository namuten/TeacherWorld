# Stage 4 Brief: Teacher Presentation Mode (all teammates)

The product owner approved this stage on 2026-12-09. Stage 3 passed QA (`docs/qa/stage3-recheck.md`). The FPS gate from Stage 2 is still waiting on the owner's measurement on reference hardware.

**Branch.** After the owner commits Stages 1–3, work moves to `feature/stage-4-presentation`. Until then, keep working in the tree.

**Acceptance criteria.** These are in `docs/development-roadmap.md`, under Stage 4:
- A fullscreen presentation mode with:
  - a teacher control bar;
  - presenter-remote keys;
  - hint and solution reveal;
  - the interaction lock;
  - a timer;
  - camera preset views;
  - focus-on-part.
- Readable from 6 m on a 65" display. This uses the minimum type sizes in `ui-design-guide.md` §5 and is verified with a checklist.
- Teacher preferences and the last position persist in localStorage.

The source of truth for behaviour is `docs/ui-design-guide.md`:

| Section | Covers |
|---|---|
| §3.7 | Presentation mode |
| §3.8 | Teacher settings |
| §4 | Keys |
| §4.1 | Student mode |
| §5 | Type scale and contrast |

The Stage 1–3 rules still apply. That means ownership, Change Requests, barrels, no commit or push, no `console.log`, the §6 report format and the engine coverage gate.

## Decisions taken at kickoff (Leader)
- **Gap-closure stage.** Stages 1–3 already built much of this:
  - `features/presentation` overlays;
  - the `TeacherControlBar`;
  - the keyboard map;
  - the `prefs-store` and `session-store`, both persisted;
  - the student lock;
  - camera presets (CR-4).

  Every owner first audits their area against the design guide sections above. They list each item as **done**, **partial** or **missing**, with a file reference, then close the gaps. Do not rewrite working code.
- **Readability is measured, not eyeballed.** The checklist is `docs/qa/readability-checklist.md` (Leader). It turns guide §5 into checks against computed CSS at 1920×1080 with `?present=1`:
  - the minimum font size;
  - the caption, question and title sizes;
  - target sizes and gaps;
  - 7:1 contrast for captions and instructions;
  - at most 32 Korean characters per caption line.

  A04 runs it, using a Playwright spec plus screenshots.
- **The real 6 m check needs a person.** The owner (or a teacher) looks at one lesson on a real 65" display from 6 m. Until then that part is recorded as **not verified**. The measured checklist is the gate.
- **Presenter remotes** send `PageDown`, `PageUp`, `.`/`B`, `F5`/`Shift+F5` and `Esc`. They are tested as keyboard events. Debounce (250 ms) and the `e.repeat` rules follow guide §4.
- **Persistence:**
  - Preferences are stored under `tw:prefs:v1`.
  - The last position is stored per lesson: lesson, step, band, and the trial if there is one.
  - Both are validated on hydrate (ADR-11). Corrupt or old data is dropped silently.
  - On a return visit, opening a lesson offers to resume ("이어서 하기"). It never jumps there silently.
  - Settings → Data clears everything.

## Tasks

| ID | Owner | Task | Done when |
|---|---|---|---|
| L8 | Leader | `docs/qa/readability-checklist.md`, built from guide §5 | Checklist reviewed and committed to docs |
| A01-10 | A01 | Camera and scene for presentation: focus-on-part (`camera.focus(instanceId)`, framing the part and its neighbours), Q/E 45° orbit, zoom ±, reset, presets as keys and buttons, a full-bleed resize without stretching, and the 3D quality setting (auto/low/high → DPR and shadows) | Unit tests; demo route; no FPS regression in the perf harness |
| A02-9 | A02 | Close the presentation gaps in guide §3.7 and §4: full-bleed layout, CaptionBar (≥ 40px, wraps at ≤ 32 chars/line), phase chip, ControlDock (auto-hides after 3 s idle and returns on pointer or key), hint card, timer overlay at 0, blank and spotlight, quiz tiles with `S`/`Enter` reveal, all keys including the remote keys, debounce, and the focus-on-part control | Unit tests per control; every key in §4 is wired |
| A02-10 | A02 | Settings and persistence (guide §3.8, §4.1): font scale, high contrast, 3D quality, reduce motion, sound, student-mode unlock (2 s long-press or PIN), the `beforeunload` and Back guard, last position per lesson with the resume offer, and clear data | Survives a reload; a corrupt-storage test passes |
| A03-6 | A03 | Presentation captions: every step's student instruction reads well as a caption (≤ 32 chars per line, ≤ 3 lines at presentation size), per band. Shorten or split where needed. Also check the teacher notes a presenter would glance at. | `validate:content` 0/0; golden test green; a caption-length check added if cheap |
| A04-4 | A04 (Gemini) | Stage 4 QA: the readability checklist, keys and remote events, the presentation flow through a full lesson, persistence across reload, and student mode | `docs/qa/stage4-review.md` |

## Integration order
1. A01, A02 and A03 post their gap audits to the Leader before writing code. The Leader confirms the scope.
2. A01 lands `camera.focus` and the quality setting early. A02 wires them in.
3. The Leader writes the checklist. A02 uses it while building, not only at QA time.
4. The Leader runs `pnpm verify` and `test:coverage`, freezes the code, then runs A04 QA.
