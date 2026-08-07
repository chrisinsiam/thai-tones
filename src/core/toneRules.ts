import type { ConsonantClass, SyllableCategory, ToneMark, Tone } from './types.ts';

/**
 * Standard Thai tone-determination rules.
 *
 * Live syllable, no mark: high class -> rising, else -> mid.
 * Dead syllable, no mark: mid/high class -> low; low class -> high (short vowel) or falling (long vowel).
 * Mai tri / mai chattawa: valid only on mid-class consonants -> high / rising respectively.
 * Mai ek / mai tho: low class is the "crossover" case (ek -> falling, tho -> high),
 * reversed from mid/high class (ek -> low, tho -> falling).
 */
export function determineTone(cls: ConsonantClass, syllable: SyllableCategory, mark: ToneMark): Tone {
  if (mark === 'none') {
    if (syllable === 'live') {
      return cls === 'high' ? 'rising' : 'mid';
    }
    if (cls === 'mid' || cls === 'high') {
      return 'low';
    }
    return syllable === 'dead_short' ? 'high' : 'falling';
  }

  if (mark === 'mai_tri') return 'high';
  if (mark === 'mai_chattawa') return 'rising';

  if (cls === 'low') {
    return mark === 'mai_ek' ? 'falling' : 'high';
  }
  return mark === 'mai_ek' ? 'low' : 'falling';
}

/** Mai tri and mai chattawa are only ever written on mid-class consonants. */
export function validMarksForClass(cls: ConsonantClass): ToneMark[] {
  return cls === 'mid'
    ? ['none', 'mai_ek', 'mai_tho', 'mai_tri', 'mai_chattawa']
    : ['none', 'mai_ek', 'mai_tho'];
}
