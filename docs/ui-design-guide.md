# SciencePlay Lab — UI Design Guide

Status: **Accepted with amendments** (was: Draft)
> **Leader amendments (Stage 0):** accepted with changes — see `docs/stage0-contract.md` §2 (R6–R9, R11–R13, R18–R19) and `docs/architecture.md`. Where they disagree with this draft, they win.

Owner: Agent 02 (Frontend / UX). Scope: routes, screens, teacher controls, tokens, typography, sizing, components, state ownership, and the Workspace integration interface.
Sources: `docs/stage0-reports/00-leader-baseline.md`; reference analysis in `docs/stage0-reports/02-frontend-report.md`.

---

## 1. Principles
1. **The teacher drives.** Every screen can be operated from a keyboard or presenter remote at the front of the room. Students touch the app only during handover, which uses lock mode.
2. **Readable from the back row.** Large type, high contrast, and no information conveyed by colour alone.
3. **The 3D view is the protagonist.** Chrome stays thin and collapsible; presentation mode removes it.
4. **Content is data.** All student-facing text comes from `content/`. UI chrome strings come from `src/ui/strings/ko.ts`.
5. **Deep-linkable.** Every lesson step has a URL a teacher can bookmark.
6. **The UI never mutates assembly state.** It reads engine selectors and dispatches engine commands.

## 2. Information architecture & routes

Router: **react-router 8, library mode, `createHashRouter`**. It runs on any static host (or file share) with no rewrite rules. Routes are lazy-loaded per feature.

| Route (hash) | Screen | Notes |
|---|---|---|
| `#/` | Home / Lab picker | Four lab cards (Making enabled; Plant/Animal/Insect show "준비 중"), plus a "이어서 하기" card that resumes the last lesson and step |
| `#/labs/:labId?grade=1..5` | Lesson list | Grade is a segmented filter, remembered in prefs. A disabled lab shows a "준비 중" screen, not a 404 |
| `#/labs/:labId/lessons/:lessonId` | Lesson overview (teacher prep) | Objectives, duration, materials, step outline, teacher notes, and a "수업 시작" button |
| `#/labs/:labId/lessons/:lessonId/:stepId` | Lesson player | `stepId` is a stable content string |
| `…/:stepId?present=1` | Presentation mode | The same route with a flag, so a bookmark can open straight into presentation |
| `#/settings` | Teacher settings | Font scale, contrast, motion, sound, quality, lock unlock method, licenses |
| `*` | Not found | Link home |

Rules:
- The URL is the source of truth for `labId`, `lessonId`, `stepId`, `grade` and `present`. Stores derive from it; they never duplicate it as independent state.
- Moving to the next or previous step calls `navigate(..., { replace: false })`, so browser Back steps back.
- An unknown `stepId` redirects to the lesson's first step and shows a toast.
- The last position `{labId, lessonId, stepId, at}` is written to localStorage on every step change.

### Lesson phase model
`phase: 'intro' | 'observe' | 'assemble' | 'experiment' | 'explain' | 'quiz' | 'wrapup'`

| Phase | KR label | Purpose | Typical workspace mode |
|---|---|---|---|
| intro | 도입 | Hook question, goal of the class | view-only, cinematic camera |
| observe | 관찰 | Look at parts or a finished model; callouts on anchors | view-only + orbit |
| assemble | 조립 | Build step by step with the parts tray | full |
| experiment | 실험 | Predict (예상하기) → run the simulation → watch | full / sim controls |
| explain | 정리 | Why it works; highlight the key parts | view-only + highlights |
| quiz | 확인 문제 | Class answers aloud; teacher reveals | workspace optional |
| wrapup | 마무리 | Summary, what we learned, preview of the next lesson | view-only |

A lesson is an ordered list of steps. Each step has exactly one phase, and consecutive steps may share a phase. The phase stepper groups steps by phase.

## 3. Screen inventory (wireframe level)

