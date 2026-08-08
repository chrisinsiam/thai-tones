# Thai Tones v3 — speed rounds + quick wins

Working plan for the current body of work. [PLAN.md](PLAN.md) covers the v1 build
and the v2 visual/engagement redesign; this is what comes after.

## Context

[PLAN.md](PLAN.md) is explicit about what this app is for: the user already knows the tone rules; the missing skill is **speed** — collapsing class → live/dead → mark → tone into one reflexive judgment. The app as built measures only accuracy. `src/srs/stats.ts` tracked `attempts`, `correct`, `ema`, `lastSeenAt` and nothing about time, and every question cost two taps (answer, then "Next →"), which capped the rep rate and killed any sense of rhythm.

Separately, three things were already collected and never shown — `sessionLog` (written by `recordRulePathAnswer`, read by nothing), `subSkillStats`, and `streak.longest` — and `src/config.ts` carried a comment saying the daily goal and celebration toggles were *meant* to be user-adjustable but there was no settings UI.

Outcome: the app measures and rewards speed, a drill session has a beginning and an end, and the data already on disk becomes visible. Everything stays offline, dependency-free, and phone-shaped.

**Guiding constraint:** the architecture is already good — `src/ui/modes.ts` is a config table and `src/ui/views/DrillView.ts` is one generic renderer driven by it. Extend that pattern; do not add a parallel screen stack.

---

## Phase 1 — Foundation: latency + schema v2

**`src/srs/stats.ts`** — add response time to `RulePathStats`:

```ts
export interface RulePathStats {
  id: string; attempts: number; correct: number; ema: number; lastSeenAt: number;
  /** EMA of response time in ms over *correct* answers only. 0 = no samples yet. */
  emaMs: number;
}
export function recordAnswer(stats, correct: boolean, now: number, elapsedMs?: number): RulePathStats
```

Fold `elapsedMs` with the same `EMA_ALPHA = 0.3` already used for accuracy. Two rules, both worth a test:
- Only update `emaMs` on **correct** answers — time-to-a-wrong-answer is noise (confusion, not fluency).
- Clamp each sample to `[200, 15000]` ms, and discard samples above `30000` entirely, so a phone-in-pocket pause doesn't wreck the average.

**`src/srs/storage.ts`** — bump to `schemaVersion: 2` with a real migration, not a reset. The v1 loader threw away all data on a version mismatch; that would nuke the existing streak and 33 rule-path histories. Add `migrateV1toV2(parsed)` that normalises each stat through `{ ...s, emaMs: 0 }` and seeds the new preference fields, then runs `mergeWithDefaults`. Note that `mergeWithDefaults` spreads whole stat objects, so it will *not* backfill a missing field inside them — normalise each `RulePathStats` explicitly.

Also in this phase:
- **Tag the session log with the real mode.** The v1 code hardcoded `mode: 'combined'` even when the caller was weakspots, and `recordSubSkillAnswer` didn't log at all — so any activity chart built on it would under-count. Add a `mode: string` parameter to both record functions and pass `cfg.key` from the `record` implementations in `src/ui/modes.ts`.
- Add `roundHistory: RoundRecord[]` (cap 50) to `PersistedState` — needed by Phase 3.

New/extended state shape:
```ts
preferences: { scaffoldVisible; classChartVisible; dailyGoal: number; celebrations: boolean;
               autoAdvance: boolean; speedPressure: boolean; roundLength: number }
roundHistory: RoundRecord[]   // { ts, mode, length, correct, medianMs, timedOut }
```

`config.ts` keeps exporting `DAILY_GOAL` / `CELEBRATIONS_ENABLED` as the *defaults* that seed `defaultState()`; views read from `state.preferences` instead of importing the constants.

**Tests:** cover the clamp / correct-only rules in stats; add `tests/storage.test.ts` cases that seed a literal v1 blob into `localStorage` and assert streak, `rulePathStats.attempts` and `daily` survive the migration.

---

## Phase 2 — Feel of use

**Auto-advance on correct.** On a correct answer, hold the green choice colouring for ~600ms then call `nextQuestion()` automatically; on a wrong answer keep the current behaviour (breakdown card + "Next →" button, focused). Gate it on `preferences.autoAdvance`.

Two things to get right:
- Store the `setTimeout` handle and **clear it in the view's cleanup function** — otherwise navigating Home mid-delay fires `nextQuestion()` against a torn-down DOM.
- Guard the existing Enter/Space handler so a keypress during the delay doesn't double-advance.

