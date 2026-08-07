import type { FinalCategory } from './types.ts';

export type ClosingFinal = Exclude<FinalCategory, 'none'>;

export const SONORANT_FINALS: ClosingFinal[] = [
  'sonorant_ng',
  'sonorant_n',
  'sonorant_m',
  'sonorant_y',
  'sonorant_w',
];

export const STOP_FINALS: ClosingFinal[] = ['stop_k', 'stop_d', 'stop_p'];

// One representative letter per final sound - not the full spelling-to-sound
// mapping (e.g. ร ล ฬ ณ all also reduce to -n; a dozen letters reduce to -t).
const FINAL_CHARS: Record<ClosingFinal, string> = {
  sonorant_ng: 'ง',
  sonorant_n: 'น',
  sonorant_m: 'ม',
  sonorant_y: 'ย',
  sonorant_w: 'ว',
  stop_k: 'ก',
  stop_d: 'ด',
  stop_p: 'บ',
};

export function finalChar(category: ClosingFinal): string {
  return FINAL_CHARS[category];
}
