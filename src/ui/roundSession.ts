import type { RoundSummary } from '../round.ts';
import type { RoundRecord } from '../srs/storage.ts';

/**
 * In-memory handoff between the drill and its summary screen. The hash router
 * carries no parameters, and a finished round holds more than fits in a URL
 * (which rule-paths were missed, and the history to compare against). Nothing
 * here needs to survive a reload - the durable part of a round is already in
 * `roundHistory` - so the summary view just falls back to an empty state if
 * someone lands on it cold.
 */

export interface FinishedRound {
  modeKey: string;
  summary: RoundSummary;
  /** Rounds stored *before* this one, so the trend compares against the past. */
  priorHistory: RoundRecord[];
}

let finished: FinishedRound | null = null;
let pendingPool: string[] | null = null;

export function setFinishedRound(value: FinishedRound): void {
  finished = value;
}

export function getFinishedRound(): FinishedRound | null {
  return finished;
}

/** Scopes the next round to a specific set of rule-paths, e.g. "drill my misses". */
export function setPendingPool(ids: string[]): void {
  pendingPool = ids.length > 0 ? [...ids] : null;
}

/** Reads and clears the override, so it applies to exactly one round. */
export function takePendingPool(): string[] | null {
  const pool = pendingPool;
  pendingPool = null;
  return pool;
}
