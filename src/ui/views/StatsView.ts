import { CONSONANTS } from '../../core/consonants.ts';
import { CLASS_LABELS, MARK_LABELS, SYLLABLE_LABELS } from '../../core/labels.ts';
import { enumerateRulePaths } from '../../core/rulePaths.ts';
import type { SyllableCategory, ToneMark } from '../../core/types.ts';
import { formatResponseTime, type RulePathStats } from '../../srs/stats.ts';
import { loadState, type PersistedState, type SubSkillCategory } from '../../srs/storage.ts';
import { iconArrowLeft } from '../icons.ts';
import { navigate } from '../router.ts';

// Shorter than the shared prose labels (core/labels.ts) - each row is a
// single line and needs to stay compact on a narrow screen.
const COMPACT_SYLLABLE_LABELS: Record<SyllableCategory, string> = {
  live: 'Live',
  dead_short: 'Dead, short',
  dead_long: 'Dead, long',
};
const COMPACT_MARK_LABELS: Record<ToneMark, string> = {
  none: 'no mark',
  mai_ek: 'mai ek',
  mai_tho: 'mai tho',
  mai_tri: 'mai tri',
  mai_chattawa: 'mai chattawa',
};

interface StatsRow {
  label: string;
  /** Rendered with lang="th" when the label is a bare Thai letter. */
  thai?: boolean;
  stats: RulePathStats | undefined;
}

function accuracyLabel(stats: RulePathStats | undefined): string {
  if (!stats || stats.attempts === 0) return '—';
  const accuracy = `${Math.round((stats.correct / stats.attempts) * 100)}%`;
  const time = formatResponseTime(stats.emaMs);
  return time ? `${accuracy} · ${time}` : accuracy;
}

function accentColor(stats: RulePathStats | undefined): string {
  const acc = stats && stats.attempts > 0 ? Math.round((stats.correct / stats.attempts) * 100) : null;
  return acc !== null && acc < 50 ? 'var(--color-error)' : 'var(--color-accent-700)';
}

function sortWeakestFirst(a: RulePathStats | undefined, b: RulePathStats | undefined): number {
  const aAttempts = a?.attempts ?? 0;
  const bAttempts = b?.attempts ?? 0;
  if (aAttempts === 0 && bAttempts === 0) return 0;
  if (aAttempts === 0) return 1;
  if (bAttempts === 0) return -1;
  return (a!.ema ?? 0) - (b!.ema ?? 0);
}

function rulePathRows(state: PersistedState): StatsRow[] {
  return enumerateRulePaths()
    .map((path) => ({
      label: `${CLASS_LABELS[path.class]} · ${COMPACT_SYLLABLE_LABELS[path.syllable]} · ${COMPACT_MARK_LABELS[path.mark]}`,
      stats: state.rulePathStats[`${path.class}|${path.syllable}|${path.mark}`],
    }))
    .sort((a, b) => sortWeakestFirst(a.stats, b.stats));
}

/** Sub-skill buckets are keyed by whatever the drill pooled over, so each needs its own label lookup. */
function subSkillRows(state: PersistedState, category: SubSkillCategory): StatsRow[] {
  const bucket = state.subSkillStats[category];
  const rows: StatsRow[] = Object.keys(bucket).map((key) => {
    if (category === 'classId') {
      const entry = CONSONANTS.find((c) => c.char === key);
      return { label: entry ? `${entry.char} — ${CLASS_LABELS[entry.class]}` : key, thai: true, stats: bucket[key] };
    }
    if (category === 'liveDeadId') {
      return { label: SYLLABLE_LABELS[key as SyllableCategory] ?? key, stats: bucket[key] };
    }
    const [cls, mark] = key.split('|');
    return {
      label: `${CLASS_LABELS[cls as keyof typeof CLASS_LABELS] ?? cls} · ${MARK_LABELS[mark as ToneMark] ?? mark}`,
      stats: bucket[key],
    };
  });
  return rows.sort((a, b) => sortWeakestFirst(a.stats, b.stats));
}

function renderRows(list: HTMLElement, rows: StatsRow[]): void {
  for (const { label, thai, stats } of rows) {
    const color = accentColor(stats);
    const barWidth = stats && stats.attempts > 0 ? Math.round((stats.correct / stats.attempts) * 100) : 0;

    const row = document.createElement('div');
    row.className = 'card stats-row';
    row.innerHTML = `
      <div class="stats-row-head">
        <div class="stats-row-label"${thai ? ' lang="th"' : ''}>${label}</div>
        <div class="stats-row-accuracy" style="color:${color};">${accuracyLabel(stats)}</div>
      </div>
      <div class="stats-row-bar"><div class="stats-row-bar-fill" style="width:${barWidth}%;background:${color};"></div></div>
    `;
    list.appendChild(row);
  }
}

const SUB_SKILL_SECTIONS: Array<{ category: SubSkillCategory; title: string }> = [
  { category: 'classId', title: 'Consonant class' },
  { category: 'liveDeadId', title: 'Live / dead syllable' },
  { category: 'markId', title: 'Tone mark lookup' },
];

export function renderStats(root: HTMLElement): void {
  const state = loadState();

  const totalAttempts = Object.values(state.rulePathStats).reduce((sum, s) => sum + s.attempts, 0);
  const totalCorrect = Object.values(state.rulePathStats).reduce((sum, s) => sum + s.correct, 0);
  const overallAccuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;

  const timed = Object.values(state.rulePathStats).filter((s) => s.emaMs > 0);
  const typicalMs = timed.length > 0 ? timed.reduce((sum, s) => sum + s.emaMs, 0) / timed.length : 0;
  const typical = formatResponseTime(typicalMs);

  const subSkillSections = SUB_SKILL_SECTIONS.map((section) => ({
    ...section,
    rows: subSkillRows(state, section.category),
  })).filter((section) => section.rows.length > 0);

  root.innerHTML = `
    <div class="drill-view">
      <div class="drill-topbar">
        <button type="button" class="btn btn-ghost" id="home-btn">${iconArrowLeft()}Home</button>
      </div>
      <div class="drill-body" style="padding-bottom:40px;">
        <h3>Stats</h3>
        <p class="drill-hint">
          ${
            totalAttempts > 0
              ? `${totalAttempts} combined-drill answers, ${overallAccuracy}% correct overall${
                  typical ? `, typically ${typical} per answer` : ''
                }. Weakest shown first.`
              : `No combined-drill answers yet — this fills in as you drill.`
          }
        </p>
        <div id="stats-rows"></div>
        ${subSkillSections
          .map(
            (section, i) => `
          <div class="hr" style="margin:22px 0 14px;"></div>
          <h6 class="home-section-label">${section.title}</h6>
          <div id="sub-skill-${i}"></div>`,
          )
          .join('')}
      </div>
    </div>
  `;

  root.querySelector<HTMLButtonElement>('#home-btn')!.addEventListener('click', () => navigate('/'));

  renderRows(root.querySelector<HTMLElement>('#stats-rows')!, rulePathRows(state));
  subSkillSections.forEach((section, i) => {
    renderRows(root.querySelector<HTMLElement>(`#sub-skill-${i}`)!, section.rows);
  });
}
