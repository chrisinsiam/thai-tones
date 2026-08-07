import { describe, it, expect } from 'vitest';
import { determineTone, validMarksForClass } from '../src/core/toneRules.ts';
import { enumerateRulePaths, rulePathId } from '../src/core/rulePaths.ts';
import type { ConsonantClass, SyllableCategory, ToneMark, Tone } from '../src/core/types.ts';

// Full 33-row truth table, written independently of toneRules.ts, against
// standard Thai tone-rule pedagogy. This is the correctness anchor for the
// whole app - every other module is built on top of determineTone().
const TRUTH_TABLE: Array<[ConsonantClass, SyllableCategory, ToneMark, Tone]> = [
  // mid class - all 5 marks are valid
  ['mid', 'live', 'none', 'mid'],
  ['mid', 'dead_short', 'none', 'low'],
  ['mid', 'dead_long', 'none', 'low'],
  ['mid', 'live', 'mai_ek', 'low'],
  ['mid', 'dead_short', 'mai_ek', 'low'],
  ['mid', 'dead_long', 'mai_ek', 'low'],
  ['mid', 'live', 'mai_tho', 'falling'],
  ['mid', 'dead_short', 'mai_tho', 'falling'],
  ['mid', 'dead_long', 'mai_tho', 'falling'],
  ['mid', 'live', 'mai_tri', 'high'],
  ['mid', 'dead_short', 'mai_tri', 'high'],
  ['mid', 'dead_long', 'mai_tri', 'high'],
  ['mid', 'live', 'mai_chattawa', 'rising'],
  ['mid', 'dead_short', 'mai_chattawa', 'rising'],
  ['mid', 'dead_long', 'mai_chattawa', 'rising'],

  // high class - only none / mai_ek / mai_tho are valid
  ['high', 'live', 'none', 'rising'],
  ['high', 'dead_short', 'none', 'low'],
  ['high', 'dead_long', 'none', 'low'],
  ['high', 'live', 'mai_ek', 'low'],
  ['high', 'dead_short', 'mai_ek', 'low'],
  ['high', 'dead_long', 'mai_ek', 'low'],
  ['high', 'live', 'mai_tho', 'falling'],
  ['high', 'dead_short', 'mai_tho', 'falling'],
  ['high', 'dead_long', 'mai_tho', 'falling'],

  // low class - only none / mai_ek / mai_tho are valid, and ek/tho are the
  // "crossover" case (reversed relative to mid/high class)
  ['low', 'live', 'none', 'mid'],
  ['low', 'dead_short', 'none', 'high'],
  ['low', 'dead_long', 'none', 'falling'],
  ['low', 'live', 'mai_ek', 'falling'],
  ['low', 'dead_short', 'mai_ek', 'falling'],
  ['low', 'dead_long', 'mai_ek', 'falling'],
  ['low', 'live', 'mai_tho', 'high'],
  ['low', 'dead_short', 'mai_tho', 'high'],
  ['low', 'dead_long', 'mai_tho', 'high'],
];

describe('determineTone - full rule-path truth table', () => {
  it('covers exactly the 33 valid rule-paths', () => {
    expect(TRUTH_TABLE).toHaveLength(33);
    expect(enumerateRulePaths()).toHaveLength(33);
  });

  it.each(TRUTH_TABLE)('%s class, %s syllable, %s -> %s tone', (cls, syllable, mark, expectedTone) => {
    expect(determineTone(cls, syllable, mark)).toBe(expectedTone);
  });

  it('matches determineTone for every path produced by enumerateRulePaths()', () => {
    const expectedByPathId = new Map(
      TRUTH_TABLE.map(([cls, syllable, mark, tone]) => [rulePathId({ class: cls, syllable, mark }), tone]),
    );
    for (const path of enumerateRulePaths()) {
      const expected = expectedByPathId.get(rulePathId(path));
      expect(expected, `no truth-table row for ${rulePathId(path)}`).toBeDefined();
      expect(determineTone(path.class, path.syllable, path.mark)).toBe(expected);
    }
  });
});

describe('validMarksForClass', () => {
  it('mid class allows all 5 marks', () => {
    expect(validMarksForClass('mid')).toEqual(['none', 'mai_ek', 'mai_tho', 'mai_tri', 'mai_chattawa']);
  });

  it('high and low class allow only none/mai_ek/mai_tho', () => {
    expect(validMarksForClass('high')).toEqual(['none', 'mai_ek', 'mai_tho']);
    expect(validMarksForClass('low')).toEqual(['none', 'mai_ek', 'mai_tho']);
  });
});
