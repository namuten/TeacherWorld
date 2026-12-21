# Cooking Lesson Registration & Implementation Checklist

## 1. 3D Cooking Scene & Host
- `src/scene/cooking/cooking-src.ts`:
  - Add new dish ID to `KoreanDishId` union and valid stages to `KOREAN_DISH_STAGES`.
  - Keep `parseCookingSrc` handling `cooking:<dish>?stage=<stage>`.
- `src/scene/cooking/cooking-src.test.ts`:
  - Add parser test cases for the new dish/stage URLs.
- `src/scene/cooking/KoreanDishesScene.tsx`:
  - Add procedural 3D dish branch using existing helpers (`AnimatedKnife`, `Steam`, cutting board / pan / pot / bowl).
  - Always orient chopping knife vertically (`roll = Math.PI / 2`, bright edge toward `-Y`).
  - Annotate inline coordinate arrays like `[[x, z], ...] as const` so strict `noUncheckedIndexedAccess` compiles cleanly.
- `src/features/lesson-player/CookingHost.tsx`:
  - Add `<dish>:<stage>` entries to `KOREAN_STEPS` (`label`, `sfx`, `doneText`).
  - Avoid unnecessary `as` type assertions (`@typescript-eslint/no-unnecessary-type-assertion`).

## 2. Content, Design Doc & Registrations
- `content/concepts.json`: add any new science concept IDs referenced in `lesson.concepts`.
- `content/labs/cooking/lab.json`: append `cooking/<slug>` to `lessonOrder`.
- `content/labs/cooking/<slug>.json`:
  - Required fields: `schemaVersion: 1`, `id: "cooking/<slug>"`, `labId: "cooking"`, `status: "published"`, `updatedAt`, `review.scienceReviewer`.
  - Duration check: sum of non-optional `steps[].durationMin` must be within ±15% of `defaultMinutes` (usually 40 min).
  - Quiz check: 3–5 items per grade band; every `misconceptionId` must exist in `lesson.misconceptions`.
  - Media attachment:
    - `lesson.media`: `id: "hero"` (`assets/content/cooking/<slug>/hero.webp`) + `id: "ingredients"` (`assets/content/cooking/<slug>/ingredients.webp`).
    - `intro` step `media`: `[hero, ingredients]`.
    - Each `observe` step `media`: matching `step-01..NN.webp` cards (`id: "ref-step-01"`, etc.) — displayed automatically in the right `SidePanel` under hints and in presentation mode via `CookingPhotoRail`.
    - `wrap` step `media`: `[finish-hero]` (`hero.webp`).
- `docs/lesson-designs/<slug>.md`: follow `docs/lesson-designs/egg-soup-01.md` structure (include exact 2-serving measurements, safety rules, misconceptions, and step breakdown — NotebookLM reads this file directly).
- `docs/lesson-designs/README.md`: add a row under `공개된 수업`.
- `src/features/shared/help-links.ts`: add `<slug>` to `DESIGNED_LESSON_SLUGS`.
- `src/features/shared/help-links.test.ts`: increment `expect(DESIGNED_LESSON_SLUGS.size).toBe(<N>)`.

## 3. Post-Webtoon Registrations
- `public/assets/content/cooking/<slug>/webtoon/p1.webp..p5.webp`: generated via `build-webtoon.sh`.
- `content/labs/cooking/<slug>.json`: add `webtoon` object (`title`, `intro`, `credit`, `pages[0..4]` with full reading-order Korean dialogue in `alt.ko`).
- `webtoon-sources/README.md`: add row to `보관 목록`.
- `src/features/webtoon/review-hub.test.ts`: append `cooking/<slug>` to `WEBTOON_IDS`.
- `tests/e2e/webtoon.spec.ts`: append `cooking/<slug>` to `WEBTOON_LESSONS`.

## 4. Verification & Deploy Commands
```bash
pnpm validate:content && pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm check:size
```
- Confirm `check-bundle-size: OK` (initial JS gzip budget: 600 KB).
- Verify all referenced image paths exist under `public/`.
- Commit (`[프런트] ...`), `git push origin main`, wait ~65s, and check `gh run list --limit 3` for `Deploy to GitHub Pages` `✓`.
