import { describe, it, expect } from 'vitest';
import { pickNextRulePath, type Rng } from '../src/srs/scheduler.ts';
import { defaultStats, type RulePathStats } from '../src/srs/stats.ts';

class ScriptedRng implements Rng {
  private index = 0;
  constructor(private readonly values: number[]) {}
  next(): number {
    const v = this.values[this.index % this.values.length];
    this.index++;
    return v;
  }
}

describe('pickNextRulePath', () => {
  it('returns the only path when there is just one', () => {
    expect(pickNextRulePath(['a'], {})).toBe('a');
  });

  it('strongly favors a low-accuracy path over a mastered one', () => {
    const ids = ['weak', 'mastered'];
    const stats: Record<string, RulePathStats> = {
      weak: { ...defaultStats('weak'), ema: 0.1, attempts: 5, lastSeenAt: 1000 },
      mastered: { ...defaultStats('mastered'), ema: 0.98, attempts: 20, lastSeenAt: 1000 },
    };
    // rng.next() = 0.5 skips the 10% exploration branch (0.5 >= 0.1),
    // then a value near the middle of the roulette-wheel range should land
    // on the much-larger "weak" slice.
    const rng = new ScriptedRng([0.5, 0.5]);
    const picked = pickNextRulePath(ids, stats, { now: 1000, rng });
    expect(picked).toBe('weak');
  });

  it('discounts the immediately-previous path so it rarely repeats back-to-back', () => {
    const ids = ['a', 'b'];
    // identical stats for both -> without the discount a mid-roll roulette pick is a coin flip;
    // with the previous-path discount applied to 'a', the same roll must land on 'b'.
    const stats: Record<string, RulePathStats> = {
      a: defaultStats('a'),
      b: defaultStats('b'),
    };
    const rng = new ScriptedRng([0.5, 0.5]);
    const picked = pickNextRulePath(ids, stats, { now: 1000, previousId: 'a', rng });
    expect(picked).toBe('b');
  });

  it('exploration branch avoids the previous path when possible', () => {
    const ids = ['a', 'b'];
    const stats: Record<string, RulePathStats> = { a: defaultStats('a'), b: defaultStats('b') };
    // first next() < 0.1 triggers exploration; second next() picks within the filtered pool
    const rng = new ScriptedRng([0.05, 0.9]);
    const picked = pickNextRulePath(ids, stats, { now: 1000, previousId: 'a', rng });
    expect(picked).toBe('b');
  });

  it('treats an unseen path (missing from statsById) as neutral 0.5 accuracy', () => {
    const ids = ['seen', 'unseen'];
    const stats: Record<string, RulePathStats> = {
      seen: { ...defaultStats('seen'), ema: 0.99, attempts: 50, lastSeenAt: 1000 },
    };
    const rng = new ScriptedRng([0.5, 0.95]);
    const picked = pickNextRulePath(ids, stats, { now: 1000, rng });
    expect(picked).toBe('unseen');
  });
});
