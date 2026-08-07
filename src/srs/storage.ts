import { enumerateRulePaths, rulePathId } from '../core/rulePaths.ts';
import { defaultStats, recordAnswer, type RulePathStats } from './stats.ts';
import { bumpDailyAndStreak as bumpDailyAndStreakPure, type DailyState, type StreakState } from './streak.ts';

const STORAGE_KEY = 'thai-tones:v1:state';
const SESSION_LOG_CAP = 500;

export type SubSkillCategory = 'classId' | 'liveDeadId' | 'markId';

export interface Preferences {
  scaffoldVisible: boolean;
  classChartVisible: boolean;
}

export interface SessionLogEntry {
  ts: number;
  mode: string;
  rulePathId: string;
  correct: boolean;
}

export interface PersistedState {
  schemaVersion: 1;
  rulePathStats: Record<string, RulePathStats>;
  subSkillStats: Record<SubSkillCategory, Record<string, RulePathStats>>;
  preferences: Preferences;
  sessionLog: SessionLogEntry[];
  streak: StreakState;
  daily: DailyState;
}

export function defaultState(): PersistedState {
  const rulePathStats: Record<string, RulePathStats> = {};
  for (const path of enumerateRulePaths()) {
    const id = rulePathId(path);
    rulePathStats[id] = defaultStats(id);
  }
  return {
    schemaVersion: 1,
    rulePathStats,
    subSkillStats: { classId: {}, liveDeadId: {}, markId: {} },
    preferences: { scaffoldVisible: true, classChartVisible: true },
    sessionLog: [],
    streak: { current: 0, longest: 0, lastDate: '' },
    daily: { date: '', count: 0 },
  };
}

/** Merges persisted data onto current defaults so new rule-paths (from a rule-engine change) are always present. */
function mergeWithDefaults(parsed: Partial<PersistedState>): PersistedState {
  const base = defaultState();
  return {
    schemaVersion: 1,
    rulePathStats: { ...base.rulePathStats, ...parsed.rulePathStats },
    subSkillStats: {
      classId: { ...base.subSkillStats.classId, ...parsed.subSkillStats?.classId },
      liveDeadId: { ...base.subSkillStats.liveDeadId, ...parsed.subSkillStats?.liveDeadId },
      markId: { ...base.subSkillStats.markId, ...parsed.subSkillStats?.markId },
    },
    preferences: { ...base.preferences, ...parsed.preferences },
    sessionLog: parsed.sessionLog ?? base.sessionLog,
    streak: { ...base.streak, ...parsed.streak },
    daily: { ...base.daily, ...parsed.daily },
  };
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (parsed.schemaVersion !== 1) return defaultState();
    return mergeWithDefaults(parsed);
  } catch {
    return defaultState();
  }
}

export function saveState(state: PersistedState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function recordRulePathAnswer(
  state: PersistedState,
  pathId: string,
  correct: boolean,
  now: number = Date.now(),
): PersistedState {
  const prevStats = state.rulePathStats[pathId] ?? defaultStats(pathId);
  const nextStats = recordAnswer(prevStats, correct, now);
  const sessionLog = [...state.sessionLog, { ts: now, mode: 'combined', rulePathId: pathId, correct }].slice(
    -SESSION_LOG_CAP,
  );
  return {
    ...state,
    rulePathStats: { ...state.rulePathStats, [pathId]: nextStats },
    sessionLog,
  };
}

export function recordSubSkillAnswer(
  state: PersistedState,
  category: SubSkillCategory,
  key: string,
  correct: boolean,
  now: number = Date.now(),
): PersistedState {
  const prevStats = state.subSkillStats[category][key] ?? defaultStats(key);
  const nextStats = recordAnswer(prevStats, correct, now);
  return {
    ...state,
    subSkillStats: {
      ...state.subSkillStats,
      [category]: { ...state.subSkillStats[category], [key]: nextStats },
    },
  };
}

export function setScaffoldVisible(state: PersistedState, visible: boolean): PersistedState {
  return { ...state, preferences: { ...state.preferences, scaffoldVisible: visible } };
}

export function setClassChartVisible(state: PersistedState, visible: boolean): PersistedState {
  return { ...state, preferences: { ...state.preferences, classChartVisible: visible } };
}

/** Bumps today's answer count and extends/resets the day-streak. Called once per answer, after recording rule/sub-skill stats. */
export function bumpDailyAndStreak(state: PersistedState, now: number = Date.now()): PersistedState {
  const { daily, streak } = bumpDailyAndStreakPure(state.daily, state.streak, now);
  return { ...state, daily, streak };
}