### 3.1 Home / Lab picker (`#/`)
```
┌──────────────────────────────────────────────────────────────┐
│ SciencePlay Lab                                   [⚙ 설정]   │
├──────────────────────────────────────────────────────────────┤
│  ┌ 이어서 하기 ─────────────────────────────────────────┐    │
│  │ 만들기 실험실 · 3학년 · "도르래로 물건 들기" · 4/9 조립 │ ▶ │
│  └──────────────────────────────────────────────────────┘    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐         │
│  │ 만들기    │ │ 식물      │ │ 동물      │ │ 곤충      │         │
│  │ 실험실    │ │ 실험실    │ │ 실험실    │ │ 실험실    │         │
│  │  [시작]   │ │ 준비 중   │ │ 준비 중   │ │ 준비 중   │         │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘         │
└──────────────────────────────────────────────────────────────┘
```
Disabled cards are rendered with `aria-disabled` and reduced emphasis, keep their full label, and are still focusable so the "준비 중" text is announced.

### 3.2 Lesson list (`#/labs/making?grade=3`)
```
┌──────────────────────────────────────────────────────────────┐
│ ◀ 홈   만들기 실험실                                 [⚙]     │
│ 학년: [1] [2] [●3] [4] [5]                                   │
├──────────────────────────────────────────────────────────────┤
│ ┌────────────┐ ┌────────────┐ ┌────────────┐                 │
│ │ thumbnail  │ │ thumbnail  │ │ thumbnail  │                 │
│ │ 바퀴와 축   │ │ 도르래      │ │ 톱니바퀴    │                 │
│ │ 40분 · 9단계│ │ 40분 · 8단계│ │ 45분 · 10단계│                │
│ │ ✓ 수업함    │ │            │ │            │                 │
│ └────────────┘ └────────────┘ └────────────┘                 │
└──────────────────────────────────────────────────────────────┘
```
"✓ 수업함" means the teacher has already run this lesson; the flag is stored locally. Thumbnails are static images produced at build time, not live 3D.

### 3.3 Lesson overview (`…/lessons/:lessonId`)
```
┌──────────────────────────────────────────────────────────────┐
│ ◀ 목록   도르래로 물건 들기 · 3학년 · 40분                    │
├───────────────────────────────┬──────────────────────────────┤
│ 학습 목표                      │ 단계 구성                     │
│ • …                           │ 도입 1 · 관찰 2 · 조립 3 …    │
│ 준비물(실물 키트)               │ 1. 무엇을 들어 올릴까?        │
│ • …                           │ 2. 도르래 살펴보기 …           │
│ 교사용 메모 (접기/펼치기)        │                              │
├───────────────────────────────┴──────────────────────────────┤
│                         [▶ 수업 시작]  [⛶ 발표 모드로 시작]    │
└──────────────────────────────────────────────────────────────┘
```

### 3.4 Lesson player: desktop ≥ 1280 (1920×1080, 1366×768)
```
┌ TopBar (56–64px) ──────────────────────────────────────────────────────┐
│ ◀ 도르래로 물건 들기 │ 도입 ● 관찰 ● [조립 ●●○] 실험 ○ 정리 ○ 퀴즈 ○ │ ⏱ 03:00 │ ⛶ │ ⚙ │
├─────────────────────────────────────────────────────┬──────────────────┤
│                                                     │ StepPanel        │
│                                                     │ (360–440px)      │
│                 3D WORKSPACE                         │ ┌ 지시 │ 힌트 │ 설명 ┐
│        (callout layer over canvas)                   │ │ 4단계 / 9        │
│                                                     │ │ 큰 바퀴를 축에     │
│  ┌ view toolbar ┐                                    │ │ 끼워 보세요.       │
│  │ ⟲ ⟳ ＋ － ◎ │                                    │ │                  │
│  └──────────────┘                                    │ │ [💡 힌트 1/3]     │
│                                                     │ └──────────────────┘
├─────────────────────────────────────────────────────┴──────────────────┤
│ PartsTray (assemble/experiment only, 96–120px, collapsible)            │
│ [빔 ×4] [축 ×2] [바퀴 ×2] [도르래 ×1] …                                 │
├────────────────────────────────────────────────────────────────────────┤
│ TeacherControlBar (64–72px)                                            │
│ [◀ 이전]  [💡 힌트] [✔ 정답 보기] [↺ 처음부터] [↶][↷] [🔒 학생 모드]  [다음 ▶] │
└────────────────────────────────────────────────────────────────────────┘
```
- The StepPanel collapses into a 48px rail (`]` key), giving the canvas the full width.
- At 1366×768 the panel width is 360px, the tray is 96px, and the TopBar hides the phase labels and shows phase dots only (labels appear in a tooltip and in screen-reader text).

