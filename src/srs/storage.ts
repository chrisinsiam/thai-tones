import {
  AUTO_ADVANCE,
  CELEBRATIONS_ENABLED,
  DAILY_GOAL,
  ROUND_LENGTH,
  SPEED_PRESSURE,
} from '../config.ts';
import { enumerateRulePaths, rulePathId } from '../core/rulePaths.ts';
import { defaultStats, recordAnswer, type RulePathStats } from './stats.ts';
import { bumpDailyAndStreak as bumpDailyAndStreakPure, type DailyState, type StreakState } from './streak.ts';

/**
 * The "v1" here is the storage-key namespace, not the schema version - it stays
 * fixed so that a schema bump can still find and migrate the existing blob.
 * The schema version lives inside the payload.
 */
const STORAGE_KEY = 'thai-tones:v1:state';
const SCHEMA_VERSION = 2;
const SESSION_LOG_CAP = 500;
const ROUND_HISTORY_CAP = 50;

export type SubSkillCategory = 'classId' | 'liveDeadId' | 'markId';

export interface Preferences {
  scaffoldVisible: boolean;
  classChartVisible: boolean;
  dailyGoal: number;
  celebrations: boolean;
  autoAdvance: boolean;
  speedPressure: boolean;
  roundLength: number;
}

export interface SessionLogEntry {
  ts: number;
  mode: string;
  rulePathId: string;
  correct: boolean;
}

/** One completed speed round, kept so the summary screen can show a speed trend. */
export interface RoundRecord {
  ts: number;
  mode: string;
  length: number;
  correct: number;
  medianMs: number;
  timedOut: number;
}

export interface PersistedState {
  schemaVersion: number;
  rulePathStats: Record<string, RulePathStats>;
  subSkillStats: Record<SubSkillCategory, Record<string, RulePathStats>>;
  preferences: Preferences;
  sessionLog: SessionLogEntry[];
  roundHistory: RoundRecord[];
  streak: StreakState;
  daily: DailyState;
}

export function defaultPreferences(): Preferences {
  return {
    scaffoldVisible: true,
    classChartVisible: true,
    dailyGoal: DAILY_GOAL,
    celebrations: CELEBRATIONS_ENABLED,
    autoAdvance: AUTO_ADVANCE,
    speedPressure: SPEED_PRESSURE,
    roundLength: ROUND_LENGTH,
  };
}

export function defaultState(): PersistedState {
  const rulePathStats: Record<string, RulePathStats> = {};
  for (const path of enumerateRulePaths()) {
    const id = rulePathId(path);
    rulePathStats[id] = defaultStats(id);
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    rulePathStats,
    subSkillStats: { classId: {}, liveDeadId: {}, markId: {} },
    preferences: defaultPreferences(),
    sessionLog: [],
    roundHistory: [],
    streak: { current: 0, longest: 0, lastDate: '' },
    daily: { date: '', count: 0 },
  };
}

/**
 * Fills in fields a stored stats object predates. This has to happen per-entry:
 * `mergeWithDefaults` spreads whole `RulePathStats` objects, so a v1 entry
 * missing `emaMs` would survive the merge intact and then poison every average
 * it touched with NaN.
 */
function normalizeStats(id: string, stored: Partial<RulePathStats> | undefined): RulePathStats {
  const base = defaultStats(id);
  if (!stored) return base;
  return {
    id,
    attempts: stored.attempts ?? base.attempts,
    correct: stored.correct ?? base.correct,
    ema: stored.ema ?? base.ema,
    lastSeenAt: stored.lastSeenAt ?? base.lastSeenAt,
    emaMs: stored.emaMs ?? base.emaMs,
  };
}

function normalizeStatsRecord(stored: Record<string, Partial<RulePathStats>> | undefined): Record<string, RulePathStats> {
  const out: Record<string, RulePathStats> = {};
  for (const [id, stats] of Object.entries(stored ?? {})) {
    out[id] = normalizeStats(id, stats);
  }
  return out;
}

