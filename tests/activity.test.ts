import { describe, it, expect } from 'vitest';
import { activityPeak, recentActivity } from '../src/srs/activity.ts';
import type { SessionLogEntry } from '../src/srs/storage.ts';

function entry(dateStr: string): SessionLogEntry {
  return { ts: new Date(`${dateStr}T12:00:00`).getTime(), mode: 'combined', rulePathId: 'mid|live|none', correct: true };
}

const now = new Date('2026-03-08T20:00:00').getTime();

describe('recentActivity', () => {
  it('returns a fixed 7-day window ending today, oldest first', () => {
    const activity = recentActivity([], now);
    expect(activity).toHaveLength(7);
    expect(activity[0].date).toBe('2026-03-02');
    expect(activity[6].date).toBe('2026-03-08');
  });

  it('counts answers per day and keeps empty days at zero', () => {
    const activity = recentActivity([entry('2026-03-08'), entry('2026-03-08'), entry('2026-03-06')], now);
    expect(activity.find((d) => d.date === '2026-03-08')!.count).toBe(2);
    expect(activity.find((d) => d.date === '2026-03-07')!.count).toBe(0);
    expect(activity.find((d) => d.date === '2026-03-06')!.count).toBe(1);
  });

  it('ignores entries older than the window', () => {
    const activity = recentActivity([entry('2026-02-01'), entry('2026-03-08')], now);
    expect(activity.reduce((sum, d) => sum + d.count, 0)).toBe(1);
  });

  it('counts every mode, not just the combined drill', () => {
    const log: SessionLogEntry[] = [
      { ...entry('2026-03-08'), mode: 'class' },
      { ...entry('2026-03-08'), mode: 'weakspots' },
    ];
    expect(recentActivity(log, now).at(-1)!.count).toBe(2);
  });

  it('honours a custom window length', () => {
    expect(recentActivity([], now, 3)).toHaveLength(3);
  });
});

describe('activityPeak', () => {
  it('finds the busiest day, and is 0 for an empty week', () => {
    expect(activityPeak(recentActivity([entry('2026-03-08'), entry('2026-03-08')], now))).toBe(2);
    expect(activityPeak(recentActivity([], now))).toBe(0);
  });
});