### 3.5 Lesson player: tablet landscape (1024–1279, e.g. 1180×820, 1280×800)
Same structure as desktop, with these changes:
- the panel is 320px
- the control bar puts secondary actions (undo, redo, reset) in a "더보기 ⋯" menu
- all targets are ≥ 56px

### 3.6 Lesson player: tablet portrait (768–1023)
```
┌ TopBar: ◀ 제목 · 4/9 · ⏱ · ⋯ ─────────┐
├────────────────────────────────────────┤
│                                        │
│            3D WORKSPACE                │
│              (≈ 55vh)                  │
├────────────────────────────────────────┤
│ StepPanel as bottom sheet (peek 30vh,  │
│ drag up to 70vh) — tabs 지시/힌트/설명   │
├────────────────────────────────────────┤
│ PartsTray strip (horizontal scroll)    │
├────────────────────────────────────────┤
│ [◀]  [💡] [✔] [🔒]              [▶]    │
└────────────────────────────────────────┘
```
Below 768px (`(max-width: 767.98px)`, `useIsPhone`) the teacher screens are not mounted. Every AppShell address shows the student **review hub** (`PhoneReviewHub`): lessons with a webtoon, grouped by lab, each linking to its webtoon page; a lab or lesson named in the URL comes first (「오늘 배운 수업」). Phones are a target only for this home-review flow (spec `docs/superpowers/specs/2026-12-16-phone-review-hub-design.md`).

### 3.7 Presentation mode (`?present=1`, fullscreen)
```
┌────────────────────────────────────────────────────────────────────────┐
│ 조립 4/9                                                      ⏱ 03:00 │  ← 32px phase chip; timer only if running
│                                                                        │
│                         3D WORKSPACE (full bleed)                       │
│                                                                        │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │  큰 바퀴를 축에 끼워 보세요.                         (caption ≥ 40px) │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│              ┌ ControlDock (auto-hide after 3s idle) ┐                 │
│              │ ◀  💡  ✔  ↺  🔒  ⏱  ▶                 │                 │
│              └───────────────────────────────────────┘                 │
└────────────────────────────────────────────────────────────────────────┘
```
- Overlays: **Blank screen** ("잠깐! 선생님을 봐요", toggled with `B`/`.`); **Spotlight**, a dim layer with a circular hole that follows the pointer (`Z`); **Timer** shown large in the centre when it reaches 0; **Hint card**, which slides in from the right.
- Quiz step in presentation mode: the question at ≥ 48px, choices as big numbered tiles (①②③④), then `S` (or `Enter`) for 정답 공개, which highlights the correct tile and shows the explanation.

### 3.8 Teacher settings (`#/settings`)
| Group | Settings |
|---|---|
| Display | 글자 크기 100 / 125 / 150%; 고대비 (projector); 3D 품질 (자동 / 낮음 / 높음) |
| Motion & sound | 움직임 줄이기 (default: follow OS); 효과음 (default off) |
| Student mode | Unlock method: long-press 2s (default) or a 4-digit PIN |
| Shortcuts | Read-only reference table |
| Data | Clear saved position and preferences |
| Info | Version, open-source licenses (Pretendard OFL, etc.) |

## 4. Teacher controls & keyboard / remote shortcuts

Shortcuts are global within the player. They are ignored when focus is in an `input`, `textarea`, `select` or `[contenteditable]`, and when a modifier key is held, except for the documented `Ctrl`/`Cmd` combinations.