/** Merges persisted data onto current defaults so new rule-paths (from a rule-engine change) are always present. */
function mergeWithDefaults(parsed: Partial<PersistedState>): PersistedState {
  const base = defaultState();
  return {
    schemaVersion: SCHEMA_VERSION,
    rulePathStats: { ...base.rulePathStats, ...normalizeStatsRecord(parsed.rulePathStats) },
    subSkillStats: {
      classId: { ...base.subSkillStats.classId, ...normalizeStatsRecord(parsed.subSkillStats?.classId) },
      liveDeadId: { ...base.subSkillStats.liveDeadId, ...normalizeStatsRecord(parsed.subSkillStats?.liveDeadId) },
      markId: { ...base.subSkillStats.markId, ...normalizeStatsRecord(parsed.subSkillStats?.markId) },
    },
    preferences: { ...base.preferences, ...parsed.preferences },
    sessionLog: parsed.sessionLog ?? base.sessionLog,
    roundHistory: parsed.roundHistory ?? base.roundHistory,
    streak: { ...base.streak, ...parsed.streak },
    daily: { ...base.daily, ...parsed.daily },
  };
}

/**
 * Loads a blob written by any schema version we still understand. Unknown
 * versions and unparseable JSON fall back to defaults, but a recognised older
 * version is migrated rather than discarded - the drill history and day-streak
 * are the whole value of the app and can't be re-earned.
 */
export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return hydrate(JSON.parse(raw) as Partial<PersistedState>);
  } catch {
    return defaultState();
  }
}

/** Shared by loadState and Settings' import, so a stale backup file takes the same migration path. */
export function hydrate(parsed: Partial<PersistedState>): PersistedState {
  if (parsed.schemaVersion === 1 || parsed.schemaVersion === SCHEMA_VERSION) {
    return mergeWithDefaults(parsed);
  }
  return defaultState();
}

export function saveState(state: PersistedState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearState(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function recordRulePathAnswer(
  state: PersistedState,
  pathId: string,
  correct: boolean,
  now: number = Date.now(),
  mode: string = 'combined',
  elapsedMs?: number,
): PersistedState {
  const prevStats = state.rulePathStats[pathId] ?? defaultStats(pathId);
  const nextStats = recordAnswer(prevStats, correct, now, elapsedMs);
  return {
    ...state,
    rulePathStats: { ...state.rulePathStats, [pathId]: nextStats },
    sessionLog: appendSessionLog(state.sessionLog, { ts: now, mode, rulePathId: pathId, correct }),
  };
}

export function recordSubSkillAnswer(
  state: PersistedState,
  category: SubSkillCategory,
  key: string,
  correct: boolean,
  now: number = Date.now(),
  mode: string = category,
  elapsedMs?: number,
): PersistedState {
  const prevStats = state.subSkillStats[category][key] ?? defaultStats(key);
  const nextStats = recordAnswer(prevStats, correct, now, elapsedMs);
  return {
    ...state,
    subSkillStats: {
      ...state.subSkillStats,
      [category]: { ...state.subSkillStats[category], [key]: nextStats },
    },
    sessionLog: appendSessionLog(state.sessionLog, { ts: now, mode, rulePathId: key, correct }),
  };
}

function appendSessionLog(log: SessionLogEntry[], entry: SessionLogEntry): SessionLogEntry[] {
  return [...log, entry].slice(-SESSION_LOG_CAP);
}

export function recordRound(state: PersistedState, record: RoundRecord): PersistedState {
  return { ...state, roundHistory: [...state.roundHistory, record].slice(-ROUND_HISTORY_CAP) };
}

export function setPreferences(state: PersistedState, patch: Partial<Preferences>): PersistedState {
  return { ...state, preferences: { ...state.preferences, ...patch } };
}

export function setScaffoldVisible(state: PersistedState, visible: boolean): PersistedState {
  return setPreferences(state, { scaffoldVisible: visible });
}

export function setClassChartVisible(state: PersistedState, visible: boolean): PersistedState {
  return setPreferences(state, { classChartVisible: visible });
}

/** Bumps today's answer count and extends/resets the day-streak. Called once per answer, after recording rule/sub-skill stats. */
export function bumpDailyAndStreak(state: PersistedState, now: number = Date.now()): PersistedState {
  const { daily, streak } = bumpDailyAndStreakPure(state.daily, state.streak, now);
  return { ...state, daily, streak };
}
