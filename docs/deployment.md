# Deployment Runbook — SciencePlay Lab

SciencePlay Lab is a static SPA with no backend. `vite build` writes `dist/`.
- Assets use a relative base (`./`) and the router uses the URL hash, so `dist/` works on any static host: a sub-path, a school intranet share, or an opened `index.html` served over HTTP.
- No rewrites are needed.

> **Every step marked 🔒 is outward-facing.** Only the product owner runs it, or someone the owner has explicitly confirmed. Agents prepare configuration; they never deploy, push or tag.

## 0. Current host: GitHub Pages

Production is served by GitHub Pages at `https://namuten.github.io/TeacherWorld/`. The owner decided this on 2026-12-10, and the repository is public.
- `.github/workflows/pages.yml` runs on every push to `main`, or by hand from the Actions tab.
- It builds the production bundle with no `VITE_INCLUDE_DRAFTS`, so only published content is served. The checks are `typecheck`, `validate:content`, `build` and `check:size`.
- The result is published with `actions/deploy-pages`.
- One-time setup 🔒: GitHub → Settings → Pages → Source: **GitHub Actions**.
- Rollback 🔒: revert the commit on `main`, or re-run an earlier successful "Deploy to GitHub Pages" run.
- GitHub Pages limits:
  - No custom headers, so `vercel.json`'s cache and security headers don't apply.
  - GitHub's own `Cache-Control: max-age=600` applies, so a new deploy can take up to about 10 minutes to reach every browser.
- There is no preview environment. To show drafts to pilot teachers, run `VITE_INCLUDE_DRAFTS=true pnpm build && pnpm exec vite preview` locally, or use a separate host (§3–4).
- Sections 3–5 (Vercel) are kept as an alternative host.

## 1. Environments

| Environment | Content shown | How it's built |
|---|---|---|
| Local dev (`pnpm dev`) | All statuses, plus dev routes (`#/dev/...`) | Vite dev server |
| e2e (`dist-e2e/`) | All statuses, plus dev routes | `VITE_INCLUDE_DRAFTS=true` (Playwright webServer) |
| **Preview** (pilot teachers) | All statuses, plus dev routes | Hosting env var `VITE_INCLUDE_DRAFTS=true`, scoped to *Preview* only |
| **Production** | `published` lessons only; no dev routes | No env var |

- Content status lives in each lesson and lab JSON (`"status": "draft" | "review" | "published"`).
- To publish a lesson, set its `status` to `"published"` and do the same for its lab.
- The decision uses A03's release-readiness table in `docs/making-lab-curriculum.md`.
- If no lesson is `published`, production shows an empty lab list.
- In production, unpublished labs and lessons are removed from the content index (`publishedOnly`). Direct links and saved resume positions to them show "not found".
- Their JSON is still inside the JS bundle. Treat unpublished content as hidden from the UI, not as secret.

## 2. Pre-release checks (local, anyone)
```bash
pnpm install --frozen-lockfile
pnpm verify          # typecheck, lint, unit tests, content, build, size budget, Chromium e2e
pnpm test:e2e:all    # Chromium + WebKit + Firefox
pnpm test:coverage   # coverage gates
```
- All four commands must be green.
- `pnpm check:size` prints the initial JS gzip size, which has a budget of ≤ 600 KB. It also prints the largest lazy chunks.

## 3. Vercel setup (one time) 🔒
1. Import the Git repository in Vercel. The framework is detected as Vite, and `vercel.json` sets the install, build and output commands:
   - build: `pnpm typecheck && pnpm validate:content && pnpm build && pnpm check:size`
   - output: `dist`
2. Project → Settings → Environment Variables:
   - add `VITE_INCLUDE_DRAFTS` = `true`, and tick **Preview** only;
   - leave Production without it.
3. Node.js version: 22.x, which matches `engines.node`.
4. Production branch: `main`. Every other branch and every PR gets a Preview URL.

`vercel.json` also sets cache and security headers:
- Vite's content-hashed files directly under `/assets/` are cached immutably for 1 year;
- unhashed media copied from `public/assets/content/**` and `public/assets/models/**` (lesson photos, GLB models) revalidate on every request, so replacing a photo takes effect at once;
- `index.html` is `no-cache`;
- `nosniff`, a referrer policy and a permissions policy apply everywhere.

## 4. Preview deploy 🔒
1. Push the release branch, for example `release/v1.0.0`. Vercel builds a Preview automatically.
2. Open the Preview URL. Smoke-test it:
   - the home page shows the labs;
   - one Making lesson and the Insect lesson play;
   - `F` enters presentation;
   - `#/dev/workspace?perf=60` opens. This is where the FPS gate is measured on reference hardware.
3. Run the manual device sheet (§7) against the Preview URL.

## 5. Production deploy 🔒
1. Set the `status` of the chosen lessons and labs to `"published"` and run `pnpm verify`.
2. Merge the release branch into `main` with a squash or rebase merge. Vercel builds Production.
3. Smoke-test Production:
   - only the published lessons appear;
   - `#/dev/workspace` shows the not-found or home page, not the dev tools.
4. Measure LCP on the Production URL. In Chrome DevTools → Lighthouse, choose Mobile and *Slow 4G*, or a custom profile of 1.6 Mbps / 150 ms RTT. The target is ≤ 2.5 s.

## 6. Release tag 🔒
```bash
git checkout main && git pull
git tag -s v1.0.0 -m "SciencePlay Lab v1.0.0"
git push origin v1.0.0
```
Before tagging:
1. Set `"version"` in `package.json` to the release version, for example `"1.0.0"`. Settings → 정보 shows this value.
2. Update `CHANGELOG.md`: replace `Unreleased` with the release date. The version heading must match the tag.
3. Commit both changes, then tag.

## 7. Manual device check (owner)
For each device, open the Preview URL, play one Making lesson (with 3D assembly and an experiment) and the Insect lesson, and tick the results:

| Device / browser | Loads | 3D assembles | Experiment runs | Specimen + labels | Presentation `F` | Remote / keys | Notes |
|---|---|---|---|---|---|---|---|
| Windows laptop — Chrome | | | | | | | |
| Windows laptop — Edge | | | | | | | |
| iPad — Safari | | | | | | n/a | |
| Android tablet — Chrome | | | | | | n/a | |
| Classroom 65" display / projector | | | | | | | H1–H4 |

## 8. Rollback 🔒
In Vercel → Deployments, choose the last good Production deployment and **Promote to Production**. This takes effect instantly and needs no rebuild. Then revert the bad commit on `main`.

## 9. Self-hosting (school intranet)
Run `pnpm build` and copy `dist/` to any web server.
- Serve `index.html` with `Cache-Control: no-cache`.
- Serve `assets/` with a long cache.

No server-side routing is required.