| Action | Keys | Button | Notes |
|---|---|---|---|
| Next step | `→` `PageDown` `Space` `N` | 다음 ▶ | Remote "next". On the last step, goes to wrap-up or a summary dialog |
| Previous step | `←` `PageUp` `P` | ◀ 이전 | Remote "back" |
| First / last step | `Home` / `End` | — | |
| Jump to phase | `1`…`7` | Phase stepper click | Goes to the first step of that phase |
| Reveal next hint | `H` | 💡 힌트 | Progressive; shows a "1/3" counter |
| Show solution / reveal quiz answer | `S` | ✔ 정답 보기 | Ghost overlay of the solution (assemble) or the correct choice (quiz). A confirm toast appears only for `applySolution` |
| Reset step | `R` | ↺ 처음부터 | Opens a confirm dialog, then `engine.resetToStepStart()` |
| Undo / redo | `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z`, `Ctrl+Y` | ↶ ↷ | Engine commands |
| Lock / unlock student mode | `L` | 🔒 학생 모드 | See §4.1 |
| Timer | `T` (toggle panel) | ⏱ | Presets 1/3/5/10 min; `Shift+T` starts or pauses |
| Spotlight | `Z` | — | `Esc` closes |
| Blank screen | `B` `.` | — | Remote "blank" button |
| Presentation mode | `F` `F5` | ⛶ | Fullscreen API with a user gesture. `Shift+F5` also enters |
| Exit overlay / presentation | `Esc` | — | Closes the topmost overlay first |
| Rotate camera | `Q` / `E` | ⟲ ⟳ | 45° steps (camera API) |
| Zoom | `+` / `-` | ＋ － | |
| Reset camera | `0` / `C` | ◎ | Returns to the step's camera preset (fallback: overview) |
| Toggle side panel | `\` | — | Changed in Stage 4: `[` / `]` (with or without Shift) rotate the selected part in the scene |
| Rotate selected part | `[` / `]`, `Shift+[` / `Shift+]` | 옆으로 / 세워 돌리기 | 90° steps (scene) |
| Camera preset | — | camera buttons | Buttons only: `1`…`7` jump to a phase |
| Shortcut help | `?` | ⚙ → 단축키 | Overlay |

Debounce: repeated next/prev keypresses within 250 ms are ignored, so a held key or a double-sent remote click does not skip steps. `e.repeat` is ignored for every action except zoom.

### 4.1 Student mode (lock)
- **On:** the teacher control bar is replaced by a minimal "학생 모드" badge. Next/prev, solution, reset, settings and navigation are all hidden. The workspace keeps the interaction level set for the step. Keyboard step shortcuts are disabled.
- **Off:** long-press the badge for 2 s (a radial progress shows), or enter the PIN if one is configured.
- It also guards against accidental navigation: `beforeunload` and a Back-button intercept show "선생님께 말씀하세요".
- This is a deterrent, not security. Document it as such.

### 4.2 Session behaviour
- Hint reveals, solution-shown state, quiz reveals and the timer are per lesson session. They are saved in sessionStorage, so they survive F5 and are lost when the tab closes.
- Moving to a step does not reset its hints. "↺ 처음부터" resets the workspace only. "수업 다시 시작" on the overview page clears the session.

## 5. Sizing & readability rules

Assumed viewing: a 1080p projector or 65–75" TV, last row ≈ 7–9 m away.

| Element | Normal UI (1920) | Normal UI (1366) | Presentation (1080p) | Tablet |
|---|---|---|---|---|
| Body / instruction text | 22px | 18px | **≥ 40px caption**, ≥ 28px panel body | 18–20px |
| Step title | 32px | 26px | 48–56px | 24px |
| UI labels / buttons | 18px | 16px | 24px | 18px |
| Minimum anywhere | 16px | 14px (meta only) | 24px | 16px |
| Touch / click target | ≥ 48px | ≥ 44px (mouse) | ≥ 56px | **≥ 56px** (48px absolute min) |
| Gap between adjacent targets | ≥ 8px | 8px | 12px | ≥ 12px |

Additional rules:
- Sizes are `rem`-based. The teacher font scale sets `html { font-size }` to 100%, 125% or 150% via `data-scale`. Use fluid `clamp()` only for presentation captions.
- Contrast: WCAG 2.2 AA minimum everywhere (4.5:1 text, 3:1 UI). **Instruction and caption text targets 7:1.** The high-contrast token set raises everything to 7:1 and thickens borders to 2px.
- Weight: body ≥ 500 and headings 700 when projecting, because thin strokes vanish on projectors.
- Never encode a state by colour alone. Pair colour with an icon, text or pattern; correct and incorrect are shown as ✓/✕ plus a colour.
- Focus ring: 3px solid with a 2px offset, `--color-focus`, always visible when navigating by keyboard (`:focus-visible`).
- Line length is at most 32 Korean characters per caption line in presentation. Keep 1.5 line-height for body text and 1.25 for headings.

## 6. Design tokens (Tailwind 4, CSS-first)

All tokens live in `src/ui/theme.css` via `@theme`. Components use only semantic tokens; raw palette values stay internal to the theme file. The hex values below are placeholders to be tuned and contrast-checked in Stage 1; they are not a visual design.

```css
@import "tailwindcss";

