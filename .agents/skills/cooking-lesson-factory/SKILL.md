---
name: cooking-lesson-factory
description: >-
  End-to-end workflow to add a new interactive 3D cooking lesson to TeacherWorld
  (SciencePlay Lab) from a recipe source image or dish brief: crops hero,
  ingredients, and step photos into WebP, adds 3D cooking stages, authors the
  published lesson JSON and lesson design doc, generates a 5-page Korean
  NotebookLM review webtoon, verifies all project checks, and deploys to GitHub
  Pages. Use whenever the user asks to add a new cooking lesson or turn recipe
  images in lesson-sources/food/ into a Cooking Lab lesson.
---

# Cooking Lesson Factory (TeacherWorld · SciencePlay Lab)

Strict additive workflow for adding lessons to `cooking` lab (`content/labs/cooking/`).

## Hard Guardrails
- **Never modify** existing non-cooking labs (`making`, `plant`, `animal`, `insect`) or previously published lessons unless explicitly requested.
- **No unsolicited local browser UI testing** unless requested; use browser subagent only for NotebookLM webtoon generation.
- **Student Korean text rules**: 해요체 everywhere for students, no emoji, at most 1 `!` per screen, never write "틀렸어요" in quiz incorrect feedback, mark NCIC curriculum codes as `미확인 — NCIC 원문 확인 필요` in `note` (omit `standardCode`).
- **Commit style**: simple Korean prefixed with `[프런트]` or `[백엔드]`.

## Workflow

### Phase 1 — Inspect Source & Crop WebP Assets
1. Inspect the source recipe image(s) (e.g., `lesson-sources/food/*.png`) to extract exact dish name, servings, ingredients, measurements (`1T=15mL`, `1t=5mL`), ordered steps, and tips.
2. Choose a kebab-case slug `<slug>` (e.g., `carrot-egg-01`) and run the cropper:
   ```bash
   /usr/local/bin/python3.13 .agents/skills/cooking-lesson-factory/scripts/crop-recipe-source.py \
     "<source.png>" <slug> --cols 3 --verify /tmp/<slug>-crop-verify.png
   ```
   - Use `--cols 4` for 8-step (2×4) recipe cards and `--cols 3` for 6-step (2×3) cards.
   - Outputs `public/assets/content/cooking/<slug>/{hero,ingredients,step-01..NN}.webp`.
3. Visually inspect `/tmp/<slug>-crop-verify.png` to verify zero clipped titles, badges (`①②③`), or watermarks.

### Phase 2 — Add Interactive 3D Cooking Stages
Follow [references/checklist.md](./references/checklist.md#1-3d-cooking-scene--host) to wire the new dish:
1. Register dish ID and stages (`prep`, `cook`, `mix`, `blanch`, `braise`) in `src/scene/cooking/cooking-src.ts` and `cooking-src.test.ts`.
2. Add procedural 3D stage geometry/animations in `src/scene/cooking/KoreanDishesScene.tsx` (vertical knife-edge chop with `roll = Math.PI / 2`; use `as const` on inline `[x, z]` tuples for `noUncheckedIndexedAccess`).
3. Add step buttons, SFX, and completion text in `src/features/lesson-player/CookingHost.tsx` (`KOREAN_STEPS`).

### Phase 3 — Author Lesson JSON, Design Doc & Registrations
Follow [references/checklist.md](./references/checklist.md#2-content-design-doc--registrations):
1. Append any new concept IDs to `content/concepts.json`.
2. Append `cooking/<slug>` to `lessonOrder` in `content/labs/cooking/lab.json`.
3. Create `content/labs/cooking/<slug>.json`:
   - `status: "published"`, `review.scienceReviewer`, non-optional step durations within ±15% of `defaultMinutes`, 3–5 quiz items per grade band, every `misconceptionId` defined in `misconceptions`.
   - Attach cropped photos:
     - `lesson.media`: `[hero, ingredients]` (renders on lesson card & overview)
     - `intro.media`: `[hero, ingredients]`
     - Each `observe` step's `media`: matching `step-01..NN.webp` (renders in right `SidePanel` under hints + presentation right rail via `CookingPhotoRail`)
     - `wrap.media`: `[hero]`
4. Create `docs/lesson-designs/<slug>.md` (source for NotebookLM) and update `docs/lesson-designs/README.md`.
5. Register `<slug>` in `src/features/shared/help-links.ts` (`DESIGNED_LESSON_SLUGS`) and increment expected `size` in `src/features/shared/help-links.test.ts`.

### Phase 4 — Verify & Push Phase 1 (Exposes Design Doc for NotebookLM)
Run:
```bash
pnpm validate:content && pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm check:size
```
Commit (`[프런트] 3D 요리 수업 추가 (<요리명>)`) and `git push origin main` so `https://github.com/namuten/TeacherWorld/blob/main/docs/lesson-designs/<slug>.md` is live.

### Phase 5 — Generate & Integrate 5-Page NotebookLM Review Webtoon
Follow [references/notebooklm-prompt.md](./references/notebooklm-prompt.md):
1. Use browser automation (or an existing logged-in NotebookLM session) with Format `자세한 자료`, Language `한국어`, Length `기본값`.
2. Copy downloaded PDF to `webtoon-sources/<slug>.pdf` (gitignored) and build WebP pages:
   ```bash
   PYTHON=/usr/local/bin/python3.13 REVIEW_DIR=/tmp/<slug>-review \
     scripts/webtoon/build-webtoon.sh webtoon-sources/<slug>.pdf cooking/<slug>
   ```
3. Visually inspect all 5 `public/assets/content/cooking/<slug>/webtoon/p1.webp..p5.webp` for Korean accuracy, measurements, safety, and watermark removal.
4. Add `webtoon` metadata (full reading-order Korean dialogue in `pages[].alt.ko`) to `content/labs/cooking/<slug>.json`.
5. Update `webtoon-sources/README.md`, `src/features/webtoon/review-hub.test.ts` (`WEBTOON_IDS`), and `tests/e2e/webtoon.spec.ts` (`WEBTOON_LESSONS`).

### Phase 6 — Final Verification, Deploy & Confirm
1. Re-run `pnpm validate:content && pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm check:size` (initial JS gzip must remain under 600 KB).
2. Commit (`[프런트] <요리명> 복습 웹툰 추가`) and `git push origin main`.
3. Wait ~65s and confirm `gh run list --limit 3` shows `✓` for `Deploy to GitHub Pages`.
4. Report live URLs (`https://namuten.github.io/TeacherWorld/#/labs/cooking/lessons/<slug>` and `/webtoon`).
