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

const { defaultState, loadState, saveState, recordRulePathAnswer, recordSubSkillAnswer, setScaffoldVisible, bumpDailyAndStreak } =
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
      expect(state.rulePathStats[id]).toEqual({ id, attempts: 0, correct: 0, ema: 0.5, lastSeenAt: 0 });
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
