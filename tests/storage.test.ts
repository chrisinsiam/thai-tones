import { describe, it, expect, beforeEach } from 'vitest';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length() {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

(globalThis as unknown as { localStorage: Storage }).localStorage = new MemoryStorage();

const { defaultState, loadState, saveState, recordRulePathAnswer, recordSubSkillAnswer, setScaffoldVisible, bumpDailyAndStreak, recordRound } =
  await import('../src/srs/storage.ts');
const { enumerateRulePaths, rulePathId } = await import('../src/core/rulePaths.ts');

beforeEach(() => {
  localStorage.clear();
});

describe('defaultState', () => {
  it('seeds a stats entry for every one of the 33 valid rule-paths', () => {
    const state = defaultState();
    const ids = enumerateRulePaths().map(rulePathId);
    expect(ids).toHaveLength(33);
    for (const id of ids) {
      expect(state.rulePathStats[id]).toEqual({ id, attempts: 0, correct: 0, ema: 0.5, lastSeenAt: 0, emaMs: 0 });
    }
  });

  it('seeds empty streak and daily tracking', () => {
    const state = defaultState();
    expect(state.streak).toEqual({ current: 0, longest: 0, lastDate: '' });
    expect(state.daily).toEqual({ date: '', count: 0 });
  });
});

describe('bumpDailyAndStreak', () => {
  it('extends streak and daily count, immutably', () => {
    const before = defaultState();
    const after = bumpDailyAndStreak(before, new Date('2026-03-01T12:00:00').getTime());
    expect(after.daily).toEqual({ date: '2026-03-01', count: 1 });
    expect(after.streak).toEqual({ current: 1, longest: 1, lastDate: '2026-03-01' });
    expect(before.daily).toEqual({ date: '', count: 0 });
  });
});

describe('loadState / saveState round-trip', () => {
  it('returns defaults when nothing is stored yet', () => {
    expect(loadState()).toEqual(defaultState());
  });

  it('persists and reloads state, including an answer recorded on a rule-path', () => {
    const path = enumerateRulePaths()[0];
    const id = rulePathId(path);
    const state = recordRulePathAnswer(defaultState(), id, true, 1000);

    saveState(state);
    const reloaded = loadState();

    expect(reloaded.rulePathStats[id].attempts).toBe(1);
    expect(reloaded.rulePathStats[id].correct).toBe(1);
    expect(reloaded.sessionLog).toHaveLength(1);
    expect(reloaded.sessionLog[0]).toEqual({ ts: 1000, mode: 'combined', rulePathId: id, correct: true });
  });

  it('backfills missing rule-paths if the stored blob predates a rule-engine change', () => {
    const partial = { schemaVersion: 1, rulePathStats: {}, subSkillStats: { classId: {}, liveDeadId: {}, markId: {} }, preferences: { scaffoldVisible: false }, sessionLog: [] };
    localStorage.setItem('thai-tones:v1:state', JSON.stringify(partial));

    const reloaded = loadState();
    expect(Object.keys(reloaded.rulePathStats)).toHaveLength(33);
    expect(reloaded.preferences.scaffoldVisible).toBe(false);
  });

  it('falls back to defaults on a schema version mismatch', () => {
    localStorage.setItem('thai-tones:v1:state', JSON.stringify({ schemaVersion: 999 }));
    expect(loadState()).toEqual(defaultState());
  });

  it('falls back to defaults on unparseable JSON', () => {
    localStorage.setItem('thai-tones:v1:state', 'not json');
    expect(loadState()).toEqual(defaultState());
  });
});

describe('schema v1 -> v2 migration', () => {
  const id = rulePathId(enumerateRulePaths()[0]);

  /** A blob in the shape the app wrote before response-time tracking existed. */
  function v1Blob() {
    return {
      schemaVersion: 1,
      rulePathStats: { [id]: { id, attempts: 12, correct: 9, ema: 0.72, lastSeenAt: 1700000000000 } },
      subSkillStats: { classId: { 'ก': { id: 'ก', attempts: 4, correct: 4, ema: 0.9, lastSeenAt: 1700000000000 } }, liveDeadId: {}, markId: {} },
      preferences: { scaffoldVisible: false, classChartVisible: true },
      sessionLog: [{ ts: 1700000000000, mode: 'combined', rulePathId: id, correct: true }],
      streak: { current: 6, longest: 11, lastDate: '2026-03-01' },
      daily: { date: '2026-03-01', count: 7 },
    };
  }

  it('preserves drill history, streak and daily progress rather than resetting', () => {
    localStorage.setItem('thai-tones:v1:state', JSON.stringify(v1Blob()));
    const state = loadState();

    expect(state.rulePathStats[id].attempts).toBe(12);
    expect(state.rulePathStats[id].correct).toBe(9);
    expect(state.rulePathStats[id].ema).toBeCloseTo(0.72);
    expect(state.subSkillStats.classId['ก'].attempts).toBe(4);
    expect(state.streak).toEqual({ current: 6, longest: 11, lastDate: '2026-03-01' });
    expect(state.daily).toEqual({ date: '2026-03-01', count: 7 });
    expect(state.sessionLog).toHaveLength(1);
  });

  it('backfills emaMs on every stats entry, not just the ones the merge touches', () => {
    localStorage.setItem('thai-tones:v1:state', JSON.stringify(v1Blob()));
    const state = loadState();

    expect(state.rulePathStats[id].emaMs).toBe(0);
    expect(state.subSkillStats.classId['ก'].emaMs).toBe(0);
    for (const stats of Object.values(state.rulePathStats)) {
      expect(Number.isFinite(stats.emaMs)).toBe(true);
    }
  });

  it('seeds the v2 preference fields while keeping the v1 ones', () => {
    localStorage.setItem('thai-tones:v1:state', JSON.stringify(v1Blob()));
    const state = loadState();

    expect(state.preferences.scaffoldVisible).toBe(false);
    expect(state.preferences.dailyGoal).toBe(10);
    expect(state.preferences.autoAdvance).toBe(true);
    expect(state.preferences.roundLength).toBe(10);
    expect(state.roundHistory).toEqual([]);
    expect(state.schemaVersion).toBe(2);
  });

  it('upgrades in place, so the next save writes v2', () => {
    localStorage.setItem('thai-tones:v1:state', JSON.stringify(v1Blob()));
    saveState(loadState());

    const written = JSON.parse(localStorage.getItem('thai-tones:v1:state')!);
    expect(written.schemaVersion).toBe(2);
    expect(written.rulePathStats[id].attempts).toBe(12);
  });
});

describe('session log tagging', () => {
  it('records the mode that produced the answer, not always "combined"', () => {
    const id = rulePathId(enumerateRulePaths()[0]);
    let state = recordRulePathAnswer(defaultState(), id, true, 1000, 'weakspots');
    state = recordSubSkillAnswer(state, 'classId', 'ก', true, 2000, 'class');

    expect(state.sessionLog.map((e) => e.mode)).toEqual(['weakspots', 'class']);
  });
});

describe('recordRound', () => {
  it('appends round records and caps the history at 50', () => {
    let state = defaultState();
    for (let i = 0; i < 55; i++) {
      state = recordRound(state, { ts: i, mode: 'combined', length: 10, correct: 8, medianMs: 2000, timedOut: 0 });
    }
    expect(state.roundHistory).toHaveLength(50);
    expect(state.roundHistory[0].ts).toBe(5);
    expect(state.roundHistory.at(-1)!.ts).toBe(54);
  });
});

describe('recordSubSkillAnswer', () => {
  it('tracks stats per key within a sub-skill category without touching others', () => {
    let state = defaultState();
    state = recordSubSkillAnswer(state, 'classId', 'mid', true, 500);
    state = recordSubSkillAnswer(state, 'classId', 'mid', false, 600);

    expect(state.subSkillStats.classId.mid.attempts).toBe(2);
    expect(state.subSkillStats.classId.mid.correct).toBe(1);
    expect(state.subSkillStats.liveDeadId).toEqual({});
  });
});

describe('setScaffoldVisible', () => {
  it('updates only the scaffoldVisible preference', () => {
    const state = setScaffoldVisible(defaultState(), false);
    expect(state.preferences.scaffoldVisible).toBe(false);
  });
});
