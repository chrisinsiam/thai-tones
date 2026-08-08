export interface RulePathStats {
  id: string;
  attempts: number;
  correct: number;
  /** Recency-weighted accuracy, in [0, 1]. Unseen paths start at a neutral 0.5. */
  ema: number;
  lastSeenAt: number;
  /** Recency-weighted response time in ms, over correct answers only. 0 = no samples yet. */
  emaMs: number;
}

const EMA_ALPHA = 0.3;

/**
 * Response-time samples outside this band are clamped in. A sub-200ms answer is
 * a lucky mash rather than a read, and anything past 15s stopped being a
 * reflex measurement a while ago.
 */
const MIN_SAMPLE_MS = 200;
const MAX_SAMPLE_MS = 15_000;

/**
 * Past this, assume the user walked away mid-question and drop the sample
 * entirely rather than clamping it - a pocketed phone shouldn't be able to
 * drag a rule-path's average up to the clamp ceiling.
 */
const ABANDONED_SAMPLE_MS = 30_000;

export function defaultStats(id: string): RulePathStats {
  return { id, attempts: 0, correct: 0, ema: 0.5, lastSeenAt: 0, emaMs: 0 };
}

/**
 * Folds one response time into the running average. Only correct answers carry
 * a usable signal: time-to-a-wrong-answer measures confusion, not fluency, so
 * including it would make a rule-path look slower exactly when the user is
 * still guessing at it.
 */
function foldResponseTime(previousMs: number, elapsedMs: number | undefined, correct: boolean): number {
  if (!correct || elapsedMs === undefined || !Number.isFinite(elapsedMs)) return previousMs;
  if (elapsedMs > ABANDONED_SAMPLE_MS) return previousMs;

  const sample = Math.min(MAX_SAMPLE_MS, Math.max(MIN_SAMPLE_MS, elapsedMs));
  if (previousMs === 0) return sample;
  return previousMs * (1 - EMA_ALPHA) + sample * EMA_ALPHA;
}

export function recordAnswer(
  stats: RulePathStats,
  correct: boolean,
  now: number,
  elapsedMs?: number,
): RulePathStats {
  return {
    id: stats.id,
    attempts: stats.attempts + 1,
    correct: stats.correct + (correct ? 1 : 0),
    ema: stats.ema * (1 - EMA_ALPHA) + (correct ? 1 : 0) * EMA_ALPHA,
    lastSeenAt: now,
    emaMs: foldResponseTime(stats.emaMs, elapsedMs, correct),
  };
}

/** Formats a response-time average for display. Returns null when there's no sample yet. */
export function formatResponseTime(emaMs: number): string | null {
  if (!emaMs) return null;
  return `${(emaMs / 1000).toFixed(1)}s`;
}
