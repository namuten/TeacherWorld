# Stage 6 Brief — QA & Deployment (all teammates)

Approved by the product owner on 2026-12-09. Stage 5 passed QA (`docs/qa/stage5-recheck.md`).

The owner still has these open:
- FPS measurement on reference hardware (Stage 2)
- Readability checks H1–H4 (Stage 4/5)
- Curriculum codes, kit 🧪 values and photos (Stage 3/5)

**Branch:** `feature/stage-6-qa-deploy`, cut after the owner commits Stages 1–5.

**Acceptance criteria** (`docs/development-roadmap.md`, Stage 6):
- Full Playwright regression on Chromium, WebKit and Firefox, plus a manual check on Chrome/Edge (Windows), Safari (iPad) and Chrome (Android tablet).
- Performance budget met: initial JS ≤ 600 KB gz, excluding the lazy 3D chunk, and LCP ≤ 2.5 s on a school-grade network profile.
- Static deployment (Vercel or equivalent) with preview and production, and a documented deployment runbook.
- Release tagged `v1.0.0`, with the CHANGELOG updated.

## Decisions at kickoff (Leader)
- **Outward-facing actions need explicit owner confirmation each time.** That covers creating a hosting project, deploying, pushing and tagging. Agents prepare config, scripts and the runbook only. The owner runs the deploy and the tag, or confirms each one.
- **Content status gates production.** The production build excludes `draft` and `review` content, and all 13 content files are `draft` today. Production would show no lessons.
  - Preview deployments are built with `VITE_INCLUDE_DRAFTS=true`, for pilot teachers.
  - Production shows only `published` lessons. The owner decides which lessons to publish after the human checks.
  - A03 prepares a per-lesson release-readiness table to support that decision.
- **Routing:** the app uses hash routing, so static hosting needs no rewrites. Cache headers:
  - hashed `assets/**` are immutable for 1 year;
  - `index.html` is `no-cache`.
- **Browsers:** WebKit and Firefox run headless with their own software GL. A failure caused only by a missing GPU feature is documented, not hacked around. Real devices are part of the owner's manual check.
- **No new features.** Stage 6 is for bug fixes, compatibility, performance, documentation and the carry-over minor only.

## Tasks
| ID | Owner | Task | Done when |
|---|---|---|---|
| L10 | Leader | Playwright projects for WebKit and Firefox; `pnpm test:e2e:all`; a bundle-size budget check script; the hosting config (`vercel.json` headers, build command); `docs/deployment.md` runbook; `CHANGELOG.md`; owner manual-check sheet | Config merged; runbook reviewed |
| A01-12 | A01 | Make the scene and specimen work on WebKit and Firefox (WebGL1/2 differences, context loss, pointer events); keep the lazy 3D chunk out of the critical path; check device-pixel-ratio and quality on tablets | All 3D specs pass in all 3 browsers, or each remaining gap is documented as GPU-only |
| A02-12 | A02 | **First:** the Stage 5 carry-over minor (leader crossings at 150%). Then cross-browser UI fixes (`<dialog>`, fullscreen, `beforeunload`, keyboard keys, CSS `text-wrap`/`:focus-visible` fallbacks), LCP (fonts, first render, no layout shift), and an error boundary or 404 for unknown routes | UI specs pass in all 3 browsers; LCP measured ≤ 2.5 s |
| A03-8 | A03 | Release readiness: a per-lesson table (accuracy ✅, captions, open 🧪 items, curriculum code status, recommended status); a teacher quick-start guide (Korean, 1–2 pages, `docs/teacher-guide.ko.md`); the content section of the CHANGELOG | Table and guide reviewed by the Leader |
| A04-6 | A04 (Gemini) | Stage 6 QA: a 3-browser regression, a performance budget check (bundle and LCP under throttling), a review of the deploy config and runbook, and a production-build smoke test (drafts excluded) | `docs/qa/stage6-review.md` |

## Order
1. L10 adds the browser projects. A first run produces the failure list, which goes to A01 and A02.
2. A01 and A02 fix the failures in parallel. A03 writes the release docs.
3. The Leader runs `pnpm verify`, `test:e2e:all` and the size budget, then freezes the tree and runs A04.
4. **Owner steps**, each confirmed separately:
   1. choose the lessons to publish;
   2. create the hosting project and deploy a preview;
   3. do the manual device checks;
   4. deploy to production;
   5. tag `v1.0.0`.