@theme {
  /* palette (internal) */
  --color-neutral-0: #ffffff;  --color-neutral-50: #f6f7f9; /* … */ --color-neutral-900: #14171c;

  /* semantic */
  --color-surface: var(--color-neutral-0);
  --color-surface-muted: var(--color-neutral-50);
  --color-ink: var(--color-neutral-900);       /* ≥ 7:1 on surface */
  --color-ink-muted: #4a5260;                   /* ≥ 4.5:1 */
  --color-border: #d5d9e0;
  --color-accent: #1f5fd1;                      /* primary action */
  --color-accent-ink: #ffffff;
  --color-focus: #ff9e1b;
  --color-success: #1a7f45; --color-warning: #a35b00; --color-danger: #c22b2b; --color-info: #1f5fd1;
  --color-viewport-bg: #e9edf2;                 /* 3D clear colour hint, shared with scene */

  /* lab accents */
  --color-lab-making: #e0612b; --color-lab-plant: #2f8f4e;
  --color-lab-animal: #9a6a2f; --color-lab-insect: #7a4fc2;

  /* phase colours (always paired with label + icon) */
  --color-phase-intro: …; --color-phase-observe: …; --color-phase-assemble: …;
  --color-phase-experiment: …; --color-phase-explain: …; --color-phase-quiz: …; --color-phase-wrapup: …;

  /* type */
  --font-sans: "Pretendard Variable", Pretendard, system-ui, -apple-system, "Apple SD Gothic Neo",
               "Malgun Gothic", sans-serif;
  --text-caption-present: clamp(2.25rem, 3.7vh, 3.5rem);
  --text-title-present: clamp(3rem, 5vh, 4rem);

  /* sizing */
  --spacing-target: 3rem;      /* 48px */
  --spacing-target-lg: 3.5rem; /* 56px */
  --radius-ui: 0.75rem; --radius-card: 1.25rem;

  /* motion */
  --ease-standard: cubic-bezier(.2, 0, 0, 1);
  --duration-fast: 120ms; --duration-base: 200ms; --duration-slow: 320ms;

  /* breakpoints */
  --breakpoint-md: 48rem;   /* 768  tablet portrait */
  --breakpoint-lg: 64rem;   /* 1024 tablet landscape */
  --breakpoint-xl: 80rem;   /* 1280 laptop (1366) */
  --breakpoint-2xl: 100rem; /* 1600 classroom display (1920) */
}

