import type { RulePath, SyllableInstance, VowelLength } from './types.ts';
import { consonantsOfClass } from './consonants.ts';
import { vowelsOfLength, vowelParts } from './vowels.ts';
import { SONORANT_FINALS, STOP_FINALS, finalChar, type ClosingFinal } from './finals.ts';
import { determineTone } from './toneRules.ts';
import { TONE_MARK_CHAR } from './toneMarks.ts';
import { rulePathId } from './rulePaths.ts';

export interface Rng {
  next(): number; // [0, 1)
}

export const defaultRng: Rng = { next: () => Math.random() };

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng.next() * items.length)];
}

interface Structure {
  length: VowelLength;
  final: ClosingFinal | null;
}

/**
 * Chooses a concrete syllable structure (vowel length + optional final) that
 * realizes the requested syllable category. See types.ts for why 'live' has
 * no length split: any-length vowel + sonorant final is live, so length is
 * chosen freely there.
 */
function pickStructure(category: RulePath['syllable'], rng: Rng): Structure {
  if (category === 'live') {
    if (pick(['open', 'closed'], rng) === 'open') {
      return { length: 'long', final: null }; // long vowel + no final
    }
    return { length: pick(['short', 'long'], rng), final: pick(SONORANT_FINALS, rng) };
  }
  if (category === 'dead_short') {
    if (pick(['open', 'closed'], rng) === 'open') {
      return { length: 'short', final: null };
    }
    return { length: 'short', final: pick(STOP_FINALS, rng) };
  }
  // dead_long: the only way to close a syllable with a long vowel and stay dead
  return { length: 'long', final: pick(STOP_FINALS, rng) };
}

export function generateSyllable(path: RulePath, rng: Rng = defaultRng): SyllableInstance {
  const consonant = pick(consonantsOfClass(path.class), rng).char;
  const { length, final } = pickStructure(path.syllable, rng);
  const vowel = pick(vowelsOfLength(length), rng);
  const hasFinal = final !== null;
  const { leading, preTone, postTone } = vowelParts(vowel.id, hasFinal);
  const toneMarkChar = TONE_MARK_CHAR[path.mark];
  const finalCh = final ? finalChar(final) : '';

  const display = `${leading}${consonant}${preTone}${toneMarkChar}${postTone}${finalCh}`;
  const tone = determineTone(path.class, path.syllable, path.mark);

  return {
    display,
    class: path.class,
    syllable: path.syllable,
    mark: path.mark,
    tone,
    rulePathId: rulePathId(path),
  };
}
