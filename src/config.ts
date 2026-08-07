/**
 * App-level tuning constants. In the source Claude Design project these were
 * editable props (dailyGoal: int 3-30 default 10; celebrations: boolean
 * default true) exposed via the design tool's props panel. This app has no
 * in-app settings UI, so they're plain constants here - change them directly
 * if you want a different daily goal or want to turn off celebration toasts.
 */
export const DAILY_GOAL = 10;
export const CELEBRATIONS_ENABLED = true;
