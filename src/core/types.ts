export type ConsonantClass = 'mid' | 'high' | 'low';

// Vowel length only distinguishes dead syllables — it never changes the tone
// outcome for live syllables, so 'live' has no short/long split here.
export type SyllableCategory = 'live' | 'dead_short' | 'dead_long';

export type ToneMark = 'none' | 'mai_ek' | 'mai_tho' | 'mai_tri' | 'mai_chattawa';

export type Tone = 'mid' | 'low' | 'falling' | 'high' | 'rising';

export type FinalCategory =
  | 'none'
  | 'sonorant_ng'
  | 'sonorant_n'
  | 'sonorant_m'
  | 'sonorant_y'
  | 'sonorant_w'
  | 'stop_k'
  | 'stop_d'
  | 'stop_p';

export type VowelLength = 'short' | 'long';

export interface RulePath {
  class: ConsonantClass;
  syllable: SyllableCategory;
  mark: ToneMark;
}

export interface SyllableInstance {
  display: string;
  class: ConsonantClass;
  syllable: SyllableCategory;
  mark: ToneMark;
  tone: Tone;
  rulePathId: string;
}
