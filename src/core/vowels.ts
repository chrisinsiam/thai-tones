import type { VowelLength } from './types.ts';

export type VowelId = 'a' | 'i' | 'u' | 'aa' | 'ii' | 'uu' | 'oo';

export interface VowelDef {
  id: VowelId;
  length: VowelLength;
}

// The 7 vowels whose written form doesn't mutate between open and closed
// syllables (unlike เ-ะ, แ-ะ, โ-ะ, เ-าะ, เ-อะ, which are out of scope for v1).
export const VOWELS: VowelDef[] = [
  { id: 'a', length: 'short' },
  { id: 'i', length: 'short' },
  { id: 'u', length: 'short' },
  { id: 'aa', length: 'long' },
  { id: 'ii', length: 'long' },
  { id: 'uu', length: 'long' },
  { id: 'oo', length: 'long' },
];

export function vowelsOfLength(length: VowelLength): VowelDef[] {
  return VOWELS.filter((v) => v.length === length);
}

interface VowelParts {
  /** Written before the initial consonant (เ/แ/โ/ใ/ไ-style vowels). */
  leading: string;
  /** Combines directly above/below the consonant; tone marks stack after this. */
  preTone: string;
  /** A separate spacing character following the consonant (e.g. ะ, า); tone marks stack before this. */
  postTone: string;
}

/**
 * sara a is the one special case in this set: it's written as ะ (a separate
 * following character) when open, but as ั (mai han akat, combining directly
 * on the consonant) when a final follows - which also shifts where the tone
 * mark attaches (ล่า vs กัก/กั่ก).
 */
export function vowelParts(id: VowelId, hasFinal: boolean): VowelParts {
  switch (id) {
    case 'a':
      return hasFinal ? { leading: '', preTone: 'ั', postTone: '' } : { leading: '', preTone: '', postTone: 'ะ' };
    case 'i':
      return { leading: '', preTone: 'ิ', postTone: '' };
    case 'u':
      return { leading: '', preTone: 'ุ', postTone: '' };
    case 'aa':
      return { leading: '', preTone: '', postTone: 'า' };
    case 'ii':
      return { leading: '', preTone: 'ี', postTone: '' };
    case 'uu':
      return { leading: '', preTone: 'ู', postTone: '' };
    case 'oo':
      return { leading: 'โ', preTone: '', postTone: '' };
  }
}
