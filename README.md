# Thai Tones

A drill app for learning to read Thai tones — not the rules themselves (you probably already know them), but the *speed* of applying them: consonant class → live/dead syllable → tone mark → tone, as one reflexive judgment instead of three conscious steps.

See [PLAN.md](PLAN.md) for the full design rationale and history.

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

- **Combined drill** — the core loop. A syllable is generated, you pick the tone, and you get immediate feedback (the correct choice turns green, a wrong pick turns red) plus the rule breakdown (class · syllable type · mark). A toggleable reference chart is available early and auto-hides after 5 correct answers in a row. Which rule-path gets drilled next is chosen adaptively, weighted toward whichever combinations you're getting wrong.
- **Weak spots** — a dedicated mode that pulls only from combined-drill rule-paths you're currently weak on (accuracy below 60%, drilled weakest-first), falling back to full random practice once nothing stands out as weak.
- **Three sub-skill drills** — consonant class, live/dead syllable, and tone-mark lookup, each isolated so you can practice one step of the algorithm at a time before chaining them together in the combined drill.
- **Daily streak + goal** — a day-streak counter and a daily answer-count goal (default 10/day) shown on the home screen, with a small celebration toast when you hit the goal or a 7-day streak milestone.
- **Stats** — per-rule-path accuracy from the combined drill, shown as progress-bar cards, weakest first.

Visual design: a light, serif-headed "Classical" theme (Cormorant Garamond + Lora, warm gold accent) ported from a Claude Design project — see `_ds/` and `Thai Tones.dc.html` if you want to see the original design source (that file itself isn't part of the running app; it was the design reference this UI was implemented from).

## How it's built

- `src/core/` — the tone rule engine: pure functions and data (consonant/vowel/final inventories, `determineTone()`, the syllable generator). No UI or storage concerns here; this is the part with a full test-verified truth table.
- `src/srs/` — the adaptive scheduler, streak/daily-goal tracking, and `localStorage` persistence for drill stats.
- `src/ui/modes.ts` — a config-driven definition of all 5 drill modes (combined, class, livedead, mark, weakspots) — pool of question IDs, choice set, question generator, and stats bucket per mode.
- `src/ui/views/DrillView.ts` — one generic drill screen driven by a mode config, used for all 5 modes (`createDrillView('combined')`, etc.) rather than a separate file per mode.
- `src/ui/` — a minimal hash-router, the mode-agnostic drill view, and vanilla-TS components (no framework).
- `tests/` — Vitest suite, including the full 33-row tone-rule truth table.
- `spike.html` / `src/spike.ts` — a one-off Phase-0 spike kept as a record: it showed that Web Speech API's Thai voice unreliably renders tones on invented syllables, which is why this app ships without audio (see PLAN.md).

## Scope notes

v1 deliberately covers a trimmed slice of Thai orthography — the 7 vowels whose written form doesn't change between open and closed syllables, and a common ~27-letter consonant set (skipping obsolete and rare/technical letters). All three consonant classes are represented, and all 33 valid (class × syllable-type × tone-mark) rule-paths are covered. Details and rationale are in PLAN.md.