:root[data-contrast="high"] { --color-ink-muted: var(--color-neutral-900); --color-border: #5a6270; /* … */ }
:root[data-scale="125"] { font-size: 125%; }
:root[data-scale="150"] { font-size: 150%; }
```
- Z-index layers, as named utilities: `canvas 0`, `callouts 10`, `panels 20`, `controlbar 30`, `overlay 40` (spotlight, blank), `dialog 50`, `toast 60`.
- Use container queries (`@container`) inside StepPanel and PartsTray, so they adapt to the panel's width rather than the viewport's.
- MVP has a light theme only, plus high contrast. Dark mode is deferred, because a light UI reads better in lit classrooms.

## 7. Typography (Korean)
- **Pretendard Variable**, SIL Open Font License 1.1. It may be bundled and self-hosted. Include the OFL text in the licenses screen. Use the **dynamic-subset woff2** build from the `pretendard` npm package, so only the unicode-range chunks a page needs are loaded. Self-host it; do not use a CDN.
- Preload only the Latin and core Hangul subset chunk. Use `font-display: swap` with metric-compatible fallbacks: Apple SD Gothic Neo on Apple devices, Malgun Gothic on Windows.
- Korean text rules: `word-break: keep-all; overflow-wrap: anywhere; line-break: strict;`. Headings use `text-wrap: balance`, body text uses `text-wrap: pretty`.
- Use tabular numerals (`font-variant-numeric: tabular-nums`) for the timer and step counters.
- For grades 1–2, content may supply short-sentence variants. The UI does not change fonts by grade, only size (+1 step in the scale).

## 8. Component inventory

### `src/ui` (design-system primitives, no domain knowledge)
| Component | Notes |
|---|---|
| `Button` | Variants: primary / secondary / ghost / danger. Sizes: md 48, lg 56, xl 72. Optional `shortcut` prop rendered as `Kbd` in the tooltip |
| `IconButton` | Requires `label` (used as `aria-label`) |
| `Toggle` | |
| `SegmentedControl` | Grade filter; `aria-pressed` |
| `Tabs` | Roving `tabindex`, arrow keys inside the tablist only |
| `Panel` | Collapsible, with rail state |
| `BottomSheet` | Tablet portrait |
| `Dialog`, `ConfirmDialog` | Native `<dialog>`, focus trap |
| `Toast` | `aria-live="polite"` |
| `Tooltip` | Hover and focus; desktop only |
| `Kbd`, `Badge`, `Card` | |
| `ProgressDots` | |
| `Spinner`, `Skeleton` | |
| `EmptyState`, `ErrorState` | |
| `VisuallyHidden` | |
| `Icon` | Inline SVG set; see open question on lucide |
| `strings/ko.ts` and `t()` | Typed UI chrome dictionary |

### `src/features`
| Feature | Components |
|---|---|
| `lab-picker/` | `LabPickerPage`, `LabCard`, `ResumeCard` |
| `lesson-list/` | `LessonListPage`, `GradeFilter`, `LessonCard` |
| `lesson-overview/` | `LessonOverviewPage`, `StepOutline`, `TeacherNotes` |
| `lesson-player/` | `PlayerPage` (route component), `PlayerShell` (layout), `TopBar`, `PhaseStepper`, `StepPanel` (tabs 지시/힌트/설명), `HintStack`, `ObservationList`, `CalloutLayer` (DOM callouts positioned from `useAnchorScreenPosition`), `PartsTray`, `PartTile`, `SimControls`, `QuizPanel`, `QuizChoiceTile`, `WrapUpPanel`, `TeacherControlBar`, `WorkspaceFallback` (WebGL failed: static image plus text), `session-store.ts` |
| `presentation/` | `PresentationShell`, `ControlDock`, `CaptionBar`, `BlankScreen`, `Spotlight`, `TimerOverlay`, `useFullscreen` |
| `teacher-tools/` | `TimerPanel`, `timer-store.ts` (or inside the session store), `StudentLockBadge`, `UnlockGesture` |
| `shortcuts/` | `useShortcuts(map)` (single keydown listener, scoped by active layer), `ShortcutHelpOverlay`, `shortcut-map.ts` |
| `settings/` | `SettingsPage`, `LicensesSection` |

### `src/app`
`main.tsx`, `router.tsx` (hash router, lazy routes), `AppShell`, `providers.tsx`, `stores/prefs-store.ts`, `ErrorBoundary`.

## 9. State ownership

| State | Owner / location | Persistence | Notes |
|---|---|---|---|
| `labId`, `lessonId`, `stepId`, `grade`, `present` | URL (router) | Bookmarkable | Single source of truth |
| Teacher prefs (scale, contrast, motion, sound, quality, unlock method/PIN hash, last grade) | `src/app/stores/prefs-store.ts` (zustand + persist) | localStorage `tw:prefs:v1` | Validated with zod on hydrate; reset to defaults if invalid |
| Last position | prefs store | localStorage `tw:last:v1` | Written on step change |
| Lessons taught | prefs store | localStorage `tw:taught:v1` | |
| Lesson session (hint reveal count per step, solution shown, quiz reveals, timer, lock) | `src/features/lesson-player/session-store.ts` | sessionStorage `tw:session:v1:<lessonId>` | Cleared by "수업 다시 시작" |
| UI layout (panel collapsed, tray open, active tab, overlays: spotlight, blank, help) | `src/features/*/ui-store.ts` or the player's local store | none (panel collapse may go to prefs) | |
| Assembly, selection, undo stack, simulation, goal progress | **Engine store (Agent 01, `src/engine`)** | none in MVP | UI reads selectors only and writes via `dispatch` |
| Lesson content | Static JSON imported or fetched, validated by `content-loader` | build-time | Read-only |

Rules:
- The frontend never imports engine internals. It uses only the public API in §10.
- Step change flow:
  1. `navigate()` updates the URL.
  2. `PlayerPage` derives `step` from the URL and content.
  3. It passes `stepConfig` to `<Workspace>`.
  4. `<Workspace>` loads the step's start state, unless a saved in-session state for that step exists (open question for Agent 01: per-step snapshots in the engine).
  5. The session store updates the last position.
- Respect zustand 5 selector rules: use `useShallow` for object selectors and avoid creating new objects inside selectors.

## 10. Workspace integration interface (requested from Agent 01)

This is a proposal; the final types go in `src/contracts`.

```ts
// src/contracts (proposed)
export type Phase = 'intro' | 'observe' | 'assemble' | 'experiment' | 'explain' | 'quiz' | 'wrapup';
export type InteractionMode = 'full' | 'view-only' | 'locked';
export type AnchorId = string;   // e.g. "pulley-1.groove", resolved by scene
export type CameraPresetId = string;

export interface StepWorkspaceConfig {
  stepId: string;                       // change => load step start state
  initialAssemblyRef?: string;          // content id of a saved assembly
  availableParts?: { partId: string; qty: number }[];   // drives PartsTray
  goal?: GoalSpec;                      // engine-validated
  solutionAssemblyRef?: string;
  camera?: CameraPresetId;
  highlights?: AnchorId[];
  callouts?: { anchorId: AnchorId; text: string }[];    // rendered by UI CalloutLayer
  simulation?: { enabled: boolean; autoStart?: boolean };
  interaction: InteractionMode;         // content default; UI may downgrade (lock)
}

// src/scene — React component
export interface WorkspaceProps {
  config: StepWorkspaceConfig;
  interaction?: InteractionMode;        // effective mode (UI override wins if stricter)
  quality?: 'auto' | 'low' | 'high';
  reducedMotion?: boolean;
  onEvent?: (e: WorkspaceEvent) => void;
  className?: string;
}

export type WorkspaceEvent =
  | { type: 'ready' }
  | { type: 'load-error'; message: string }
  | { type: 'webgl-unavailable' | 'webgl-context-lost' | 'webgl-context-restored' }
  | { type: 'part-placed'; partId: string; instanceId: string }
  | { type: 'connection-made'; a: string; b: string }
  | { type: 'invalid-action'; reason: InvalidReason }   // UI maps reason -> Korean toast via strings
  | { type: 'goal-progress'; done: number; total: number }
  | { type: 'goal-satisfied' }
  | { type: 'sim-state'; state: 'idle' | 'running' | 'paused' | 'finished' };

// src/engine (or scene) — imperative API, UI-callable
export interface WorkspaceApi {
  dispatch(cmd: EngineCommand): void;
  undo(): void; redo(): void;
  resetToStepStart(): void;
  applySolution(): void;
  showGhost(on: boolean): void;                 // solution preview without applying
  beginPlacement(partId: string): void;         // from PartsTray tap/drag
  cancelPlacement(): void;
  camera: {
    setPreset(id: CameraPresetId): void; reset(): void;
    rotateBy(rad: number): void; zoomBy(factor: number): void;
    focus(anchors: AnchorId[]): void;
  };
  highlight(anchors: AnchorId[], style?: 'pulse' | 'outline'): void;
  clearHighlights(): void;
  sim: { start(): void; pause(): void; stop(): void; setSpeed(x: 0.5 | 1 | 2): void };
  snapshot(): Promise<Blob>;                    // optional: thumbnails / wrap-up
}

// hooks exported by scene/engine
useWorkspaceApi(): WorkspaceApi;
useEngineSelector<T>(sel: (s: EngineState) => T): T;     // goalProgress, canUndo, canRedo, isSimRunning, selection
useAnchorScreenPosition(anchorId: AnchorId): { x: number; y: number; visible: boolean } | null;
```
Requirements on behaviour:
1. **Tap-to-select, then tap-to-place.** The PartsTray calls `beginPlacement` and the next tap or click in the canvas places the part. Dragging from the DOM tray into the canvas is a progressive enhancement. On touch, a one-finger gesture on empty space orbits and a gesture on a part moves it; the final scheme is to be agreed.
2. `interaction='locked'`: no pointer edits and no orbit. `'view-only'`: orbit and zoom only.
3. `frameloop="demand"` when idle, a DPR cap of 1.5 on `quality='auto'`, and graceful `webgl-unavailable` so the UI shows `WorkspaceFallback`.
4. `reducedMotion` turns camera tweens into cuts and shortens demo animations.
5. `<Workspace>` fills its container and reacts to resizes (panel collapse) without remounting.
6. All invalid-action reasons are codes, never Korean text. Korean text lives in UI strings or content.

## 11. Motion policy
- UI uses CSS transitions (`--duration-*`, `--ease-standard`) for panels, sheets, toasts and hover. Use the View Transitions API for route changes where supported, with an instant fallback.
- GSAP is used only in `src/scene`, for camera moves, assembly demos and callout reveals synchronised with 3D. UI components do not import GSAP.
- `prefers-reduced-motion`, or the prefs override, disables non-essential motion: no auto-camera fly, no spotlight easing, and toasts fade instead of sliding.
- Do not loop motion in the chrome. Nothing should distract while the teacher is talking.

## 12. Accessibility checklist
- Every control is reachable and operable by keyboard; the shortcut map is documented in `?`.
- The canvas region has `role="application"` only while interaction is `full`, otherwise `role="img"`. Its `aria-label` and `aria-describedby` come from the step's `altText` (content).
- Step changes announce "4단계 / 9 · 조립 · <title>" through a polite live region. Hint reveals are announced too.
- Dialogs use native `<dialog>` with focus restored on close. `Esc` always closes the topmost layer.
- `lang="ko"` on `<html>`.
- Target compliance: WCAG 2.2 AA for chrome. Contrast verified with automated checks (axe in Playwright) in Stage 1.

## 13. i18n stance
- Korean-only MVP.
- Content text lives in `content/**.json`. UI chrome text lives in `src/ui/strings/ko.ts`, as a typed key map: `t('player.next')`. No literal Korean in components; a lint rule or grep check runs in CI.
- Keys are stable, so i18next (or similar) can replace `t()` later without touching components.

## 14. Out of scope for MVP (candidates for later)
- Pen and annotation overlay.
- Student answering on tablets.
- Multi-device sync.
- Dark theme.
- Offline PWA cache. This depends on the hosting decision.
