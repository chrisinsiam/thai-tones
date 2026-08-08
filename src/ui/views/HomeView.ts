import { enumerateRulePaths, rulePathId } from '../../core/rulePaths.ts';
import { activityPeak, recentActivity } from '../../srs/activity.ts';
import { loadState } from '../../srs/storage.ts';
import { dateStrLocal, isStreakActive } from '../../srs/streak.ts';
import { iconBarChart, iconBolt, iconFlame, iconTarget } from '../icons.ts';
import { weakRulePathIds } from '../modes.ts';
import { navigate } from '../router.ts';

interface SubSkillNavItem {
  route: string;
  kicker: string;
  label: string;
}

const SUB_SKILL_ITEMS: SubSkillNavItem[] = [
  { route: '/drill/class', kicker: 'Sub-skill 1', label: 'Consonant class' },
  { route: '/drill/livedead', kicker: 'Sub-skill 2', label: 'Live / dead syllable' },
  { route: '/drill/mark', kicker: 'Sub-skill 3', label: 'Tone mark lookup' },
];

/** Above this, a dot per answer stops reading as progress and becomes confetti. */
const MAX_GOAL_DOTS = 12;

const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function renderGoalProgress(dailyCount: number, dailyGoal: number): string {
  if (dailyGoal <= MAX_GOAL_DOTS) {
    return `
      <div class="goal-dots">
        ${Array.from(
          { length: dailyGoal },
          (_, i) => `<div class="goal-dot${i < dailyCount ? ' filled' : ''}"></div>`,
        ).join('')}
      </div>`;
  }
  const pct = Math.min(100, Math.round((dailyCount / dailyGoal) * 100));
  return `
    <div class="goal-bar">
      <div class="goal-bar-fill" style="width:${pct}%;"></div>
    </div>`;
}

function renderActivityStrip(log: ReturnType<typeof loadState>['sessionLog'], now: number): string {
  const activity = recentActivity(log, now);
  const peak = activityPeak(activity);
  if (peak === 0) return '';

  return `
    <div class="activity-strip" aria-label="Answers over the last 7 days">
      ${activity
        .map((day) => {
          // Scale against the busiest day so the shape of the week reads at a
          // glance regardless of whether that's 12 answers or 200.
          const height = day.count === 0 ? 3 : Math.max(6, Math.round((day.count / peak) * 34));
          const initial = DAY_INITIALS[new Date(`${day.date}T00:00:00`).getDay()];
          return `
            <div class="activity-day" title="${day.date}: ${day.count}">
              <div class="activity-bar${day.count > 0 ? ' filled' : ''}" style="height:${height}px;"></div>
              <div class="activity-label">${initial}</div>
            </div>`;
        })
        .join('')}
    </div>`;
}

