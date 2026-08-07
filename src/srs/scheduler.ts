import { defaultStats, type RulePathStats } from './stats.ts';

export interface Rng {
  next(): number; // [0, 1)
}

const defaultRng: Rng = { next: () => Math.random() };

const RECENCY_SCALE_MINUTES = 30;
const RECENCY_FACTOR_CAP = 3;
const WEIGHT_FLOOR = 0.05;
const EXPLORATION_RATE = 0.1;
const PREVIOUS_PATH_DISCOUNT = 0.1;

function weight(stats: RulePathStats, now: number): number {
  const minutesSince = stats.lastSeenAt === 0 ? Number.POSITIVE_INFINITY : (now - stats.lastSeenAt) / 60_000;
  const recencyFactor = Math.min(RECENCY_FACTOR_CAP, 1 + minutesSince / RECENCY_SCALE_MINUTES);
  return (1 - stats.ema) * recencyFactor + WEIGHT_FLOOR;
}

/**
 * Lightweight adaptive scheduler: weighted-random sampling favoring rule-paths
 * with lower recent accuracy and longer time since last seen, with a fixed
 * exploration rate for coverage and a discount on immediate repeats.
 */
export function pickNextRulePath(
  pathIds: string[],
  statsById: Record<string, RulePathStats>,
  opts: { now?: number; previousId?: string | null; rng?: Rng } = {},
): string {
  if (pathIds.length === 0) throw new Error('pickNextRulePath: no rule paths given');
  if (pathIds.length === 1) return pathIds[0];

  const now = opts.now ?? Date.now();
  const rng = opts.rng ?? defaultRng;
  const previousId = opts.previousId ?? null;

  if (rng.next() < EXPLORATION_RATE) {
    const pool = pathIds.filter((id) => id !== previousId);
    const candidates = pool.length > 0 ? pool : pathIds;
    return candidates[Math.floor(rng.next() * candidates.length)];
  }

  const weights = pathIds.map((id) => {
    const stats = statsById[id] ?? defaultStats(id);
    const w = weight(stats, now);
    return id === previousId ? w * PREVIOUS_PATH_DISCOUNT : w;
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng.next() * total;
  for (let i = 0; i < pathIds.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pathIds[i];
  }
  return pathIds[pathIds.length - 1];
}
