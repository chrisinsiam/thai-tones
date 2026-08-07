import { describe, it, expect } from 'vitest';
import { generateSyllable, type Rng } from '../src/core/syllableGenerator.ts';
import { determineTone } from '../src/core/toneRules.ts';
import { enumerateRulePaths } from '../src/core/rulePaths.ts';

/** Replays a fixed sequence of [0,1) values, for deterministic generator tests. */
class ScriptedRng implements Rng {
  private index = 0;
  constructor(private readonly values: number[]) {}
  next(): number {
    if (this.index >= this.values.length) {
      throw new Error('ScriptedRng exhausted - test scripted too few values');
    }
    return this.values[this.index++];
  }
}

describe('generateSyllable - deterministic rendering', () => {
  it('renders an open long-vowel live syllable with no tone mark (ค้า pattern check w/ none)', () => {
    // low class, live, open branch, vowel 'aa' -> consonant + postTone vowel, no final
    const rng = new ScriptedRng([0.54, 0.1, 0.1]);
    const s = generateSyllable({ class: 'low', syllable: 'live', mark: 'mai_tho' }, rng);
    expect(s.display).toBe('ค้า'); // matches the real word ค้า ("to trade"), independently known to be high tone
    expect(s.tone).toBe('high');
  });

  it('renders sara a in its open form (postTone ะ) when there is no final', () => {
    const rng = new ScriptedRng([0.05, 0.1, 0.1]);
    const s = generateSyllable({ class: 'mid', syllable: 'dead_short', mark: 'none' }, rng);
    expect(s.display).toBe('กะ');
    expect(s.tone).toBe('low');
  });

  it('renders sara a in its closed form (preTone ั) when a final follows', () => {
    const rng = new ScriptedRng([0.05, 0.6, 0.1, 0.1]);
    const s = generateSyllable({ class: 'mid', syllable: 'dead_short', mark: 'none' }, rng);
    expect(s.display).toBe('กัก');
    expect(s.tone).toBe('low');
  });

  it('places the tone mark after an attached (above/below) vowel sign, before the final', () => {
    const rng = new ScriptedRng([0.05, 0.6, 0.5, 0.5]);
    const s = generateSyllable({ class: 'mid', syllable: 'dead_short', mark: 'mai_ek' }, rng);
    expect(s.display).toBe('กิ่ด');
  });
});

describe('generateSyllable - property checks across the full rule-path space', () => {
  const paths = enumerateRulePaths();

  it('every generated syllable has a non-empty display and tone matching determineTone()', () => {
    for (const path of paths) {
      for (let i = 0; i < 20; i++) {
        const s = generateSyllable(path);
        expect(s.display.length).toBeGreaterThan(0);
        expect(s.tone).toBe(determineTone(path.class, path.syllable, path.mark));
        expect(s.rulePathId).toBe(`${path.class}|${path.syllable}|${path.mark}`);
      }
    }
  });

  it('dead_long syllables always end in one of the stop-final characters', () => {
    const deadLongPaths = paths.filter((p) => p.syllable === 'dead_long');
    const stopFinals = ['ก', 'ด', 'บ'];
    for (const path of deadLongPaths) {
      for (let i = 0; i < 20; i++) {
        const s = generateSyllable(path);
        const lastChar = s.display[s.display.length - 1];
        expect(stopFinals).toContain(lastChar);
      }
    }
  });
});
