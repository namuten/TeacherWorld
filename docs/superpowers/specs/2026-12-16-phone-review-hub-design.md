# Phone review hub — design

Date: 2026-12-16 · Branch: `feature/stage-6-phone-review-hub` · Status: awaiting owner approval · Size: small change

## Intent
Students review lessons at home on a phone. Today any app address opened below 768px shows only
「큰 화면에서 사용해 주세요」, so a student who opens the main address (or a lesson link a teacher shared)
hits a dead end. Only the per-lesson webtoon URL works on a phone, and it is long and hard to share.
The owner wants phones to get a usable student screen instead of the notice.

## Goals
- Below 768px, every address under `AppShell` shows a **review hub** instead of the notice: published
  lessons with a webtoon, grouped by lab, each opening that lesson's existing webtoon page.
- If the address names a lab or lesson (e.g. a teacher shared `#/labs/plant/lessons/bean-life-01`), that
  lesson (or lab section) is shown first.
- The webtoon page gets a way back to the hub, so a student can move between lessons.
- The main address `https://namuten.github.io/TeacherWorld/` becomes the one link to share with students.

## Non-goals
- No 3D on phones (approach B, deferred), no phone layout for teacher screens (approach C, rejected).
- No QR code, accounts, progress tracking or quizzes.
- No change to screens ≥ 768px (tablet and desktop behave exactly as today).

## Anti-goals
- The hub must not lead students into teacher screens (no links to overview, player or settings).
- Drafts must never appear in the production hub (same `INCLUDE_DRAFTS` rule as the lesson list).
- Phones must not download or mount the 3D player just to show a list.

## Approaches (owner picked A)
- **A. Replace the notice with a phone review hub (chosen).** Small, reuses the webtoon page, fits home review.
- B. A + phone 3D specimen viewing for observation lessons. Bigger review value, but phone GPU risk and
  several times the work; can be added on top of A later.
- C. Make the whole app responsive on phones. Largest; the teacher-led player does not fit a phone and
  does not serve home review.

## Design
- **`PhoneReviewHub`** (new, `src/features/webtoon/`, A02), exported through `src/features/index.ts`.
  Lists labs in `LAB_CARDS` order that are published (or any, with `INCLUDE_DRAFTS`), and in each, lessons
  from `listLessons(index, { labId, includeDrafts: INCLUDE_DRAFTS })` that have a `webtoon`. Each row:
  lesson title (resolved for its first grade band), grade badges, and a link to
  `#/labs/<lab>/lessons/<slug>/webtoon`. Header: app title + 「집에서 복습해요」-style line (exact Korean
  copy in `src/ui/strings/ko.ts`; keys under `hub.*`). Empty state if no lesson has a webtoon.
- **Focus from the URL:** the hub reads the current location; for `/labs/:labId/...` it moves that lab's
  section to the top, and for `/labs/:labId/lessons/:slug...` it also shows that lesson as a highlighted
  card above the list.
- **`AppShell`** (`src/app/AppShell.tsx`): replace the notice block with `<PhoneReviewHub />`. Use a
  `matchMedia('(max-width: 767.98px)')` hook so only one of hub / `<Outlet />` is mounted (today the
  outlet is only CSS-hidden, so phones still load and mount the player and 3D). The `small.*` strings go.
- **`WebtoonPage`**: add a 「다른 수업 복습하기」 link to `#/` at top. On a phone it lands on the hub; on a
  larger screen it lands on home, which is acceptable.
- Touch targets ≥ 48px; text sizes follow the phone-friendly sizes the webtoon page already uses.
- **Docs:** `docs/ui-design-guide.md` §3.6 line "Below 768px…" → describe the hub; `docs/teacher-guide.ko.md`
  → students can open the main address on a phone to review.

## Tests
- Vitest: hub lists only lessons with webtoons, excludes drafts in production mode, focuses the lab/lesson
  from the URL; `AppShell` mounts the hub (not the outlet) when the media query matches.
- Playwright: at 390×844, `#/` shows the hub; a lesson link focuses that lesson; tapping opens the webtoon;
  the back link returns to the hub. Existing ≥ 768px screenshots unchanged.
- `pnpm verify` green.

## Left to the builder
- Exact card styling and Korean copy (keep it short, grade 1–5 friendly).
- Whether `matchMedia` crossing during a resize remounts cleanly (tablet rotation stays ≥ 768 in practice).
