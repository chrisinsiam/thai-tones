import { speedTrend, type SpeedTrend } from '../../round.ts';
import { iconArrowLeft, iconBolt, iconTarget } from '../icons.ts';
import { describeRulePath } from '../modes.ts';
import { navigate } from '../router.ts';
import { getFinishedRound, setPendingPool } from '../roundSession.ts';

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * The line that justifies the whole feature - it's the only place the app ever
 * tells the user they're getting faster, which is the skill it exists to build.
 */
function trendLine(trend: SpeedTrend): { text: string; tone: 'good' | 'neutral' } {
  switch (trend.kind) {
    case 'personal-best':
      return { text: `Personal best — ${seconds(trend.deltaMs)} under your previous fastest.`, tone: 'good' };
    case 'faster':
      return { text: `${seconds(trend.deltaMs)} faster than your recent average.`, tone: 'good' };
    case 'slower':
      return { text: `${seconds(trend.deltaMs)} slower than your recent average.`, tone: 'neutral' };
    case 'even':
      return { text: 'Right on your recent average.', tone: 'neutral' };
    case 'first':
      return { text: 'First timed round — this becomes your baseline.', tone: 'neutral' };
    default:
      return { text: 'No timing this round.', tone: 'neutral' };
  }
}

export function renderRoundSummary(root: HTMLElement): void {
  const finished = getFinishedRound();

  // Landing here cold (a reload, or a stray link) has no round to report on.
  if (!finished) {
    root.innerHTML = `
      <div class="drill-view">
        <div class="drill-topbar">
          <button type="button" class="btn btn-ghost" id="home-btn">${iconArrowLeft()}Home</button>
        </div>
        <div class="drill-body">
          <h3>No round to show</h3>
          <p class="drill-hint">Finish a speed round and its results will appear here.</p>
        </div>
      </div>
    `;
    root.querySelector<HTMLButtonElement>('#home-btn')!.addEventListener('click', () => navigate('/'));
    return;
  }

  const { modeKey, summary, priorHistory } = finished;
  const trend = trendLine(speedTrend(summary.medianMs, priorHistory));
  const roundRoute = modeKey === 'weakspots' ? '/round/weak' : '/round/combined';
  const scoreLabel = `${summary.correct} / ${summary.length}`;

  root.innerHTML = `
    <div class="drill-view">
      <div class="drill-topbar">
        <button type="button" class="btn btn-ghost" id="home-btn">${iconArrowLeft()}Home</button>
      </div>
      <div class="drill-body" style="padding-bottom:120px;">
        <div class="home-eyebrow">Round complete</div>
        <h3 style="margin-bottom:14px;">Results</h3>

        <div class="card elev-sm summary-scoreboard">
          <div class="summary-metric">
            <div class="summary-metric-value">${scoreLabel}</div>
            <div class="summary-metric-label">correct</div>
          </div>
          <div class="summary-metric">
            <div class="summary-metric-value">${summary.medianMs > 0 ? seconds(summary.medianMs) : '—'}</div>
            <div class="summary-metric-label">median time</div>
          </div>
        </div>

        <p class="summary-trend ${trend.tone === 'good' ? 'is-good' : ''}">${trend.text}</p>

        ${
          summary.timedOut > 0
            ? `<p class="drill-hint">${summary.timedOut} ran out of time.</p>`
            : ''
        }

        ${
          summary.missedIds.length > 0
            ? `
        <div class="hr" style="margin:18px 0 14px;"></div>
        <h6 class="home-section-label">What tripped you up</h6>
        <div id="missed-list"></div>`
            : `
        <div class="hr" style="margin:18px 0 14px;"></div>
        <p class="drill-hint">Clean round — nothing missed.</p>`
        }

        <div class="summary-actions">
          <button type="button" class="btn btn-primary btn-block" id="again-btn">${iconBolt()}Go again</button>
          ${
            summary.missedIds.length > 0
              ? `<button type="button" class="btn btn-secondary btn-block" id="misses-btn">${iconTarget()}Drill my misses</button>`
              : ''
          }
        </div>
      </div>
    </div>
  `;

  const missedList = root.querySelector<HTMLElement>('#missed-list');
  if (missedList) {
    for (const id of summary.missedIds) {
      const row = document.createElement('div');
      row.className = 'card stats-row';
      // Only rule-path modes produce structured ids; anything else prints raw.
      row.innerHTML = `<div class="stats-row-label">${modeKey === 'combined' || modeKey === 'weakspots' ? describeRulePath(id) : id}</div>`;
      missedList.appendChild(row);
    }
  }

  root.querySelector<HTMLButtonElement>('#home-btn')!.addEventListener('click', () => navigate('/'));
  root.querySelector<HTMLButtonElement>('#again-btn')!.addEventListener('click', () => navigate(roundRoute));
  root.querySelector<HTMLButtonElement>('#misses-btn')?.addEventListener('click', () => {
    setPendingPool(summary.missedIds);
    navigate(roundRoute);
  });
}
