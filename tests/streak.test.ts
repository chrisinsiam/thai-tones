import { describe, it, expect } from 'vitest';
import { bumpDailyAndStreak, dateStrLocal, addDays, isStreakActive } from '../src/srs/streak.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

function tsFor(dateStr: string): number {
  return new Date(`${dateStr}T12:00:00`).getTime();
}

describe('dateStrLocal / addDays', () => {
  it('formats and shifts dates', () => {
    const d = new Date('2026-03-01T12:00:00');
    expect(dateStrLocal(d)).toBe('2026-03-01');
    expect(addDays('2026-03-01', 1)).toBe('2026-03-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('bumpDailyAndStreak', () => {
  it('starts a fresh streak at 1 on the first-ever answer', () => {
    const { daily, streak } = bumpDailyAndStreak({ date: '', count: 0 }, { current: 0, longest: 0, lastDate: '' }, tsFor('2026-03-01'));
    expect(daily).toEqual({ date: '2026-03-01', count: 1 });
    expect(streak).toEqual({ current: 1, longest: 1, lastDate: '2026-03-01' });
  });

  it('increments the daily count without touching streak on subsequent answers the same day', () => {
    const day1 = bumpDailyAndStreak({ date: '', count: 0 }, { current: 0, longest: 0, lastDate: '' }, tsFor('2026-03-01'));
    const day1Again = bumpDailyAndStreak(day1.daily, day1.streak, tsFor('2026-03-01') + 1000);
    expect(day1Again.daily).toEqual({ date: '2026-03-01', count: 2 });
    expect(day1Again.streak).toEqual({ current: 1, longest: 1, lastDate: '2026-03-01' });
  });

  it('extends the streak on the first answer of the next consecutive day', () => {
    const day1 = bumpDailyAndStreak({ date: '', count: 0 }, { current: 0, longest: 0, lastDate: '' }, tsFor('2026-03-01'));
    const day2 = bumpDailyAndStreak(day1.daily, day1.streak, tsFor('2026-03-02'));
    expect(day2.daily).toEqual({ date: '2026-03-02', count: 1 });
    expect(day2.streak).toEqual({ current: 2, longest: 2, lastDate: '2026-03-02' });
  });

  it('resets the streak to 1 after a missed day, but keeps the longest record', () => {
    const day1 = bumpDailyAndStreak({ date: '', count: 0 }, { current: 0, longest: 0, lastDate: '' }, tsFor('2026-03-01'));
    const day2 = bumpDailyAndStreak(day1.daily, day1.streak, tsFor('2026-03-02'));
    // skip 2026-03-03 entirely, resume on 2026-03-04 (a gap)
    const day4 = bumpDailyAndStreak(day2.daily, day2.streak, tsFor('2026-03-04'));
    expect(day4.streak).toEqual({ current: 1, longest: 2, lastDate: '2026-03-04' });
  });
});

describe('isStreakActive', () => {
  it('is active if last active day was today', () => {
    expect(isStreakActive({ current: 3, longest: 3, lastDate: '2026-03-01' }, tsFor('2026-03-01'))).toBe(true);
  });
  it('is active if last active day was yesterday (grace period before it lapses)', () => {
    expect(isStreakActive({ current: 3, longest: 3, lastDate: '2026-03-01' }, tsFor('2026-03-02'))).toBe(true);
  });
  it('is inactive after a full day gap', () => {
    expect(isStreakActive({ current: 3, longest: 3, lastDate: '2026-03-01' }, tsFor('2026-03-01') + 3 * DAY_MS)).toBe(false);
  });
});
