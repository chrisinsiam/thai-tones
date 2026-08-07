import type { ConsonantClass } from './types.ts';

export interface ConsonantEntry {
  char: string;
  class: ConsonantClass;
  /** Low-class consonants split into sonorant (no high-class pair) and paired
   *  (has a high-class counterpart) — relevant for the "leading ห" trick
   *  used elsewhere in Thai, not needed by the current rule engine, but kept
   *  as metadata for possible future drills. */
  lowSubclass?: 'sonorant' | 'paired';
}

// Trimmed to common letters: excludes obsolete (ฃ ฅ) and rare/technical
// letters (ฎ ฏ ฐ ศ ษ ณ ฬ, etc). All three classes remain well represented.
export const CONSONANTS: ConsonantEntry[] = [
  // mid (7)
  { char: 'ก', class: 'mid' },
  { char: 'จ', class: 'mid' },
  { char: 'ด', class: 'mid' },
  { char: 'ต', class: 'mid' },
  { char: 'บ', class: 'mid' },
  { char: 'ป', class: 'mid' },
  { char: 'อ', class: 'mid' },
  // high (7)
  { char: 'ข', class: 'high' },
  { char: 'ฉ', class: 'high' },
  { char: 'ถ', class: 'high' },
  { char: 'ผ', class: 'high' },
  { char: 'ฝ', class: 'high' },
  { char: 'ส', class: 'high' },
  { char: 'ห', class: 'high' },
  // low - sonorant (7)
  { char: 'ง', class: 'low', lowSubclass: 'sonorant' },
  { char: 'น', class: 'low', lowSubclass: 'sonorant' },
  { char: 'ม', class: 'low', lowSubclass: 'sonorant' },
  { char: 'ย', class: 'low', lowSubclass: 'sonorant' },
  { char: 'ร', class: 'low', lowSubclass: 'sonorant' },
  { char: 'ล', class: 'low', lowSubclass: 'sonorant' },
  { char: 'ว', class: 'low', lowSubclass: 'sonorant' },
  // low - paired with a high-class counterpart (6)
  { char: 'ค', class: 'low', lowSubclass: 'paired' },
  { char: 'ช', class: 'low', lowSubclass: 'paired' },
  { char: 'ท', class: 'low', lowSubclass: 'paired' },
  { char: 'พ', class: 'low', lowSubclass: 'paired' },
  { char: 'ฟ', class: 'low', lowSubclass: 'paired' },
  { char: 'ซ', class: 'low', lowSubclass: 'paired' },
];

export function consonantsOfClass(cls: ConsonantClass): ConsonantEntry[] {
  return CONSONANTS.filter((c) => c.class === cls);
}
