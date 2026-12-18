# Toy motorcycle 3D realism — design

Date: 2026-12-17 · Branch: `feature/stage-6-motorcycle-3d-realism` · Status: builder-checked, awaiting owner approval · Size: project

## Intent
The toy motorcycle lesson (`making/toy-motorcycle-01`, published #23) shows a 3D motorcycle built from four MDF parts
(`mdf-side`, `mdf-cross`, `mdf-wheel`, `axle-4`) plus `bushing` stoppers. Looked at again next to the source video, the
3D model does not read as the real kit: the wheels are thin discs hidden between the side plates (from the side
only the axle stubs show), the body is a narrow pair of plates instead of a box, and the plates are blank. The owner
wants the in-app 3D to look like the real object, **by changing dimensions and shape only**.

## Re-analysis of the source video (2026-12-17)
Frames read locally (video and frames stay git-ignored; nothing from them is committed):
- **Wheel = drum.** Each wheel is two MDF discs with a crown-shaped hub between them (0:37–1:35). Drum width ≈
  half the disc diameter. Finished bike (0:00, 4:12): wheels are wide cylinders filling the body width.
- **Body = box.** Top view at 3:56 and 4:12: two side plates joined by cross pieces into a box ≈ ¼ as wide as it is
  long; battery holder and wheels sit inside.
- **Drive (Q7), stronger evidence, still an estimate:** the motor is fixed to the side plate above the rear wheel
  (2:31–3:20) and the orange motor wheel looks like it presses on the rear drum (friction drive).
- **Plate decoration:** the side plates carry engraved wheel/engine line art and visible tab slots.

These findings go into `docs/making/toy-motorcycle/video-analysis.md` (Q6, Q7, Q9 rows updated, marked 추정 where
not certain).

## Goals
1. Wide drum wheels: `mdf-wheel` width ≈ 2 U (radius stays 2), drawn as two disc faces with a darker recessed
   core and hub slots so it reads as layered MDF.
2. Box body: plates further apart (inner gap 3 U), longer cross pieces to match, a new `axle-5`.
3. Side plate looks like a motorcycle: refined own-design outline, engraved line art and slot marks on both faces.
4. Lesson steps 11–13 still assemble the new model; demo route and screenshots show it.

## Non-goals
- No new parts beyond `axle-5`; no split wheel (discs + crown hub as separate parts) — that is the later option B.
- No electrical parts in 3D, no motor/orange wheel model, no circuit or drive animation (owner decision 2026-12-16).
- No change to the webtoon, the step SVGs, worksheets or other lesson text except what steps 11–13 need.
- No GLB/Blender asset (ADR-08 stays).

## Anti-goals
- Do not trace the kit maker's outline or engraving. Silhouette and line art are our own simple design using only
  measured proportions.
- Do not change `axle-4` (also used by `gear-spinner-01`) or any other existing part's behaviour; every other lesson
  renders and validates exactly as before.
- Do not show anything that implies unconfirmed facts (polarity, battery size).

## Constraints
- `src/contracts/**` is Leader-owned. Engraving needs a contract change, recorded as **CR-9** in
  `docs/change-requests.md` and `docs/simulation-contract.md` §3. As with CR-8, the owner's approval of this design
  accepts CR-9 and the main session acts as Leader.
- Engine UI-independent; cross-layer imports through `index.ts`.
- Closing loops: dimensions computed on the grid, axle offsets multiples of `axialSteps` 0.5 U (see the CR-8 design).
- `pnpm verify` and `pnpm validate:content` green; bundle size check passes.

## Approaches (owner picked A)
- **A. Dimensions and shape only (chosen).** Same part list and step order; change catalog numbers, wheel drawing,
  plate outline and add engraving marks. Biggest visible gain, lowest risk.
- B. Split the wheel into discs + crown hub parts so wheel building becomes 3D assembly. Best lesson experience but the
  hub is not confirmed on the sheet (Q6) and it rewrites many steps; left for later.
- C. Add electrical parts as display-only models. Looks closest to a photo but reverses the owner's "mechanical only"
  decision and risks presenting unconfirmed wiring as fact.

## Design
### Contract (CR-9)
`GeometryRef` procedural, `profile` only, gains an optional decorative field:
```ts
marks?: { points: [number, number][]; closed?: boolean }[]   // polylines in the plate's local X/Y, U
```
Drawn as thin dark strokes slightly proud of both faces; no collider, no ports. Validation: only on `profile`,
each polyline ≥ 2 points, finite. Optional, non-breaking. Scene cache key includes `marks`.

### Catalog (`content/catalogs/making-parts.json`, Korean names in `making-parts.ko.json`)
- `mdf-wheel`: `width` 2, collider/size updated, new numeric param for the MDF drum look (e.g. `style: 1`; params are
  `Record<string, number>`, no contract change). `mechanics.wheel.radius` stays 2.
- `mdf-cross`: length between tabs = 3 U; ports moved to match.
- `mdf-side`: refined outline (still our own), slots unchanged in position unless the outline needs it, `marks` for
  wheel-arch rings, a fuel-tank/seat line and the slot outlines. **No engine or motor shape** (our call: it could hint at
  the motor position, which is still an estimate, Q7).
- New `axle-5` (length 5), same shape as other axles.
- Bump `catalogVersion` to 0.5.0.

Axle layout (0 = outer end of `axle-5`): stopper 0–0.5 · side A 0.5–1 · clearance · wheel 1.5–3.5 · clearance ·
side B 4–4.5 · stopper 4.5–5. Offsets: side A 0.5, wheel 1.5 (wheel centre 2.5), side B 4, stoppers 0 and 4.5.

### Scene (`src/scene/geometry.ts`)
- `wheel()` gains the MDF drum variant: two thin disc faces at the ends, a slightly smaller darker core between them,
  hub-slot marks on the faces.
- `profile()` draws `marks` as thin strokes on both faces.

### Engine / lesson
- `src/engine/demo-assemblies.ts`: `axle-5`, new offsets, side B position from the new gap.
- `content/labs/making/toy-motorcycle-01.json`: kit `axle-4` → `axle-5`; steps 12–13 `partId` and `axialOffset`
  values updated; step text only if it names sizes. Lesson `version` bumped (patch) and `updatedAt` set (our call).
- Production: this edits the published lesson in place on the feature branch. It reaches students only when the owner
  merges and asks for a deploy (CLAUDE.md); no new lesson id.
- Kit values: `kit.parts` lists 3D catalog parts in scene units (U), as `axle-4` did; `axle-5` is not a real-kit length
  claim. Real sizes stay 확인 필요 (`extraMaterials` unchanged).
- Step media: steps 11–13 have no step SVG (media exist for 02–10 and 14 only), so no drawing work.

## Tests
- Contract: `marks` accepted on `profile`, rejected elsewhere and with < 2 points.
- Scene: drum wheel bounding box width 2; `marks` add vertices; cache keys differ.
- Engine (`src/engine/toy-motorcycle.test.ts`): catalog 0.5.0 keeps all earlier parts; demo replays without errors;
  no collisions; the wheel is visible outside the plate silhouette below the plate's lower edge.
- Content: `toy-motorcycle-lesson.test.ts` goals replay against the new catalog; `gear-spinner-01` unchanged.
- E2E: `tests/e2e/toy-motorcycle-3d.spec.ts` regenerates `docs/qa/toy-motorcycle-3d*.png`.
- Done = tests green plus the owner's visual sign-off: the new screenshots side by side with local video frames
  (proportions are eyeballed from the 640×360 video, not measured; our call).

## Left to the builder
- Exact outline points and line-art polylines (own design).
- Drum shading details and the param name.
- Cross-piece width/height (may grow to read as a deck).
- Stroke thickness for marks.

## Follow-ups (owner requests, 2026-12-17)
- MDF wheels use a new darker `wood-dark` palette token so they read from the side.
- More detail: side plate outline 45 points (curved belly, tank, seat, tail, fork, handlebar) and 21 own-design marks
  (double fender lines, hub rings, fork, grip, headlight, tank + cap, seat, side panel, stripe, muffler + pipe, tail
  lamp, slot outlines; still no engine shape). Drum faces gain a rim groove and hub ring; six crown-hub prongs show in
  the gap between the face discs. `mdf-side` stays under the 20 000-vertex budget.
- Rear wheel (owner, 2026-12-17: it joins the motor and differs from the front wheel): new catalog part
  `mdf-wheel-rear` (catalog 0.6.0), same size, ports and colliders as `mdf-wheel`, with `ring: 1` — its +z face is a
  disc with a centre hole (0.32 R) under a wider ring (0.47 R), so the dark core shows through. The demo and lesson
  step 12 use it for the rear wheel; the kit lists one front and one rear wheel (lesson 0.1.4). Korean names
  「나무 앞바퀴」/「나무 뒷바퀴」. Inside the assembled body the ring face is hidden between the plates; it shows while
  the wheel is picked from the tray.
- Motor model (owner, 2026-12-17; source video 3:47–4:31): the rear wheel has no axle — the motor goes into side A's
  rear hole from outside and its orange wheel fits into the rear wheel's hole; only the front wheel uses the (single)
  axle. This reverses the earlier "no electrical parts in 3D" decision for the motor only: new primitive `motor`
  (CR-10) and part `motor-m` (catalog 0.7.0) — grey can, shaft and orange wheel in its own vertex colours on a white
  `defaultColor`, no terminals or wires. Ports: `mount` (motor-mount → mdf-side `motor-hole`, rigid) and `shaft`
  (motor-shaft → wheel `axle-hole`, revolute, so the rear wheel turns apart from the frame). `mdf-side`'s rear port is
  now `motor-hole` (hole r 0.5). Demo and lesson step 12 (motor + rear wheel), kit 1 axle / 2 stoppers / 1 motor,
  Q7 teacher notes closed (lesson 0.1.5). The assembled model has 10 parts.
- Policy (owner, 2026-12-17): the "no electrical parts in 3D" rule (content-spec D1) is **removed**. Electrical parts
  may be modelled in 3D; there is still no circuit judgement (D2), and unconfirmed facts (polarity, battery size, how
  wires join) are not drawn. The non-goals above that cite the old rule are kept as history.
- Battery holder and switch (owner, 2026-12-17, after D1 was removed): new primitives `switch` and `holder` (CR-11) and
  parts `switch-m` (rocker switch, 2 pins, mounts rigidly in `mdf-side`'s new `switch-hole` at (7.2, 2.8), rocker
  outside) and `battery-holder` (empty 2-bay holder 5.2 × 1.4 × 3 U, tabs into both plates' new `slot-holder` at
  (5.5, 1.5), low between the wheels; the real kit's holder board is left out). Catalog 0.8.0. Lesson step 11
  (「몸체 조립하기」) fits them with the cross pieces; the kit lists them and they leave the extra materials (lesson
  0.1.7). The model has 12 parts; still no wires, no batteries (Q1) and no circuit judgement (D2).
- Step 4 removed (owner, 2026-12-17): lesson step `build-04-wheel-finish` (「뒷바퀴 마무리」) and its picture are
  deleted (lesson 0.1.8, 18 steps, assembly 34 min). The source video does fit a ring on the rear wheel, so the ring
  stays on the 3D rear wheel (`mdf-wheel-rear`, `ring: 1`) and in step 2's teacher note ("키트에 링이 있으면…"). Other
  step ids and picture badge numbers are unchanged, so number 4 is a gap; the app's "n / 18" now matches the badges
  from step 5 on.
- Five body pieces (owner, 2026-12-18; `docs/superpowers/specs/2026-12-18-motorcycle-five-body-pieces-design.md`): the
  plates are joined by 5 connecting pieces — rear and front upright outside the wheels, bottom, seat and handlebar flat
  (`mdf-side` slots `slot-rear`, `slot-front`, `slot-floor`, `slot-seat`, `slot-handle`; `slot-1`, `slot-2`,
  `slot-holder` removed). The outline gains a small front bumper (to x 14.1) so the front piece clears the front
  wheel, and a slightly wider handlebar. New part `mdf-floor` (3 × 0.5 × 3, 「바닥 연결 조각」) carries the battery
  holder underneath through new port types `holder-mount` → `holder-seat` (rigid); the holder no longer tabs into the
  plates. Catalog 0.9.0, lesson 0.1.10 (step 11; step 10's text: the holder goes on the bottom piece). 15 parts.
- Bottom piece slot and name (owner, 2026-12-18): the bottom piece now fits only its own slot — `mdf-floor` tabs use
  the new port type `tab-wide`, `mdf-side` `slot-floor` uses `slot-wide` (rigid pair), so a small piece can't go into the
  bottom slot and the bottom piece can't go into the others (catalog 0.9.1). The lesson and guides call it by its tray
  name 「바닥 연결 조각」 everywhere (lesson 0.1.11).
