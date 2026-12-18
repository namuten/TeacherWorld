# Toy motorcycle five body pieces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The 3D toy motorcycle body is joined by 5 connecting pieces (뒤, 앞, 바닥, 안장, 운전대), with the battery holder hanging under the bottom piece, and the lesson says so.

**Architecture:** Catalog data only (no contract change: port types are an open set in the catalog). `mdf-side` gets five slots and a longer front; new part `mdf-floor` carries the holder through a new `holder-mount` → `holder-seat` joint. The engine demo and lesson step 11 replay the same build; upright pieces use `orient: 1`.

**Tech Stack:** JSON content + zod validation, pure-TS engine, Vitest, Playwright, Python design-doc generator.

**Spec:** `docs/superpowers/specs/2026-12-18-motorcycle-five-body-pieces-design.md`

## Global Constraints

- Catalog `catalogVersion` 0.9.0; lesson `version` 0.1.10, `updatedAt` 2026-12-18.
- Positions (plate-local U, rear wheel centre (0, 0), front wheel centre (11, 0), wheel radius 2), slot ports keep the existing slot shape (`type` slot, female, `position[2]` 0.25, `axis` [0, 0, −1], `depth` 0.5, `spin` none, `through` true):
  `slot-rear` (−2.5, 1.0) up [0,1,0] · `slot-front` (13.6, 0.15) up [0,1,0] · `slot-floor` (5.5, 1.5) up [1,0,0] · `slot-seat` (1.0, 3.6) up [1,0,0] · `slot-handle` (12.4, 5.75) up [1,0,0].
- Instance ids: `cross-rear`, `cross-front`, `cross-floor` (`mdf-floor`), `cross-seat`, `cross-handle`; upright pieces connect with `orient: 1`.
- Student text in Korean; no battery size, voltage or polarity (test `FORBIDDEN`); assemble instructions fit 24 chars × 3 lines.
- No commit/push without the owner; propose the message. Never commit source-video frames.

## Review Focus

1. A student snapping pieces in step 11 by hand (any quarter turn, any of the 4 identical `mdf-cross`) must still complete the step: goals bind by part, not instance → covered by the existing compile + `connected` goals; check in the e2e demo replay of step 11.
2. A slot footprint drawn outside the plate outline would show a piece poking out of the silhouette → Task 1 outline-containment test.
3. The longer body at step 14's auto-stop must stay inside the frame → Task 2 screenshot check (lower `crankTurns` if not).
4. Steps 12–14 build on step 11's end state; a changed step 11 must not break their start states (15-part step 14, 8-part→ step 13 start) → Task 2 lesson tests.
5. The tray for step 11 lists 4 identical cross pieces plus the bottom piece; names must read 「연결 조각」/「바닥 연결 조각」 → Task 2 name check in the ko catalog.

---

### Task 1: Catalog 0.9.0 and the engine demo

**Files:**
- Modify: `content/catalogs/making-parts.json`, `content/catalogs/making-parts.ko.json`
- Modify: `src/engine/demo-assemblies.ts`
- Test: `src/engine/toy-motorcycle.test.ts`

**Interfaces:**
- Produces: part `mdf-floor` (ports `tab-a`, `tab-b`, `holder-seat`); `battery-holder` port `mount`; `mdf-side` ports `slot-rear`, `slot-front`, `slot-floor`, `slot-seat`, `slot-handle` (old `slot-1`, `slot-2`, `slot-holder` removed); port types `holder-mount`, `holder-seat` with compatibility `{male: 'holder-mount', female: 'holder-seat', joint: 'rigid'}`.

- [ ] **Step 1: Update the engine tests (RED)**
  - Describe title and version → `catalog 0.9.0`; `NEW_PARTS` adds `mdf-floor`.
  - Holder test: `holder.ports.map(q => [q.id, q.type])` equals `[['mount', 'holder-mount']]`; compatibility contains the holder pair; `mdf-side` port ids contain the five new slots and none of `slot-1`, `slot-2`, `slot-holder`.
  - Counts: `mdf-cross` 4, `mdf-floor` 1 (total 15 instances).
  - Replace the cross-piece block in "puts both wheels 11 U apart…" with: for each of the five pieces, `portWorldPose(tab-a).position` ≈ `[sx, sy + 2, −0.25]` and `tab-b` z ≈ −3.25 (sx, sy from Global Constraints).
  - New `it('joins the plates with five pieces: rear and front upright outside the wheels; floor, seat and handlebar flat')`: rotate local [1,0,0] by each pose — `cross-rear`/`cross-front` → |y| ≈ 1, others → |x| ≈ 1; `cross-rear` tab-a x < rear wheel x − 2; `cross-front` tab-a x > front wheel x + 2.
  - Holder test: holder position ≈ `[5.5, 2.55, −1.75]`; its only connection is `mount` → `cross-floor.holder-seat`, rigid.
  - New `it('keeps every slot footprint inside the side plate outline')`: for each slot port, corners `p ± up·w/2 ± perp·0.25` (w = 3 for `slot-floor`, else 1; perp ⟂ up in XY) are inside `mdf-side`'s outline (ray-cast point-in-polygon helper in the test file).
  - Cross-piece tab joints test: `tabs.length` ≥ 8.
