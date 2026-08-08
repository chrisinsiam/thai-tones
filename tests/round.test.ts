import { describe, it, expect } from 'vitest';
import {
  answeredCount,
  createRound,
  isComplete,
  median,
  recordResult,
  speedTrend,
  summarize,
  toRecord,
  type RoundResult,
  type RoundState,
} from '../src/round.ts';
import type { RoundRecord } from '../src/srs/storage.ts';

function result(over: Partial<RoundResult> = {}): RoundResult {
  return { id: 'mid|live|none', correct: true, ms: 2000, timedOut: false, ...over };
}

function roundOf(results: RoundResult[], length = results.length): RoundState {
  return results.reduce(recordResult, createRound(length));
}

describe('round progression', () => {
  it('accumulates results immutably', () => {
    const empty = createRound(3);
    const after = recordResult(empty, result());
    expect(answeredCount(empty)).toBe(0);
    expect(answeredCount(after)).toBe(1);
  });

  it('completes once the configured number of questions is answered', () => {
    let round = createRound(2);
    expect(isComplete(round)).toBe(false);
    round = recordResult(round, result());
    expect(isComplete(round)).toBe(false);
    round = recordResult(round, result());
    expect(isComplete(round)).toBe(true);
  });
});

describe('median', () => {
  it('returns the middle value for an odd count', () => {
    expect(median([3000, 1000, 2000])).toBe(2000);
  });

  it('averages the two middle values for an even count', () => {
    expect(median([1000, 2000, 3000, 5000])).toBe(2500);
  });

  it('is unmoved by a single outlier, unlike a mean', () => {
    expect(median([1000, 1100, 1200, 1300, 20000])).toBe(1200);
  });

  it('returns 0 for no samples', () => {
    expect(median([])).toBe(0);
  });
});

describe('summarize', () => {
  it('scores the round and lists what was missed', () => {
    const round = roundOf([
      result({ id: 'a', correct: true, ms: 1000 }),
      result({ id: 'b', correct: false, ms: 4000 }),
      result({ id: 'c', correct: true, ms: 3000 }),
    ]);
    const summary = summarize(round);

    expect(summary.correct).toBe(2);
    expect(summary.length).toBe(3);
    expect(summary.missedIds).toEqual(['b']);
    expect(summary.fastestMs).toBe(1000);
  });

  it('times only the correct answers', () => {
    const round = roundOf([
      result({ correct: true, ms: 1000 }),
      result({ correct: false, ms: 9000 }),
      result({ correct: true, ms: 3000 }),
    ]);
    expect(summarize(round).medianMs).toBe(2000); // ignores the 9000
  });

  it('counts timeouts and reports no time when nothing was answered correctly', () => {
    const round = roundOf([
      result({ correct: false, ms: 8000, timedOut: true }),
      result({ correct: false, ms: 8000, timedOut: true }),
    ]);
    const summary = summarize(round);

    expect(summary.timedOut).toBe(2);
    expect(summary.correct).toBe(0);
    expect(summary.medianMs).toBe(0);
    expect(summary.fastestMs).toBe(0);
  });

  it('de-duplicates a rule-path missed more than once', () => {
    const round = roundOf([
      result({ id: 'b', correct: false }),
      result({ id: 'b', correct: false }),
      result({ id: 'c', correct: false }),
    ]);
    expect(summarize(round).missedIds).toEqual(['b', 'c']);
  });
});

describe('toRecord', () => {
  it('flattens a summary into the persisted shape', () => {
    const summary = summarize(roundOf([result({ correct: true, ms: 2000 }), result({ correct: false })]));
    expect(toRecord(summary, 'combined', 555)).toEqual({
      ts: 555,
      mode: 'combined',
      length: 2,
      correct: 1,
      medianMs: 2000,
      timedOut: 0,
    });
  });
});

describe('speedTrend', () => {
  function history(...medians: number[]): RoundRecord[] {
    return medians.map((medianMs, i) => ({ ts: i, mode: 'combined', length: 10, correct: 8, medianMs, timedOut: 0 }));
  }

  it('reports the first timed round as such', () => {
    expect(speedTrend(2000, [])).toEqual({ kind: 'first', deltaMs: 0 });
  });

  it('reports a personal best when it beats every prior round', () => {
    const trend = speedTrend(1500, history(2000, 1800, 2200));
    expect(trend.kind).toBe('personal-best');
    expect(trend.deltaMs).toBe(300); // against the previous best of 1800
  });

  it('reports faster against the recent baseline without claiming a best', () => {
    const trend = speedTrend(1900, history(1500, 2400, 2500, 2600));
    expect(trend.kind).toBe('faster');
    expect(trend.deltaMs).toBe(550); // baseline is the median of all four, (2400 + 2500) / 2
  });

  it('reports slower when the round regressed', () => {
    expect(speedTrend(3000, history(2000, 2000, 2000)).kind).toBe('slower');
  });

  it('treats a sub-noise difference as even rather than progress', () => {
    const trend = speedTrend(2050, history(2000, 2000, 2000));
    expect(trend.kind).toBe('even');
    expect(trend.deltaMs).toBe(0);
  });

  it('reports unknown when the round produced no timing at all', () => {
    expect(speedTrend(0, history(2000)).kind).toBe('unknown');
  });

  it('ignores prior rounds that had no timing', () => {
    expect(speedTrend(2000, history(0, 0)).kind).toBe('first');
  });
});
