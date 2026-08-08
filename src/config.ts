/**
 * Default tuning values. These seed `defaultState().preferences` on a fresh
 * install; after that the live values live in persisted state and are editable
 * from the Settings screen, so read `state.preferences` rather than importing
 * these constants into a view.
 */
export const DAILY_GOAL = 10;
export const CELEBRATIONS_ENABLED = true;

/** Advance automatically after a correct answer instead of waiting for a tap. */
export const AUTO_ADVANCE = true;
export const AUTO_ADVANCE_DELAY_MS = 600;

/** Questions per speed round, and the per-question countdown when speed pressure is on. */
export const ROUND_LENGTH = 10;
export const TIME_LIMIT_MS = 8000;
export const SPEED_PRESSURE = true;

/** Bounds enforced by the Settings screen. */
export const DAILY_GOAL_MIN = 3;
export const DAILY_GOAL_MAX = 30;
export const ROUND_LENGTH_OPTIONS = [5, 10, 20] as const;
