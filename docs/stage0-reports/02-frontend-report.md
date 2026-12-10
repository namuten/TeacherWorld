# Stage 0 Report — Agent 02 Frontend / UX

Status: Draft — for Team Leader review. Companion: `docs/ui-design-guide.md` (detailed spec).

## 1. Reference analysis

Method: `curl` of the HTML shell plus the main JS chunks, read as text only, to learn **structure**: routes, lesson data shape, controls, keyboard handling. No browser was used, so I saw no rendered visuals, animation timing or touch behaviour. Nothing was copied (visuals, CSS or code); the notes below describe patterns only.

### 1.1 Backcountry 101 (`?lesson=forage`)
Observed:
- **Deep link granularity:** the query parameter `?lesson=<id>` selects a lesson. I saw no URL that selects a single stage or step, so a refresh restarts the lesson.
- **Lesson data shape:** a lesson is `{id, topic, kind, title, course, intro{title,text}, stages[], complete}`. `forage` has `kind:"explore"`, with one stage per subject (5 plants). Each stage has `verdict`, `desc`, `features[{icon,text,anchor}]`, `explanation[]` and `tips[]`. Procedural lessons use stages, then `steps[{label, icon, callout{anchor,text}, run(timeline)}]`, which are scripted 3D animations per step.
- **Anchor-based callouts:** text items refer to named 3D anchors (`blackberry.berry`). A DOM callout (a line, a marker and a label) is drawn from the projected anchor position. This works well for "observe" phases.
- **Guide card tabs:** Instructions / Explanation / Tips, plus a fullscreen-expand button on the card. This puts content at increasing depth without leaving the 3D view.
- **Stage track:** a horizontal row of stage cards with prev/next buttons, and a lesson-title button that opens a lesson picker dialog (`L`).
- **Playback toolbar:** rotate view ±45°, a compass button to reset the view, restart, play/pause, and playback speed (1×…).
- **Keyboard:**

  | Key | Action |
  |---|---|
  | `Space` | play/pause |
  | `←` / `→` | rotate the camera |
  | `Home` | go to the first stage |
  | `L` | lesson picker |
  | `Esc` | close or deselect |

  Arrow keys work as roving focus inside card lists. Shortcuts are ignored when a modifier key is held or a `<select>` has focus.
- **Feedback:** a course progress bar with a count, a polite `aria-live` toast, and a "Lesson complete — …" message.
- **Accessibility:** the canvas has `aria-label`; buttons have `title` text that includes the shortcut.

### 1.2 ESP32 Labs (ionloft.com/esp-labs; canonical esp-labs-web.vercel.app)
Observed:
- **Router:** `createHashRouter`. Routes: `/`, `tracks/:trackId`, `lessons/:lessonId`, `lessons/:lessonId/code`, `parts`, `pins`, `datasheet`, `settings`, `*`. Each route is lazy-loaded. Hash routing suits static hosting, which confirms our choice.
- **Tracks:** a track groups lessons and has a colour, a blurb, and `planned:true` for tracks not yet available. This is the same idea as our disabled Plant/Animal/Insect labs.
- **Lesson page:** goal → numbered explain panels → wiring → a **step checklist**. Each step has a checkbox, saved to localStorage as `esp-ticks`. The last lesson (`esp-lesson`) and the chosen variant per lesson (`esp-variants`) are saved too.
- **Lesson variants:** one lesson can have alternative versions (`variants[{key,label,short}]`), chosen with an `aria-pressed` segmented control. This is a good model for grade-band text variants.
- **Status badges:** done / works / built / planned, shown with a legend. Prev/next lesson links.
- **3D stage toolbar:** turn left/right, zoom in/out, recenter. Loading, **failed** and hint states are distinct, so a WebGL failure degrades gracefully. Pointer and wheel handling is custom.
- **Simulations:** a `use-stepper` hook plus a `StepCaption` component, giving stepped animations with captions.
- **Content and i18n:** content is fetched as JSON (react-query with static staleTime). i18next with 12 locales, including RTL.

### 1.3 Not observed
- Rendered layout and visual hierarchy, motion, touch gestures, real step pacing.
- Any quiz or assessment pattern. **Neither site has one**, so our quiz/wrap-up phase has no reference.
- Any teacher or presenter features. Both sites are built for self-paced learners, so teacher-led operation is our own design.

