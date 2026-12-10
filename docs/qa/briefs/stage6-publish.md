# Brief: stage6-publish — verify the first published content set in the production build

The owner approved publishing 4 lessons on 2026-12-10, and A03 changed their status:
- `making/stable-tower-01`
- `making/seesaw-01`
- `making/gear-spinner-01`
- `insect/insect-body-01`

The `making` and `insect` labs are now `published` too. The other 7 making lessons stay `draft`.

`stage6-qa.spec.ts:515` (the production `dist/` smoke test) now fails, as expected. It was written when everything was a draft: it expects 4 "곧 만나요" cards and treats `insect-body-01` as a draft. Update it to the new published set, then verify the production build. Write the report to `docs/qa/stage6-publish.md` in the GEMINI.md format. Don't deploy, push, tag or call external services.

## Do
1. **Update the test.** Rewrite `stage6-qa.spec.ts:515` to match the published set. Prefer deriving the published and draft lists from `content/**` JSON over hardcoding them, so the test stays correct when more lessons are published.
2. **In `dist/` (production, `publishedOnly`), check:**
   - The home page shows the making and insect labs as available; the other labs show "곧 만나요".
   - Each of the 4 published lessons opens from the overview, and its player renders the first step with 0 console or page errors.
   - The insect observe step renders the specimen.
   - Each of the 7 draft making lessons gives "레슨을 찾을 수 없어요." both by direct overview URL and by player URL. A seeded resume entry for a draft is hidden, while one for a published lesson is shown.
   - The lab page lists exactly the 4 published lessons, with no draft titles visible anywhere.
   - **Wrap-up next link:** stable-tower, seesaw and gear-spinner have a `nextLessonId` that points to a draft lesson. Verify that their wrap-up step shows no next-lesson link in `dist/` and no broken link or error. Check also that it still shows in `dist-e2e/` (drafts included).
3. **Regression:** run `pnpm verify` and `pnpm test:e2e:all` once.

## Verdict
PASS if:
- the published set is served correctly;
- every draft is unreachable;
- the regression is green;
- there is no new blocker or major issue.

## Do not
- Edit anything outside `docs/qa/**` and `tests/e2e/**`.
- Change content statuses.
- Deploy, push or tag.
