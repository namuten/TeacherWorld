# Change Requests

Format (see `agent-team-contract.md` §3):

```
CR-<n> | from: A0x | contract: <file/type> | change: <diff sketch> | reason | consumers affected | breaking? y/n | decision: <accepted/rejected + date>
```

CR-1 | from: A01 | contract: `ConnectorPort` (`src/contracts/assembly/catalog.ts`) | change: add `through?: boolean` so a female hole accepts insertion from either face | reason: beam holes are two-sided; today a female axis is one-way | consumers: engine snap, making-parts.json | breaking? n (optional field) | decision: accepted and implemented by Leader at Stage 2 kickoff (2026-12-08); meaningful only on female ports (engine ignores it on male)

CR-2 | from: A03 | contract: `Variable` (`src/contracts/content/steps.ts`) | change: add optional `bands` (BandFilter); loader requires an expected observation for a band-limited dependent variable only in trials sharing a band | reason: gear-car `dv-effort` is g5-6 only | consumers: content-loader, A02 record table | breaking? n | decision: accepted and implemented by Leader (2026-12-08)

CR-3 | from: A03 | contract: `AssembleStep.goalOverride` semantics | change: clarify as APPEND to compiled goals (not replace) | reason: ambiguity in architecture §4 | consumers: content-loader (Stage 2 compile), A01 validator | breaking? n | decision: accepted (2026-12-08)

CR-4 | from: A01 | contract: `CameraPresetId` (`src/contracts/assembly/geometry.ts`), `AssemblyStepGoal.camera` | change: enum overview/front/top/side-left/side-right/back/iso (iso = alias of overview); content validated against it | reason: content used presets the scene lacked; silently fell back | consumers: scene (must implement all), A02 mapper, content | breaking? n for current content | decision: accepted and implemented by Leader (2026-12-08)

CR-5 | from: A03 | contract: `ContentConnection` (`src/contracts/content/steps.ts`), `compileAssembly`, `EngineCommand.connect` | change: (a) add `axialOffset?: number` to `ContentConnection` (U from male port origin, multiple of the compatibility's `axialSteps`) and pass it through to the `connect` command; (b) make `orient` (already in content) reach the engine — either add `orient?: 0|1|2|3` to the `connect` command (spin of the male cluster about the female axis before alignment) or have compile emit a `rotatePart` before `connect`; define orient 0 = engine canonical snap | reason: the exemplars stack several parts on one shaft (gear-car rear axle: wheel 0, beam 1, gear 3.5, beam 6, wheel 7; stable-tower pin-long: beam 0, beam 1, brace 2) and need perpendicular beams on revolute pins (stable-tower corners). Without both fields the reference build is ambiguous and loop-closing connections (build-03/04 front axle, build-04 top beam) cannot be satisfied deterministically | consumers: content-loader compile (Leader), engine connect (A01), A03 lessons | breaking? n (optional fields) | decision: accepted and implemented by Leader (2026-12-08) — option (b) chosen as `connect.orient?: 0|1|2|3` (quarter turns of the male cluster about the female axis after canonical alignment; 0 = canonical). A01 documents the canonical spin in `simulation-contract.md` and honours `axialOffset`/`orient` in `connect`; compileAssembly passes both through.

CR-6 | from: A02 | contract: `Variable` (`src/contracts/content/steps.ts`) | change: add `simOutput?: { key: string (SimOutputKey or scenario scalars key); target?: string; transform?: 'abs' \| 'signToSameOpposite' }` | reason: record table needs to map a dependent variable onto `SimOutputs` for the "시뮬레이션 값 넣기" button | consumers: A02 record table, A03 experiment variables | breaking? n (optional) | decision: accepted and implemented by Leader (2026-12-08); A03 fills it for dependent variables of simulated experiments

CR-7 | from: A02 | contract: `Lesson` (`src/contracts/content/lesson.ts`) | change: add optional `webtoon { title, pages: MediaRef[] (image only, min 1), credit? }`; reserve step id "webtoon" | reason: student-facing review webtoon page per lesson | consumers: content-loader, features/webtoon, lesson-overview | breaking? n | decision: accepted by owner (2026-12-14)
