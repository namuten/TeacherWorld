# Brief: stage3-recheck — confirm the stage3-review findings are fixed

Your review (`docs/qa/stage3-review.md`) found four major and two minor issues. All six have been fixed. Confirm each fix independently, then run a short regression pass.

Write the report to `docs/qa/stage3-recheck.md`, in the format GEMINI.md gives. Retake the affected screenshots into `docs/qa/stage3-screenshots/`.

## What the owners say changed (verify it; don't trust it)

### 1. [major] Touch tower (A01, `src/engine/snap.ts`)
- `querySnap` now tries every candidate at all 4 quarter turns. It prefers the most secondary connections (`extra`), then the lowest score.
- A marker tap (a `target` query) compares all candidates this way.
- `placeAndConnect` keeps the turn chosen by the snap.

### 2. [major] cam-toy (A01, `sim/cam.ts`, scene)
- The flat follower now has a foot plate: a new `SimVisual` of kind `plate`, `2e + 1` wide. The plate rests on the top of the disc, and the rod stands on the plate.
- The whole model is lifted through `rootOffset[1]`, so the disc's lowest point over a turn stays above the floor.

### 3. [major] Pulley rope (A01, `sim/hoist.ts`)
- The movable block hangs 2 U to the −side of the fixed pulley.
- The anchor strand is vertical.
- The rope's x never decreases along the path, so it no longer crosses itself.

### 4. [major] Record rounding (A02, `sim-record.ts`)
- Recorded values are now rounded to 3 decimals, so `0.125` stays `0.125`.
- The golden test (Leader) now compares the 3-decimal value shown in the record table against `expected ± tolerance`.

### 5. [minor] Rubber car (A01)
- The band colour is purple, `#8e44d6`.
- The car rolls toward the hook. The wheel angle sign was changed to match, so the wheels roll without slipping.

### 6. [minor] Text (A03)
- No "trial a/b/c" is left in Korean text. Trial references now use the Korean trial labels.
- The seesaw teacher note now cites `5칸`.
- The stale line in `docs/making-lab-curriculum.md` §10 is updated.

## Leader pre-check (frozen tree)
- `pnpm verify`: exit 0. That covers 291 unit tests, content 0/0 and 65/65 e2e, including `stage3-visuals:140` and `stage3-lessons` `crank-winch-01@g5-6`.
- Engine lines: 99.75%.

## Do
1. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage` (quote the `src/engine` lines), `pnpm validate:content`, `pnpm build` and `pnpm test:e2e`. Record each result.
2. **Fix 1.** Re-run `stage3-visuals.spec.ts:140` and expect `8/15`. Also make the tower build succeed in `crank-winch-01` and `pulley-crane-01` by touch. Retake the `touch-tower-*.png` screenshots, and confirm the tower stands upright on 2 pins.
3. **Fix 2.** Retake the rest and mid-run screenshots for cam-toy at all 3 hubs. Check:
   - the plate touches the disc;
   - the rod stands on the plate;
   - the disc never goes below the floor;
   - hub-0 does not move.
4. **Fix 3.** Retake the movable-pulley rest and mid-run screenshots. Check that there is no X-cross, and that the strands run between the right anchors.
5. **Fix 4.** In the crank-winch g5-6 record table, trial b fills `0.125`. Confirm that no other value regressed.
6. **Fix 5.** Retake the rubber-car rest and mid-run screenshots. The band must be visible, and the car must move toward the hook. Also check that the car stays clear of the energy-bar overlay, or say if it does not.
7. **Fix 6.** Grep `content/labs/making/*.json` for `trial ` inside Korean strings.
8. **Regression.** All Stage 1–3 e2e tests must pass. Spot-check the scientific accuracy table once more for the lessons that changed: cam-toy, pulley-crane, rubber-car and seesaw.

## Verdict
PASS only if all six findings are fixed with evidence, and no new blocker, major issue or student-facing science error has appeared. Out of scope, as before: FPS, real-kit values, the official curriculum codes and photos.

## Do not
Edit anything outside `docs/qa/**` and `tests/e2e/**`.
