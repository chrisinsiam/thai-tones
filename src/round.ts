import type { RoundRecord } from './srs/storage.ts';

export interface RoundResult {
  id: string;
  correct: boolean;
  ms: number;
  timedOut: boolean;
}

export interface RoundState {
  length: number;
  results: RoundResult[];
}

export interface RoundSummary {
  length: number;
  correct: number;
  timedOut: number;
  /** Median over correct answers only; 0 when there were none. */
  medianMs: number;
  fastestMs: number;
  /** Rule-path ids that were missed, de-duplicated, in the order they came up. */
  missedIds: string[];
}

export function createRound(length: number): RoundState {
  return { length, results: [] };
}

export function recordResult(round: RoundState, result: RoundResult): RoundState {
  return { ...round, results: [...round.results, result] };
}

export function answeredCount(round: RoundState): number {
  return round.results.length;
}

export function isComplete(round: RoundState): boolean {
  return round.results.length >= round.length;
}

/**
 * Median rather than mean: one question where the user looked away shouldn't
 * define the round, and with only 5-20 samples a single 12s outlier moves a
 * mean far enough to wipe out a genuine improvement.
 */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function summarize(round: RoundState): RoundSummary {
  // Timing comes from correct answers only, matching how per-rule-path averages
  // are kept in srs/stats.ts - time spent being wrong measures hesitation, and
  // a timeout measures nothing at all.
  const correctTimes = round.results.filter((r) => r.correct).map((r) => r.ms);
  const missedIds: string[] = [];
  for (const r of round.results) {
    if (!r.correct && !missedIds.includes(r.id)) missedIds.push(r.id);
  }

  return {
    length: round.length,
    correct: round.results.filter((r) => r.correct).length,
    timedOut: round.results.filter((r) => r.timedOut).length,
    medianMs: median(correctTimes),
    fastestMs: correctTimes.length > 0 ? Math.min(...correctTimes) : 0,
    missedIds,
  };
}

export function toRecord(summary: RoundSummary, mode: string, ts: number): RoundRecord {
  return {
    ts,
    mode,
    length: summary.length,
    correct: summary.correct,
    medianMs: summary.medianMs,
    timedOut: summary.timedOut,
  };
}

export interface SpeedTrend {
  kind: 'first' | 'personal-best' | 'faster' | 'slower' | 'even' | 'unknown';
  /** Absolute difference against the recent baseline, in ms. 0 when not applicable. */
  deltaMs: number;
}

const TREND_WINDOW = 5;
/** Below this, a difference is round-to-round noise rather than a real change in speed. */
const TREND_NOISE_MS = 150;

/**
 * Compares this round's median against the recent baseline. `history` should be
 * the stored rounds *before* this one, oldest first.
 */
export function speedTrend(medianMs: number, history: RoundRecord[]): SpeedTrend {
  if (medianMs === 0) return { kind: 'unknown', deltaMs: 0 };

  const priorTimes = history.map((r) => r.medianMs).filter((ms) => ms > 0);
  if (priorTimes.length === 0) return { kind: 'first', deltaMs: 0 };

  if (medianMs < Math.min(...priorTimes)) {
    return { kind: 'personal-best', deltaMs: Math.min(...priorTimes) - medianMs };
  }

  const baseline = median(priorTimes.slice(-TREND_WINDOW));
  const delta = baseline - medianMs;
  if (Math.abs(delta) < TREND_NOISE_MS) return { kind: 'even', deltaMs: 0 };
  return { kind: delta > 0 ? 'faster' : 'slower', deltaMs: Math.abs(delta) };
}