export function renderHome(container: HTMLElement): void {
  const state = loadState();
  const now = Date.now();
  const today = dateStrLocal(new Date(now));
  const { dailyGoal } = state.preferences;

  const streakActive = isStreakActive(state.streak, now);
  const streakDisplay = streakActive ? state.streak.current : 0;
  const dailyCount = state.daily.date === today ? state.daily.count : 0;

  const weakCount = weakRulePathIds(state).length;

  const allPathIds = enumerateRulePaths().map(rulePathId);
  let totalAttempts = 0;
  let totalCorrect = 0;
  for (const id of allPathIds) {
    const s = state.rulePathStats[id];
    totalAttempts += s.attempts;
    totalCorrect += s.correct;
  }
  const statsSummaryShort =
    totalAttempts > 0 ? `${Math.round((totalCorrect / totalAttempts) * 100)}% overall accuracy` : 'No data yet';

  container.innerHTML = `
    <div class="home-view">
      <div class="home-topline">
        <div>
          <div class="home-eyebrow">Study</div>
          <h1>Thai Tones</h1>
        </div>
        <button type="button" class="btn btn-ghost home-settings-btn" id="nav-settings" aria-label="Settings">⚙</button>
      </div>
      <p class="home-tagline">Read tones like reflex, not rules.</p>

      <div class="card elev-sm streak-card">
        <div style="display:flex;align-items:center;gap:12px;">
          ${iconFlame(26)}
          <div>
            <div class="streak-count">${streakDisplay}</div>
            <div class="streak-goal-label">day streak${
              state.streak.longest > streakDisplay ? ` · best ${state.streak.longest}` : ''
            }</div>
          </div>
        </div>
        <div class="streak-goal">
          <div>${dailyCount} / ${dailyGoal}</div>
          <div class="streak-goal-label">today's goal</div>
        </div>
      </div>

      ${renderGoalProgress(dailyCount, dailyGoal)}
      ${renderActivityStrip(state.sessionLog, now)}

      <button type="button" class="card elev-sm home-nav-card primary" id="nav-round">
        <div class="home-nav-card-header">
          <div class="card-kicker">Core loop</div>
          ${iconBolt()}
        </div>
        <div class="card-title">Speed round</div>
        <p class="card-body">${state.preferences.roundLength} syllables against the clock, then your time. Start here.</p>
      </button>

      <button type="button" class="card elev-sm home-nav-card" id="nav-combined">
        <div class="home-nav-card-header">
          <div class="card-kicker">Untimed</div>
        </div>
        <div class="card-title">Combined drill</div>
        <p class="card-body">Endless syllable → tone, no clock. Good for warming up.</p>
      </button>

      <button type="button" class="card elev-sm home-nav-card${weakCount === 0 ? ' is-empty' : ''}"
              id="nav-weak" style="margin-bottom:22px;"${weakCount === 0 ? ' disabled' : ''}>
        <div class="home-nav-card-header">
          <div class="card-kicker">Adaptive</div>
          ${iconTarget()}
        </div>
        <div class="card-title">Weak spots</div>
        <p class="card-body">${
          weakCount > 0
            ? `${weakCount} rule-path${weakCount === 1 ? '' : 's'} need work — drilled first.`
            : 'Unlocks once a few rule-paths need work.'
        }</p>
      </button>

      <div class="hr" style="margin:0 0 14px;"></div>
      <h6 class="home-section-label">Practice a piece</h6>

      <div class="home-pieces">
        ${SUB_SKILL_ITEMS.map(
          (item, i) => `
          <button type="button" class="card home-piece-row" id="nav-piece-${i}">
            <div>
              <div class="card-kicker">${item.kicker}</div>
              <div class="card-title" style="font-size:16px;">${item.label}</div>
            </div>
            <span style="opacity:0.5;">→</span>
          </button>`,
        ).join('')}
      </div>

      <button type="button" class="card home-piece-row" id="nav-stats">
        <div style="display:flex;align-items:center;gap:10px;">
          ${iconBarChart()}
          <div>
            <div class="card-title" style="font-size:16px;">Stats</div>
            <div class="card-body" style="margin-top:2px;">${statsSummaryShort}</div>
          </div>
        </div>
        <span style="opacity:0.5;">→</span>
      </button>
    </div>
  `;

  container.querySelector<HTMLButtonElement>('#nav-round')!.addEventListener('click', () => navigate('/round/combined'));
  container.querySelector<HTMLButtonElement>('#nav-combined')!.addEventListener('click', () => navigate('/drill/combined'));
  container.querySelector<HTMLButtonElement>('#nav-weak')!.addEventListener('click', () => navigate('/drill/weak'));
  container.querySelector<HTMLButtonElement>('#nav-stats')!.addEventListener('click', () => navigate('/stats'));
  container.querySelector<HTMLButtonElement>('#nav-settings')!.addEventListener('click', () => navigate('/settings'));
  SUB_SKILL_ITEMS.forEach((item, i) => {
    container.querySelector<HTMLButtonElement>(`#nav-piece-${i}`)!.addEventListener('click', () => navigate(item.route));
  });
}