### 1.4 Patterns to adopt (adapted, not copied)
1. Lesson → steps as data, with every element addressed by **string anchor IDs** that the 3D scene resolves.
2. Anchor-projected callouts for observe steps.
3. Tabbed instruction panel with depth levels: Instruction → Hint → Explanation.
4. Camera toolbar: rotate / zoom / reset, plus clear loading, error and fallback states.
5. Hash router, lazy routes, `planned`/disabled categories, localStorage for last position.
6. Variants inside one lesson, used for grade bands.

### 1.5 Patterns to avoid
- Arrow keys rotating the camera. Presenter remotes send arrows and PageUp/PageDown, so in our app **arrows move between steps**. Camera rotation moves to `Q`/`E`.
- Lesson-level-only deep links. We link down to the step.

## 2. Recommendations (summary — see the UI guide for detail)

1. **Router:** react-router 8, library mode with `createHashRouter`. Do not use framework mode or SSR. Bundle cost is acceptable and we get lazy routes and loaders. Fallback: a ~100-line hash router, if the v8 API or bundle size disappoints at the Stage 1 spike.
2. **URL scheme:** `#/labs/:labId/lessons/:lessonId/:stepId?present=1`. Step IDs are **stable strings from content**, not indexes. The URL is the source of truth for lesson and step; stores mirror it.
3. **Lesson phases:** `intro | observe | assemble | experiment | explain | quiz | wrapup`, as an enum in contracts. A lesson may skip phases. `experiment` may include a "predict" (예상하기) prompt before the run, following the Korean 탐구 process.
4. **Teacher-led quiz:** the class answers aloud and the teacher reveals the answer. There is no per-student scoring. Optional answering on a handed-over tablet comes later.
5. **Layout:** the 3D viewport dominates. The instruction panel sits on the right, collapsible. The parts tray is at the bottom, shown only in assemble/experiment steps. A teacher control bar runs along the bottom. Presentation mode removes chrome, shows captions in large text and adds an auto-hiding control dock.
6. **Shortcuts:**

   | Key | Action |
   |---|---|
   | `→` `PageDown` `Space` | next step |
   | `←` `PageUp` | previous step |
   | `H` | hint |
   | `S` | solution (confirm) |
   | `R` | reset (confirm) |
   | `L` | lock |
   | `T` | timer |
   | `Z` | spotlight |
   | `F` / `F5` | presentation |
   | `Esc` | exit |
   | `B` / `.` | blank screen (matches the presenter remote) |
   | `?` | help |

7. **Readability:** at least 28px body text in presentation mode at 1080p, and at least 18px in the normal UI. Font weight ≥ 500 on projectors. Contrast 7:1 for instruction text. Touch targets ≥ 48px (56px preferred). Teacher font-scale setting: 100/125/150%.
8. **State:** zustand stores owned by the frontend:

   | Store | Contents | Persistence |
   |---|---|---|
   | `prefs` | teacher preferences | localStorage |
   | `lessonSession` | hints revealed, solution shown, quiz reveals, timer, lock | sessionStorage |
   | `ui` | panels, presentation flags, spotlight, overlays | not persisted |

   The engine store belongs to Agent 01. The UI reads it only through exported selectors and writes only through `dispatch(command)`.
9. **Typography:** Pretendard Variable (SIL OFL 1.1), self-hosted dynamic-subset woff2 (school networks often block CDNs). `word-break: keep-all` for Korean.
10. **Tailwind 4:** CSS-first `@theme` tokens in `src/ui/theme.css`. Semantic colour tokens, a per-lab accent and a per-phase colour. Light theme plus a `data-contrast="high"` projector variant.
11. **Motion:** CSS transitions and the View Transitions API for UI. GSAP only inside `src/scene` (camera and assembly choreography). Respect `prefers-reduced-motion` and the user setting, and forward that setting to the engine.
12. **i18n:** Korean-only. Student-facing text comes from content JSON. UI chrome strings live in a typed `src/ui/strings/ko.ts` dictionary used through `t(key)`. No i18next until a second locale is needed.

