export interface StreakState {
  current: number;
  longest: number;
  lastDate: string;
}

export interface DailyState {
  date: string;
  count: number;
}

export function dateStrLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return dateStrLocal(d);
}

/** Whether a streak is still "alive" as of now - i.e. its last active day was today or yesterday. */
export function isStreakActive(streak: StreakState, now: number): boolean {
  const today = dateStrLocal(new Date(now));
  const yesterday = addDays(today, -1);
  return streak.lastDate === today || streak.lastDate === yesterday;
}

/**
 * Bumps today's answer count and, on the first answer of a new day, extends
 * the streak if yesterday was active (or resets to 1 if there was a gap).
 */
export function bumpDailyAndStreak(
  daily: DailyState,
  streak: StreakState,
  now: number,
): { daily: DailyState; streak: StreakState } {
  const today = dateStrLocal(new Date(now));
  const yesterday = addDays(today, -1);
  const firstToday = daily.date !== today;

  const nextDaily: DailyState = firstToday ? { date: today, count: 1 } : { ...daily, count: daily.count + 1 };

  let nextStreak = streak;
  if (firstToday) {
    if (streak.lastDate === yesterday) {
      const current = streak.current + 1;
      nextStreak = { current, longest: Math.max(streak.longest, current), lastDate: today };
    } else {
      nextStreak = { current: 1, longest: Math.max(streak.longest, 1), lastDate: today };
    }
  }

  return { daily: nextDaily, streak: nextStreak };
}
