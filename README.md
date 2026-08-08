# Thai Tones

A drill app for learning to read Thai tones — not the rules themselves (you probably already know them), but the *speed* of applying them: consonant class → live/dead syllable → tone mark → tone, as one reflexive judgment instead of three conscious steps.

See [PLAN.md](PLAN.md) for the original design rationale and history, and [PLAN-v3.md](PLAN-v3.md) for the current body of work.

## Running it

```bash
npm install
npm run dev
```

Open the printed `localhost` URL. No backend, no account, no build step needed for local use — everything (including your drill stats) lives in your browser's `localStorage`.

Other scripts:

```bash
npm test       # run the test suite (vitest)
npm run build  # type-check + production build
```

## What's here

- **Speed round** — the main event. A finite run (5/10/20 questions) with a per-question countdown, ending in a summary: score, median response time, and how that compares to your recent rounds ("0.4s faster than your recent average", or a personal best). Anything you missed is listed with its rule breakdown and can be re-drilled on its own.
- **Combined drill** — the same core loop, endless and untimed. A syllable is generated, you pick the tone, and you get immediate feedback (the correct choice turns green, a wrong pick turns red) plus the rule breakdown (class · syllable type · mark). Correct answers advance on their own; wrong ones wait so you can read the breakdown. A toggleable reference chart is available early and auto-hides after 5 correct answers in a row. Which rule-path gets drilled next is chosen adaptively, weighted toward whichever combinations you're getting wrong.
- **Weak spots** — a dedicated mode that pulls only from combined-drill rule-paths you're currently weak on (accuracy below 60%, drilled weakest-first), falling back to full random practice once nothing stands out as weak.
- **Three sub-skill drills** — consonant class, live/dead syllable, and tone-mark lookup, each isolated so you can practice one step of the algorithm at a time before chaining them together in the combined drill.
- **Daily streak + goal** — a day-streak counter (with your longest), a daily answer-count goal, and a 7-day activity strip on the home screen, plus a small celebration toast when you hit the goal or a 7-day streak milestone.
- **Stats** — per-rule-path accuracy *and* typical response time, shown as progress-bar cards, weakest first, followed by a breakdown of each sub-skill drill.
- **Settings** — daily goal, round length, and toggles for auto-advance, speed pressure and celebrations. Also exports your data to a JSON file and imports it back, which is the only backup that exists: everything lives in one `localStorage` key, so clearing site data would otherwise lose it for good.

Visual design: a serif-headed "Classical" theme (Cormorant Garamond + Lora, warm gold accent) ported from a Claude Design project, with an automatic dark variant that follows the system setting. Fonts are bundled from `@fontsource` rather than fetched at runtime, so the app looks right on a cold start and offline.

## How it's built

- `src/core/` — the tone rule engine: pure functions and data (consonant/vowel/final inventories, `determineTone()`, the syllable generator). No UI or storage concerns here; this is the part with a full test-verified truth table.
- `src/srs/` — the adaptive scheduler, streak/daily-goal tracking, and `localStorage` persistence for drill stats.
- `src/round.ts` — the speed-round state machine and the speed-trend comparison. Pure functions, no DOM.
- `src/ui/modes.ts` — a config-driven definition of all 5 drill modes (combined, class, livedead, mark, weakspots) — pool of question IDs, choice set, question generator, and stats bucket per mode.
- `src/ui/views/DrillView.ts` — one generic drill screen driven by a mode config, used for all 5 modes and for rounds (`createDrillView('combined', { round: true })`) rather than a separate file per mode.
- `src/ui/` — a minimal hash-router, the mode-agnostic drill view, and vanilla-TS components (no framework).
- `tests/` — Vitest suite, including the full 33-row tone-rule truth table.
- `spike.html` / `src/spike.ts` — a one-off Phase-0 spike kept as a record: it showed that Web Speech API's Thai voice unreliably renders tones on invented syllables, which is why this app ships without audio (see PLAN.md).

## Scope notes

v1 deliberately covers a trimmed slice of Thai orthography — the 7 vowels whose written form doesn't change between open and closed syllables, and a common ~27-letter consonant set (skipping obsolete and rare/technical letters). All three consonant classes are represented, and all 33 valid (class × syllable-type × tone-mark) rule-paths are covered. Details and rationale are in PLAN.md.
