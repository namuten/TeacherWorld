# Brief: stage4-review — Teacher Presentation Mode

Stage 4 is code-complete and the code is frozen. Review it against the Stage 4 acceptance criteria in `docs/development-roadmap.md`. The decisions are in `docs/stage4-brief.md`. Behaviour is specified in `docs/ui-design-guide.md` §3.7, §3.8, §4, §4.1 and §5.

Write the report to `docs/qa/stage4-review.md`, using the format in GEMINI.md. Put screenshots in `docs/qa/stage4-screenshots/`.

## What landed
- **Presentation (A02):**
  - CaptionBar: at least 40px, capped at 32em, grows upward.
  - 32px phase chip and an auto-hiding ControlDock (hides after 3 s, returns on pointer, key or focus).
  - Slide-in hint card, a time-up overlay, blank screen and spotlight.
  - Quiz tiles with S/Enter reveal; wrong answers marked ✕.
  - Keys: 1–7 phase jump, Shift+T, and the remote keys.
  - A 24px floor via the `present:` variant.
  - A camera popover with 6 presets and "이번 단계 부품 보기".
  - "이 부품 보기" on the part toolbar.
- **Camera and scene (A01):**
  - `camera.focus` frames the part and its one-hop neighbours.
  - Q/E orbit 45°; `+`/`-` zoom; `0`/`C` resets to the step preset.
  - Resize refit.
  - Quality auto/low/high: high = DPR 1.5 with shadows. Auto drops to low below 45 fps, measured on animating frames. The `qualityResolved` event reports the result.
- **Settings and persistence (A02):**
  - Sound pref, and unlock by 2 s long-press or a 4-digit PIN.
  - A beforeunload and Back guard while locked.
  - Per-lesson position (step, band, trial) with an "이어서 하기" offer. It never jumps automatically.
  - Field-wise zod hydrate that drops corrupt entries.
  - Clear all data.
  - A shortcuts table and the version number.
- **Content (A03, Leader):**
  - Captions shortened to ≤ 3 lines at 24 chars.
  - A headline answer note for teachers.
  - A loader warning for captions over 3 lines at 32 chars (`src/content-loader/caption.ts`).

## Leader pre-check (frozen tree)
- `pnpm verify` exit 0: 325 unit tests, content 0/0, 67/67 e2e.
- Engine lines 99.75%.
- Initial JS ≈ 177 KB gz, against a budget of 600 KB.

## Do
1. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage`, `pnpm validate:content`, `pnpm build` and `pnpm test:e2e`, and record the results.

2. **Readability.** Implement `docs/qa/readability-checklist.md` as `tests/e2e/stage4-readability.spec.ts`. Run R1–R17 at 1920×1080 with `?present=1`, at 100% and at 150% scale, on the sampled lessons and step kinds listed in the checklist.
   - Report every measured value that fails, with its selector and step.
   - Save the screenshots.
   - Mark H1–H4 as **not verified**.

3. **Keys and remote.** Add `tests/e2e/stage4-presentation.spec.ts`, using keyboard events in presentation mode.
   - Check every key in the guide §4 table:
     - PageDown/PageUp, →/←, Space, N/P, Home/End, 1–7;
     - H, S, Enter (quiz), R (confirm), L, T, Shift+T, Z, B and `.`;
     - F, F5, Shift+F5 and Esc (topmost overlay first);
     - Q/E, `+`/`-`, 0/C, `\` and `?`.
   - Check the 250 ms debounce: two PageDowns within 100 ms advance one step. Check that `e.repeat` is ignored except for zoom.
   - Check that keys do nothing in inputs or while locked; the only exception is the unlock path.

4. **Flow.** In presentation mode, go through one whole lesson, `gear-car-01` g5-6. On every step, check:
   - the caption is readable;
   - the dock hides and reappears;
   - hint reveal, solution and reset work;
   - the camera presets and focus work;
   - the timer counts down to the overlay;
   - quiz reveal works.

   No page errors are allowed.

5. **Student mode.**
   - Lock with L. Check that the controls are hidden, navigation keys are blocked, and Back shows "선생님께 말씀하세요".
   - Unlock with a 2 s long-press. A shorter press must not unlock.
   - Set a PIN in settings. Check that a wrong PIN keeps the lock and the right PIN unlocks.

6. **Persistence.**
   - Change the font scale and high contrast, reload, and check they persisted.
   - Go to step 6 with band g3-4 and a trial selected, reload, and open the lesson. Expect the "이어서 하기" offer and no auto-jump. Accepting the offer restores the step, band and trial.
   - Corrupt `localStorage` (`tw:prefs:v1` to bad JSON, then a valid JSON with bad fields) and reload. The app must load with defaults, or with the valid fields kept.
   - Use "clear all" and check that the stored positions are gone.

7. **Quality.** On `#/dev/workspace?perf=60`, the badge shows the resolved level. `?quality=low|high` forces it. Record the SwiftShader fps only as information; it is not the gate.

8. **Regression.** All Stage 1–3 e2e tests pass.

## Verdict
**PASS** requires both of these:
- every measured criterion is met (H1–H4 are not verified, and that is expected);
- there is no blocker or major finding.

A readability rule broken anywhere in presentation is at least **major**.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
