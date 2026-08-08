import { describe, it, expect } from 'vitest';
import { defaultStats, formatResponseTime, recordAnswer } from '../src/srs/stats.ts';

describe('recordAnswer accuracy tracking', () => {
  it('counts attempts and correct answers, and moves the EMA toward the result', () => {
    const first = recordAnswer(defaultStats('x'), true, 1000);
    expect(first.attempts).toBe(1);
    expect(first.correct).toBe(1);
    expect(first.ema).toBeCloseTo(0.65); // 0.5 * 0.7 + 1 * 0.3
    expect(first.lastSeenAt).toBe(1000);

    const second = recordAnswer(first, false, 2000);
    expect(second.correct).toBe(1);
    expect(second.ema).toBeCloseTo(0.455);
  });
});

describe('response-time tracking', () => {
  it('seeds emaMs with the first correct sample rather than easing up from zero', () => {
    const stats = recordAnswer(defaultStats('x'), true, 1000, 3000);
    expect(stats.emaMs).toBe(3000);
  });

  it('folds later samples with the same alpha as accuracy', () => {
    let stats = recordAnswer(defaultStats('x'), true, 1000, 3000);
    stats = recordAnswer(stats, true, 2000, 1000);
    expect(stats.emaMs).toBeCloseTo(2400); // 3000 * 0.7 + 1000 * 0.3
  });

  it('ignores the time taken to answer incorrectly', () => {
    let stats = recordAnswer(defaultStats('x'), true, 1000, 2000);
    stats = recordAnswer(stats, false, 2000, 12000);
    expect(stats.emaMs).toBe(2000);
  });

  it('clamps implausibly fast and slow samples into the measurable band', () => {
    expect(recordAnswer(defaultStats('x'), true, 1000, 50).emaMs).toBe(200);
    expect(recordAnswer(defaultStats('x'), true, 1000, 20_000).emaMs).toBe(15_000);
  });

  it('drops a sample from a question the user clearly walked away from', () => {
    let stats = recordAnswer(defaultStats('x'), true, 1000, 2000);
    stats = recordAnswer(stats, true, 2000, 120_000);
    expect(stats.emaMs).toBe(2000);
    expect(stats.attempts).toBe(2); // the answer still counts, only the timing is discarded
  });

  it('leaves emaMs alone when no timing was captured', () => {
    const stats = recordAnswer(defaultStats('x'), true, 1000);
    expect(stats.emaMs).toBe(0);
  });
});

describe('formatResponseTime', () => {
  it('renders seconds to one decimal, and nothing at all without a sample', () => {
    expect(formatResponseTime(2440)).toBe('2.4s');
    expect(formatResponseTime(0)).toBeNull();
  });
});
