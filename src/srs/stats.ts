export interface RulePathStats {
  id: string;
  attempts: number;
  correct: number;
  /** Recency-weighted accuracy, in [0, 1]. Unseen paths start at a neutral 0.5. */
  ema: number;
  lastSeenAt: number;
}

const EMA_ALPHA = 0.3;

export function defaultStats(id: string): RulePathStats {
  return { id, attempts: 0, correct: 0, ema: 0.5, lastSeenAt: 0 };
}

export function recordAnswer(stats: RulePathStats, correct: boolean, now: number): RulePathStats {
  return {
    id: stats.id,
    attempts: stats.attempts + 1,
    correct: stats.correct + (correct ? 1 : 0),
    ema: stats.ema * (1 - EMA_ALPHA) + (correct ? 1 : 0) * EMA_ALPHA,
    lastSeenAt: now,
  };
}
