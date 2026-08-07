import { enumerateRulePaths } from '../../core/rulePaths.ts';
import { CLASS_LABELS } from '../../core/labels.ts';
import type { SyllableCategory, ToneMark } from '../../core/types.ts';
import { loadState } from '../../srs/storage.ts';
import type { RulePathStats } from '../../srs/stats.ts';
import { navigate } from '../router.ts';

// Shorter than the shared prose labels (core/labels.ts) - this table has 5
// columns and needs to stay scannable on a narrow screen.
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
      <button type="button" class="back-link">← Home</button>
      <h1>Stats</h1>
      <p class="drill-hint">
        ${
          totalAttempts > 0
            ? `${totalAttempts} combined-drill answers so far, ${overallAccuracy}% correct overall. Weakest rule-paths shown first.`
            : `No combined-drill answers recorded yet — this fills in as you drill.`
        }
      </p>
      <p class="scroll-hint">Scroll sideways to see all columns →</p>
      <div class="table-scroll">
        <table class="stats-table">
          <thead>
            <tr><th>Class</th><th>Syllable</th><th>Mark</th><th>Attempts</th><th>Accuracy</th></tr>
          </thead>
          <tbody id="stats-rows"></tbody>
        </table>
      </div>
    </div>
  `;

  root.querySelector<HTMLButtonElement>('.back-link')!.addEventListener('click', () => navigate('/'));

  const tbody = root.querySelector<HTMLElement>('#stats-rows')!;
  for (const { path, stats } of rows) {
    const tr = document.createElement('tr');
    if (stats && stats.attempts > 0 && stats.ema < 0.5) tr.classList.add('stats-row-weak');
    tr.innerHTML = `
      <td>${CLASS_LABELS[path.class]}</td>
      <td>${COMPACT_SYLLABLE_LABELS[path.syllable]}</td>
      <td>${COMPACT_MARK_LABELS[path.mark]}</td>
      <td>${stats?.attempts ?? 0}</td>
      <td>${accuracyLabel(stats)}</td>
    `;
    tbody.appendChild(tr);
  }
}
