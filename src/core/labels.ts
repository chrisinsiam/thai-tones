import type { ConsonantClass, SyllableCategory, ToneMark, Tone } from './types.ts';

export const CLASS_LABELS: Record<ConsonantClass, string> = { mid: 'Mid', high: 'High', low: 'Low' };

export const SYLLABLE_LABELS: Record<SyllableCategory, string> = {
  live: 'Live',
  dead_short: 'Dead (short vowel)',
  dead_long: 'Dead (long vowel)',
};

export const MARK_LABELS: Record<ToneMark, string> = {
  none: 'no mark',
  mai_ek: 'mai ek (่)',
  mai_tho: 'mai tho (้)',
  mai_tri: 'mai tri (๊)',
  mai_chattawa: 'mai chattawa (๋)',
};

export const TONE_LABELS: Record<Tone, string> = {
  mid: 'Mid',
  low: 'Low',
  falling: 'Falling',
  high: 'High',
  rising: 'Rising',
};

export const TONE_ORDER: Tone[] = ['mid', 'low', 'falling', 'high', 'rising'];
