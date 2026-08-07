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

- **Combined drill** — the core loop. A syllable is generated, you pick the tone, and you get immediate feedback with the rule breakdown (class · syllable type · mark). A toggleable reference chart is available early and auto-hides after 5 correct answers in a row. Which rule-path gets drilled next is chosen adaptively, weighted toward whichever combinations you're getting wrong.
- **Three sub-skill drills** — consonant class, live/dead syllable, and tone-mark lookup, each isolated so you can practice one step of the algorithm at a time before chaining them together in the combined drill.
- **Stats** — per-rule-path accuracy from the combined drill, weakest first.

## How it's built

- `src/core/` — the tone rule engine: pure functions and data (consonant/vowel/final inventories, `determineTone()`, the syllable generator). No UI or storage concerns here; this is the part with a full test-verified truth table.
- `src/srs/` — the adaptive scheduler and `localStorage` persistence for drill stats.
- `src/ui/` — a minimal hash-router and vanilla-TS views/components (no framework).
- `tests/` — Vitest suite, including the full 33-row tone-rule truth table.
- `spike.html` / `src/spike.ts` — a one-off Phase-0 spike kept as a record: it showed that Web Speech API's Thai voice unreliably renders tones on invented syllables, which is why this app ships without audio (see PLAN.md).

## Scope notes

v1 deliberately covers a trimmed slice of Thai orthography — the 7 vowels whose written form doesn't change between open and closed syllables, and a common ~27-letter consonant set (skipping obsolete and rare/technical letters). All three consonant classes are represented, and all 33 valid (class × syllable-type × tone-mark) rule-paths are covered. Details and rationale are in PLAN.md.
