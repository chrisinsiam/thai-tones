import { enumerateRulePaths } from '../../core/rulePaths.ts';
import { CLASS_LABELS } from '../../core/labels.ts';
import type { SyllableCategory, ToneMark } from '../../core/types.ts';
import { loadState } from '../../srs/storage.ts';
import type { RulePathStats } from '../../srs/stats.ts';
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

function accuracyLabel(stats: RulePathStats | undefined): string {
  if (!stats || stats.attempts === 0) return '—';
  return `${Math.round((stats.correct / stats.attempts) * 100)}%`;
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

export function renderStats(root: HTMLElement): void {
  const state = loadState();

  const rows = enumerateRulePaths()
    .map((path) => {
      const id = `${path.class}|${path.syllable}|${path.mark}`;
      return { path, stats: state.rulePathStats[id] };
    })
    .sort((a, b) => sortWeakestFirst(a.stats, b.stats));

  const totalAttempts = Object.values(state.rulePathStats).reduce((sum, s) => sum + s.attempts, 0);
  const totalCorrect = Object.values(state.rulePathStats).reduce((sum, s) => sum + s.correct, 0);
  const overallAccuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;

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
              ? `${totalAttempts} combined-drill answers, ${overallAccuracy}% correct overall. Weakest shown first.`
              : `No combined-drill answers yet — this fills in as you drill.`
          }
        </p>
        <div id="stats-rows"></div>
      </div>
    </div>
  `;

  root.querySelector<HTMLButtonElement>('#home-btn')!.addEventListener('click', () => navigate('/'));

  const list = root.querySelector<HTMLElement>('#stats-rows')!;
  for (const { path, stats } of rows) {
    const color = accentColor(stats);
    const barWidth = stats && stats.attempts > 0 ? Math.round((stats.correct / stats.attempts) * 100) : 0;

    const row = document.createElement('div');
    row.className = 'card stats-row';
    row.innerHTML = `
      <div class="stats-row-head">
        <div class="stats-row-label">${CLASS_LABELS[path.class]} · ${COMPACT_SYLLABLE_LABELS[path.syllable]} · ${COMPACT_MARK_LABELS[path.mark]}</div>
        <div class="stats-row-accuracy" style="color:${color};">${accuracyLabel(stats)}</div>
      </div>
      <div class="stats-row-bar"><div class="stats-row-bar-fill" style="width:${barWidth}%;background:${color};"></div></div>
    `;
    list.appendChild(row);
  }
}