- [ ] **Step 2: Run** `pnpm vitest run src/engine/toy-motorcycle.test.ts` — Expected: FAIL (version 0.8.0, unknown ports).
- [ ] **Step 3: Catalog**
  - `mdf-side` outline: replace the front points `[12.4,-1],[12.8,-0.6],[13.0,0],[12.9,0.7]` with a bumper `[13.7,-1],[14.05,-0.65],[14.1,0.3],[13.85,0.95],[13.2,1.25]` (keep `[12.6,1.3]` onward); widen the handlebar: `[11.8,5.9]`→`[11.7,6.05]`, `[12.5,5.3]`→`[12.55,5.2]`, `[13.1,5.6]`→`[13.15,5.45]`. `size` [17.1, 7.3, 0.5], collider centre [5.55, 2.65, 0], size [17.1, 7.3, 0.5].
  - Marks: drop the `slot-1`/`slot-2` rectangles and the grip line `[[12.3,5.7],[12.95,5.95]]`; stripe `[3.6,1.7]→[7.4,1.7]` moves to y 1.9; add a closed rectangle per slot (the footprint from Step 1).
  - Ports: remove `slot-1`, `slot-2`, `slot-holder`; add the five slots.
  - `mdf-floor`: copy of `mdf-cross` with `params.width` 3, `size` [3, 0.5, 3], collider centre [1, 0, 1] size [3, 0.5, 3], tabs at x 1 (`[1,0,2.5]`, `[1,0,-0.5]`), plus female `holder-seat` at [1, −0.25, 1], axis [0,1,0], depth 0, spin none. (The `plate` primitive's geometry spans x −0.5…2.5.)
  - `battery-holder`: ports → one male `mount` (`holder-mount`) at [0, 0.7, 0], axis [0,1,0], depth 0, spin none; drop `portSymmetry`.
  - `portTypes` + `holder-mount`, `holder-seat`; compatibility pair; `catalogVersion` 0.9.0.
  - ko: `mdf-floor` → `{"g1-2": "바닥 연결 조각", "all": "바닥 연결 조각(MDF)"}`.
- [ ] **Step 4: Demo** `toyMotorcycle()`: `link` gains an optional `orient`; five pieces via `cross(id, part, slot, orient?)` (`cross-rear` `slot-rear` 1, `cross-front` `slot-front` 1, `cross-floor` `mdf-floor` `slot-floor`, `cross-seat` `slot-seat`, `cross-handle` `slot-handle`); holder `link('holder','mount','cross-floor','holder-seat')`. Update the doc comment.
- [ ] **Step 5: Run** the engine test file, then `pnpm test` — Expected: engine file PASS; other failures only in the lesson tests Task 2 owns (`toy-motorcycle-lesson.test.ts`, content validation).

### Task 2: Lesson 0.1.10 (step 11, step 10, kit) and its tests

**Files:**
- Modify: `content/labs/making/toy-motorcycle-01.json`
- Test: `src/content-loader/toy-motorcycle-lesson.test.ts`, `tests/e2e/toy-motorcycle-3d.spec.ts`, `tests/e2e/toy-motorcycle-lesson.spec.ts`

**Interfaces:**
- Consumes: Task 1's part, port and slot ids.

- [ ] **Step 1: Tests (RED)**
  - `FINAL_PARTS`: `mdf-cross` 4, `mdf-floor` 1.
  - The step 11 test: kit `mdf-cross` 4, `mdf-floor` 1; step 11 adds `mdf-floor`; `instruction` for every band contains `연결 조각 5개`; ko catalog names `mdf-cross` 「연결 조각」 and `mdf-floor` 「바닥 연결 조각」 (g1-2).
  - Step 14 start: 15 instances.
  - e2e: `parts 15` and the title in `toy-motorcycle-3d.spec.ts`; the "12-part build" comment in the lesson spec → 15.
- [ ] **Step 2: Run** `pnpm vitest run src/content-loader/toy-motorcycle-lesson.test.ts` — Expected: FAIL (counts).
- [ ] **Step 3: Lesson JSON**
  - Step 11 `addParts`: side-a, side-b, the five pieces, switch, holder. Connections in order: for each piece `tab-a`→side-a slot (`orient: 1` for rear and front), `tab-b`→side-b slot; switch `mount`→side-a `switch-hole` (`axialOffset` 0); holder `mount`→`cross-floor` `holder-seat`.
  - Instructions: g1-2 「옆판에 스위치를 끼우고, 연결 조각 5개로 옆판 2장을 이어요.」 · g3-4 「옆판 구멍에 스위치를 끼워요. 연결 조각 5개를 옆판 홈에 끼워요.」 · g5-6 「스위치를 끼우고, 연결 조각 5개의 양 끝을 옆판 홈에 끼워요.」
  - Hints: h1 「연결 조각은 앞, 뒤, 바닥, 안장, 운전대 자리에 하나씩 들어가요. 앞과 뒤 조각은 세워서 끼워요.」 · h2 「스위치는 빨간 쪽이 옆판 바깥으로 보이게 끼워요. 건전지 홀더는 바닥 조각 아래, 두 바퀴 사이에 붙여요.」
  - Step 11 notes: 「옆판 2장을 연결 조각 5개(앞, 뒤, 바닥, 안장, 운전대)로 잇습니다. 영상 도안 판에도 직사각형 조각이 5개 있습니다(Q11). 화면은 바닥 조각만 크게, 나머지 4개는 같은 크기로 나타냅니다.」 · 「건전지 홀더는 10단계에서 바닥 조각에 붙여 두고, 바닥 조각째로 몸체에 끼웁니다. 화면의 스위치와 홀더는 전선 없는 모형이고, 홀더에는 건전지를 그리지 않았습니다(Q1).」
  - Step 10: prompts 「홀더를 바닥 조각에 꾹 눌러 붙여요.」 (g1-2) / 「건전지 홀더를 바닥 연결 조각에 맞춰 꾹 눌러 붙여요.」 (all); alt 「빈 건전지 홀더를 나무 바닥 조각 위에 눌러 붙이는 그림. 바닥 조각에는 양면테이프가 붙어 있어요. …」 (rest unchanged).
  - Kit `mdf-cross` 4, `mdf-floor` 1 (after `mdf-cross`); `observe-parts` `partIds` adds `mdf-floor` after `mdf-cross`; version/updatedAt.
- [ ] **Step 4: Run** the lesson test, `pnpm validate:content`, then `pnpm test` — Expected: all PASS.
- [ ] **Step 5: Framing** — run both motorcycle e2e specs (chromium); look at `docs/qa/toy-motorcycle-test-drive-end.png`, `toy-motorcycle-3d-side.png`, and a step 11 end shot. If the auto-stop pose touches the frame edge, lower `crankTurns` (1.25 → 1.1) and re-run.

### Task 3: Docs, design doc, verify

**Files:**
- Modify: `docs/superpowers/specs/2026-12-17-toy-motorcycle-3d-realism-design.md` (follow-up bullet), `docs/making/toy-motorcycle/{content-spec,assembly-guide,teacher-guide,video-analysis}.md` (Q11 and step 11 rows), `scripts/lesson-designs/tips.py` (aliases for the five pieces; build-11 tip; the stale build-14 tip about a four-panel picture), regenerated `docs/lesson-designs/toy-motorcycle-01.md` (`python3 scripts/lesson-designs/design.py`).

- [ ] **Step 1:** Edit the docs: Q11 → 「연결 조각 5개(앞, 뒤, 바닥, 안장, 운전대) 확인(소유자, 2026-12-18). 빗살 조각 용도는 미확인」; content-spec step 11 row 3D state → 3D 조립(연결 조각 5개).
- [ ] **Step 2:** Regenerate the design doc; `git diff --stat` shows only the motorcycle doc changing.
- [ ] **Step 3:** `pnpm verify` — Expected: exit 0. Restore unrelated `docs/qa/*.png` rewrites (keep `toy-motorcycle-*`).
- [ ] **Step 4:** Stage; report to the owner in Korean with screenshots; propose the commit message.