**Timing capture** — record `performance.now()` at the end of `nextQuestion()`, diff it in `handleAnswer()`, pass to `cfg.record`. `ModeConfig.record` gains an `elapsedMs` argument.

**Accessibility / correctness batch:**
- `lang="th"` on `.syllable-display` and the class-chart letters — this genuinely affects font and combining-mark selection, which matters on an app whose whole subject is a mark sitting above a consonant.
- `role="status" aria-live="polite"` on `#feedback-slot` so correct/incorrect is announced.
- `@media (prefers-reduced-motion: reduce)` block in `src/style.css` — needed before Phase 3 adds a draining timer bar.
- Delete `src/ui/components/FeedbackBanner.ts` — both exports have zero importers; `noUnusedLocals` doesn't catch unused *exports*, which is why it survived.

---

## Phase 3 — Timed rounds and the end screen

The centrepiece. A round is a finite, scored, timed run over any existing mode.

**`src/round.ts`** — a pure state machine, no DOM, fully testable in the style of `tests/streak.test.ts`:
```ts
interface RoundState { length: number; results: RoundResult[] }   // RoundResult = { id, correct, ms, timedOut }
createRound(length: number): RoundState
recordResult(round: RoundState, result: RoundResult): RoundState
isComplete(round: RoundState): boolean
summarize(round: RoundState): RoundSummary   // { correct, length, medianMs, fastestMs, missedIds }
```
Use **median**, not mean, for the headline time — one distracted question shouldn't define the round.

**DrillView** gains an options argument: `createDrillView(modeKey, { roundLength })`. When a round is active:
- A "3 / 10" progress indicator in the existing `.drill-topbar`, beside the streak chip.
- A timer bar above the syllable card drains over `TIME_LIMIT_MS` (default 8000). Running out marks the question wrong, reveals the answer, and requires a tap to continue — matching the wrong-answer path so there's one consistent "you missed it" state. Drive it with a CSS transition on `transform: scaleX()`, not a `requestAnimationFrame` loop, so it's cheap and honours `prefers-reduced-motion`.
- Gate the timer on `preferences.speedPressure` so the round can be played untimed.
- On completion, persist a `RoundRecord` into `roundHistory` and navigate to the summary.

**`src/ui/views/RoundSummaryView.ts`** — the payoff screen:
- Score (`8 / 10`) and median time, large.
- A speed trend line comparing against the median of the last 5 rounds in `roundHistory` — *"0.4s faster than your recent average"* / *"personal best"*. This is the line that makes the whole feature worth building; it is the only place the app ever tells you you're getting faster.
- The missed items listed with their breakdown (`Mid class · Live syllable · mai ek (่)`), reusing the same string built in `modes.ts`.
- Two buttons: "Go again" and "Drill my misses" (a round whose pool is `summary.missedIds`).

**Routes** (`src/main.ts`) — the router is exact-match on hash, so register explicitly: `/round/combined`, `/round/weak`, `/round-summary`.

**Home** — "Speed round" becomes the primary card; the existing endless "Combined drill" stays as a secondary entry (endless is the better mode for warming up, so keep both).

---

## Phase 4 — Surface the data already on disk

**HomeView:**
- A 7-bar activity strip under the streak card, bucketing `sessionLog` by `dateStrLocal(new Date(ts))` — reuse the existing helper from `src/srs/streak.ts` rather than writing new date math.
- Show `streak.longest` next to the current streak when it's higher.
- Render the "Weak spots" card **always**, in a disabled/empty state before there's data — it was hidden entirely until `weakCount > 0`, so the feature was invisible to a new user.
- Fix the goal dots: the v2 code capped at 12, which would silently misrepresent progress once the goal is user-settable up to 30. Render dots when `dailyGoal <= 12`, otherwise a single progress bar.

**StatsView** — was 33 near-identical cards and nothing else. Add:
- Median response time per rule-path alongside the accuracy percentage (`72% · 2.4s`), from `emaMs`.
- A sub-skill section (consonant class / live-dead / tone mark) from `subSkillStats`, persisted since v2 and never displayed.
- Reuse the existing `.stats-row` markup and `accentColor()` helper rather than inventing a second row style.

---

## Phase 5 — Settings

New view at `/settings`, linked from Home. Reads and writes `state.preferences`:
- Daily goal (3–30), celebrations on/off, auto-advance on/off, speed pressure on/off, round length.
- **Export** — `JSON.stringify(loadState())` into a `Blob` download named `thai-tones-backup-<date>.json`.
- **Import** — `<input type="file">` → parse → run through the same migration + `mergeWithDefaults` path so a stale backup still loads.
- **Reset stats** behind a confirm.

