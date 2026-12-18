# Toy motorcycle: five body pieces — design

Owner request, 2026-12-18: the body is joined by **5 connecting pieces — front, rear, bottom, seat, handlebar**
(앞, 뒤, 바닥, 안장, 운전대). The 3D model has 2 (`cross-rear` at `slot-1`, `cross-front` at `slot-2`) plus a battery
holder tabbed straight into the plates. Approved in chat the same day, including the longer side plate at the front.

## Why
The owner is matching the lesson to the source video. The video's MDF sheet has 5 rectangular tab pieces (1 large,
4 small; `video-analysis.md` Q11), and each side plate has 5 matching slots: upright at the rear and front ends, a long
one low between the wheels, one under the seat and one at the handlebar. The holder is taped to the large piece
before the body goes together (video 3:16–3:30).

## Goals
- 3D body with 5 pieces at those 5 places; the holder hangs under the bottom piece, not in the plates.
- Lesson text, kit and teacher notes say 5 pieces; step 10 says the holder goes on the bottom piece.
- Step 14 test drive and the dev view show the new 15-part model.

## Non-goals
- Exact kit dimensions (no kit; positions follow our own outline).
- Step 10's picture (it already shows the holder pressed onto a wood board).
- Wires, batteries, circuit judgement (unchanged).

## Approaches
- **Chosen: longer side plate.** Our outline ends where the front wheel ends (x 13), so there is no room for a front
  piece ahead of the wheel. Extend the lower front into a small bumper (to x 14.1) so the front piece sits ahead of
  the wheel, as in the video. Cost: a slightly longer silhouette.
- Rejected: front piece above the front wheel (keeps the silhouette, but the video's front piece is ahead of the
  wheel).
- Rejected: tilted handlebar piece. Snap and lesson goals only turn pieces in quarter turns (`orient`), so the
  handlebar piece lies flat across the handlebar; the handlebar outline widens slightly to fit it.

## Design (catalog 0.9.0, lesson 0.1.10)
Plate-local U, rear wheel centre (0, 0), front wheel centre (11, 0), wheel radius 2.

| Piece (instance) | Part | Slot on `mdf-side` | Position | Lies |
|---|---|---|---|---|
| 뒤 `cross-rear` | `mdf-cross` | `slot-rear` | (−2.5, 1.0) | upright (`orient` 1) |
| 앞 `cross-front` | `mdf-cross` | `slot-front` | (13.6, 0.15) | upright (`orient` 1) |
| 바닥 `cross-floor` | new `mdf-floor` 3 × 0.5 × 3 | `slot-floor` | (5.5, 1.5) | flat |
| 안장 `cross-seat` | `mdf-cross` | `slot-seat` | (1.0, 3.6), under the seat line art | flat |
| 운전대 `cross-handle` | `mdf-cross` | `slot-handle` | (12.4, 5.75) | flat |

- `slot-1`, `slot-2` and `slot-holder` are removed; their outline marks are replaced by the five slot outlines; the
  stripe moves from y 1.7 to 1.9 (clear of the bottom slot); the grip line goes (the handlebar slot replaces it).
- `mdf-floor`: `plate` primitive (the geometry runs x −0.5…2.5), so its tabs and the new female `holder-seat`
  (underside centre, axis +y, depth 0) sit at x = 1. Korean name 「바닥 연결 조각」.
- `battery-holder`: tabs replaced by a male `mount` (top centre, axis +y, depth 0); new port types `holder-mount` →
  `holder-seat`, rigid. The holder hangs below the bottom piece (plate-local y −0.15…1.25).
- Lesson step 11 adds the 5 pieces, switch and holder (holder → `cross-floor`); kit `mdf-cross` 4, `mdf-floor` 1.
  Step 10's text says the holder goes on the bottom piece. Model: 15 parts.
- Docs: Q11 (5 connecting pieces confirmed by the owner; comb pieces still open), the realism spec's follow-ups, the
  content spec, and the regenerated lesson design doc.

## Left to the builder
- Exact outline points of the bumper and the handlebar widening, within: each slot's footprint stays inside the
  outline, the front piece clears the front wheel, and nothing overlaps.
- Step 14 auto-stop framing: lower `crankTurns` only if the longer body leaves the frame.
