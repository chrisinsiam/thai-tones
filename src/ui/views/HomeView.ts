import { DAILY_GOAL } from '../../config.ts';
import { enumerateRulePaths, rulePathId } from '../../core/rulePaths.ts';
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

export function renderHome(container: HTMLElement): void {
  const state = loadState();
  const now = Date.now();
  const today = dateStrLocal(new Date(now));

  const streakDisplay = isStreakActive(state.streak, now) ? state.streak.current : 0;
  const dailyCount = state.daily.date === today ? state.daily.count : 0;
  const dotCount = Math.min(DAILY_GOAL, 12);

  const weakCount = weakRulePathIds(state).length;
  const hasWeakData = weakCount > 0;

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
      <div class="home-eyebrow">Study</div>
      <h1>Thai Tones</h1>
      <p class="home-tagline">Read tones like reflex, not rules.</p>

      <div class="card elev-sm streak-card">
        <div style="display:flex;align-items:center;gap:12px;">
          ${iconFlame(26)}
          <div>
            <div class="streak-count">${streakDisplay}</div>
            <div class="streak-goal-label">day streak</div>
          </div>
        </div>
        <div class="streak-goal">
          <div>${dailyCount} / ${DAILY_GOAL}</div>
          <div class="streak-goal-label">today's goal</div>
        </div>
      </div>

      <div class="goal-dots">
        ${Array.from({ length: dotCount }, (_, i) => `<div class="goal-dot${i < dailyCount ? ' filled' : ''}"></div>`).join('')}
      </div>

      <button type="button" class="card elev-sm home-nav-card primary" id="nav-combined">
        <div class="home-nav-card-header">
          <div class="card-kicker">Core loop</div>
          ${iconBolt()}
        </div>
        <div class="card-title">Combined drill</div>
        <p class="card-body">Full syllable → tone, the real skill. Start here.</p>
      </button>

      ${
        hasWeakData
          ? `
      <button type="button" class="card elev-sm home-nav-card" id="nav-weak" style="margin-bottom:22px;">
        <div class="home-nav-card-header">
          <div class="card-kicker">Adaptive</div>
          ${iconTarget()}
        </div>
        <div class="card-title">Weak spots</div>
        <p class="card-body">${weakCount} rule-path${weakCount === 1 ? '' : 's'} need work — drilled first.</p>
      </button>`
          : ''
      }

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

  container.querySelector<HTMLButtonElement>('#nav-combined')!.addEventListener('click', () => navigate('/drill/combined'));
  container.querySelector<HTMLButtonElement>('#nav-weak')?.addEventListener('click', () => navigate('/drill/weak'));
  container.querySelector<HTMLButtonElement>('#nav-stats')!.addEventListener('click', () => navigate('/stats'));
  SUB_SKILL_ITEMS.forEach((item, i) => {
    container.querySelector<HTMLButtonElement>(`#nav-piece-${i}`)!.addEventListener('click', () => navigate(item.route));
  });
}