Export matters more than it looks: everything lives in one `localStorage` key, so clearing Safari website data currently destroys the whole history with no recovery.

---

## Phase 6 — App shell polish

`index.html` was still the raw Vite scaffold:
- `<title>Thai Tones</title>` (was lowercase `thai-tones`), `<meta name="description">`, `<meta name="theme-color">` with light/dark variants matching the `--color-bg` tokens, `apple-mobile-web-app-capable` + `apple-mobile-web-app-status-bar-style`.
- Replace the generic purple `public/favicon.svg` with something Thai-tone-specific — a consonant with a tone mark reads well at 16px.
- **Self-host the fonts.** `src/style.css` opened with a Google Fonts `@import` for Cormorant Garamond + Lora, which means a flash of fallback text on every cold start and no correct typography offline. Add the font packages as **devDependencies** (Vite bundles them, so the app keeps its zero-runtime-dependency property) and import from `main.ts`. Fallback: drop the woff2 files into `public/fonts/` with hand-written `@font-face` rules.

Also refresh stale docs: README pointed at a `_ds/` folder and a `Thai Tones.dc.html` that aren't in the repo, and PLAN.md claimed the theme is light-only (dark mode landed in `48799af`) and cited 66 tests where 33 `it()` blocks exist.

---

## Files

**New:** `src/round.ts`, `src/ui/views/RoundSummaryView.ts`, `src/ui/views/SettingsView.ts`, `tests/round.test.ts`
**Changed:** `src/srs/stats.ts`, `src/srs/storage.ts`, `src/ui/modes.ts`, `src/ui/views/DrillView.ts`, `src/ui/views/HomeView.ts`, `src/ui/views/StatsView.ts`, `src/main.ts`, `src/config.ts`, `src/style.css`, `index.html`, `README.md`, `PLAN.md`
**Deleted:** `src/ui/components/FeedbackBanner.ts`

## Status: all six phases implemented (uncommitted)

104 tests pass across 8 files, `npm run build` clean. Verified in-browser at 375px and desktop, light and dark, with no console errors.

Walkthrough results:
- **Migration** — seeded a v1 blob (streak 6 / best 11, three rule-paths with real attempts, a sub-skill entry, 37 log entries). All of it survived; `emaMs` backfilled to 0 everywhere with no NaN; v2 written back on first save.
- **Round** — 10 questions, progress chip, countdown, timeout path ("Time's up — this is Low", correct answer greened, no red pick), summary with score, median, missed list, de-duplicated.
- **Trend** — a round with no correct answers reports "No timing this round" and is then correctly *ignored* as a baseline by the next round, which reports "First timed round".
- **Settings** — daily goal clamps 99 → 30, and Home switches from dots to a progress bar above 12.
- **Teardown** — navigating away 8× inside the auto-advance window produced no errors.

Two bugs found and fixed during the walkthrough, both from `.card` being `flex-direction: column`, plus one layout bug:
- `.setting-row` and `.summary-scoreboard` stacked their controls instead of placing them beside the label — both now set `flex-direction: row` explicitly.
- The fixed "Next" button covered the feedback text on a tall drill screen. Feedback now scrolls itself to centre, and each new question resets scroll to top.

Not done: no commit has been made. `.claude/launch.json` pins the dev server to port 5180 because 5173 was already taken by another project.

## Verification

1. `npm test` — new pure-logic tests must cover: the latency clamp and correct-answers-only rule, the round state machine and median, and a v1→v2 migration that preserves an existing streak and attempt counts.
2. `npm run build` — must pass `tsc` under the existing `noUnusedLocals` / `erasableSyntaxOnly` settings.
3. `npm run dev`, then drive it in the browser:
   - **Migration:** before loading, seed `localStorage['thai-tones:v1:state']` with a v1 blob containing a non-zero streak and some `rulePathStats`; load the app and confirm Home still shows that streak and Stats still shows those attempts.
   - **Round:** play a full 10-question round including one deliberate wrong answer and one deliberate timeout; confirm the summary shows the right score, a median time, the missed item with its breakdown, and that "Drill my misses" starts a round scoped to those.
   - **Auto-advance:** confirm correct answers advance on their own, wrong answers wait, and navigating Home mid-delay doesn't throw (check the console).
   - **Settings:** change the daily goal to 20 and confirm Home renders a progress bar rather than 20 dots; export, reset stats, re-import, confirm the history returns.
   - Check both light and dark at 375px and at desktop width.
