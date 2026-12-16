# Toy motorcycle Making content — analysis & content spec design

Date: 2026-12-16 · Branch: `feature/stage-6-motor-bike-lesson` · Status: approved by owner (2026-12-16) · Size: small (docs only)

## Intent
The owner wants a new Making lesson: a motor-driven MDF toy motorcycle, for grades 1–5, teacher-led, 3D.
Source: someone else's YouTube build video (`lesson-sources/toy-motorcycle-01/videoplayback.mp4`, 4:40,
640×360) and a worksheet the owner wrote from it (`motorcycle-content-prompt.md`). This step produces
the video analysis and the education content spec; app implementation is planned afterwards.

## Goals
Eight docs in `docs/making/toy-motorcycle/`: video-analysis, materials, assembly-guide,
science-principles, safety-guide, teacher-guide, student-worksheet, content-spec. Must cover: intro,
goals, materials/parts, step-by-step build, build images (by reference), science, safety, test after
build, creative missions, grade-band difficulty.

## Non-goals
No app code, lesson JSON, 3D parts or media in `public/` in this step.

## Anti-goals
- No build step or part that is not in the video; unknowns go to a **확인 필요** list.
- No frames from the video in the repo, worksheets or app (third-party video; analysis only).
- Video facts and general science kept apart.

## Approaches (owner picked the specified team)
- **Chosen:** the owner's team: Video Analyst → (Education Designer ∥ Content Designer) → Technical
  Reviewer → Leader (Claude) integrates. Named teammates in tmux panes.
- Not chosen: one agent doing everything (cheaper, but no independent technical review).

## Decisions
- Paths: video and frames under `lesson-sources/toy-motorcycle-01/` (git-ignored; frames in `frames/`),
  instead of the spec's `assets/source/` (would be committed to a public repo). Docs path as specified.
- Docs reference scenes by timestamp (`영상 01:23`); image slots say 「직접 촬영 필요」 or 「앱 3D 화면으로 대체」.
- Grade difficulty uses the app's bands g1-2, g3-4, g5-6 (g5-6 written for grade 5).
- Follow existing conventions: `docs/lesson-designs/*.md`, `docs/content-schema.md` (해요체 for students),
  `docs/ui-design-guide.md`, `docs/making-lab-curriculum.md`.
- Known gap for the implementation plan: the Making kit catalog has no MDF, motor, battery, switch or
  wire parts.