## 3. Workspace integration I need from Agent 01 (summary)
The full TS sketch is in the UI guide, §9. Requirements:
- `<Workspace stepConfig interaction onEvent />`, a controlled component. Changing `stepConfig.id` loads that step's start state.
- Engine API: `dispatch(cmd)`, `undo/redo`, `resetToStepStart`, `applySolution`, `beginPlacement(partId)`, `cancelPlacement`, `sim.start/stop/setSpeed`.
- Camera API: `setCameraPreset`, `resetCamera`, `rotateBy`, `zoomBy`, `focus(anchorIds)`.
- Highlighting: `highlight(anchorIds, style)`, `showGhost(solution)`.
- Callout support: `useAnchorScreenPosition(anchorId)`, so the DOM callout layer can position itself.
- Selectors: `goalProgress`, `isGoalSatisfied`, `canUndo`, `canRedo`, `isSimRunning`.
- Events: `ready`, `load-error`, `webgl-context-lost`, `part-placed`, `connection-made`, `invalid-action{reason}`, `goal-progress`, `goal-satisfied`, `sim-state`.
- **Tap-to-select, tap-to-place** as an alternative to drag. This is required for tablets and for accessibility, and it avoids conflicts with orbit gestures.
- `interaction: 'full' | 'view-only' | 'locked'`. Also `frameloop="demand"` when the scene is idle, to protect laptop GPUs.

## 4. Disagreements and proposed changes to the baseline
1. **`src/stores/` at the top level:** colocate feature stores (`src/features/lesson-player/session-store.ts`). Keep only cross-cutting `prefs` in `src/app/stores/`. Fewer cross-feature imports. Minor point; the Leader decides.
2. **Persistence:** the baseline says localStorage only. I also want **sessionStorage** for the in-progress lesson session, so an accidental F5 in class keeps revealed hints and timer state. There is still no backend.
3. **Grade selection:** make it a **segmented filter on the lesson list** (`?grade=3`, remembered in prefs), not a separate screen. This saves one click every class.
4. **GSAP:** keep it scoped to `src/scene`. Agent 01 should check whether drei `CameraControls` transitions make GSAP unnecessary in the MVP.
5. **Content contract additions** (for `src/contracts`):
   - stable `step.id` and `step.phase`
   - `hints[]` (progressive)
   - `solution`
   - `teacherNotes`
   - `durationMin`, `materials[]`, `objectives[]`
   - `altText` (a text description of the 3D state)
   - `callouts[{anchorId,text}]`
   - `quiz[]`
   - optional `variants` by grade band
6. **UI chrome strings** are not content. They live in `src/ui/strings`, typed. The baseline is silent on this.

## 5. Risks
- **School hardware:** integrated GPUs, 1366×768 at 125% Windows DPI (effective 1093×615), older iPads with tight WebGL memory. Mitigations: demand frameloop, a DPR cap (≤1.5), a low-quality toggle in settings, and a visible fallback when WebGL fails.
- **Projector washout:** low contrast and thin fonts. Mitigations: the high-contrast token set, weight ≥ 500, no meaning conveyed by colour alone.
- **Presenter remote variance:** some remotes send `PageUp`/`PageDown`, others arrows, others `F5`/`Esc`/`b`/`.`. We map all of them. Needs QA with 2–3 real remotes.
- **Fullscreen on iPadOS Safari:** support is partial and requires a user gesture. Fallback: a PWA manifest with `display: standalone`.
- **Gesture conflicts on touch:** orbit vs. drag placement. Mitigated by tap-to-place and by a two-finger orbit decision with Agent 01.
- **Student lock bypass:** browser back, swipe gestures, address bar. Lock mode can deter but cannot secure. Accept this and document it.
- **New major versions:** react-router 8, TS 7 and Vite 8 APIs must be verified in the Stage 1 spike.
- **Font size:** Korean font weight budget. A dynamic subset loads only the glyph chunks a page uses; preload only the UI weights.

## 6. Open questions for the Team Leader
1. Are lessons **per grade**, or **multi-grade with grade-band variants** (1–2 / 3–4 / 5–6)? This changes the lesson list and the content schema.
2. Student lock unlock gesture: a 2-second long-press in a corner (recommended), or an optional 4-digit PIN in settings?
3. Should the quiz support any student input in the MVP, or teacher reveal only?
4. Is sound needed (timer chime, success cue)? I propose off by default.
5. Hosting target: a plain static host, the school intranet, or file:// offline? Hash routing covers all of these. A PWA/offline cache is an extra decision.
6. Who writes `altText` and `teacherNotes`: the Science Designer?
7. Is pen annotation in scope for MVP? I propose Stage 2+.
8. Icon set: `lucide-react` (ISC), or a custom inline SVG set? This adds a dependency decision.
