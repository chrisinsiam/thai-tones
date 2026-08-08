import type { SessionLogEntry } from './storage.ts';
import { addDays, dateStrLocal } from './streak.ts';

export interface DayActivity {
  date: string;
  count: number;
}

/**
 * Buckets the session log into the last `days` calendar days, oldest first,
 * including days with no activity so the strip keeps a fixed shape. Uses the
 * same local-date helpers as the streak, so a late-night session lands on the
 * day the user thinks it did.
 */
export function recentActivity(log: SessionLogEntry[], now: number, days = 7): DayActivity[] {
  const today = dateStrLocal(new Date(now));
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    buckets.set(addDays(today, -i), 0);
  }

  for (const entry of log) {
    const date = dateStrLocal(new Date(entry.ts));
    const current = buckets.get(date);
    if (current !== undefined) buckets.set(date, current + 1);
  }

  return Array.from(buckets, ([date, count]) => ({ date, count }));
}

/** Scales a day's count against the busiest day in the window, for bar heights. */
export function activityPeak(activity: DayActivity[]): number {
  return activity.reduce((max, d) => Math.max(max, d.count), 0);
}
