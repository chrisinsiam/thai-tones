import { DAILY_GOAL_MAX, DAILY_GOAL_MIN, ROUND_LENGTH_OPTIONS } from '../../config.ts';
import {
  clearState,
  hydrate,
  loadState,
  saveState,
  setPreferences,
  type PersistedState,
  type Preferences,
} from '../../srs/storage.ts';
import { dateStrLocal } from '../../srs/streak.ts';
import { iconArrowLeft } from '../icons.ts';
import { navigate } from '../router.ts';

interface ToggleRow {
  key: 'celebrations' | 'autoAdvance' | 'speedPressure';
  label: string;
  hint: string;
}

const TOGGLES: ToggleRow[] = [
  { key: 'autoAdvance', label: 'Auto-advance', hint: 'Move on automatically after a correct answer.' },
  { key: 'speedPressure', label: 'Speed pressure', hint: 'Give each round question a countdown.' },
  { key: 'celebrations', label: 'Celebrations', hint: 'Toast when you hit a goal or a streak milestone.' },
];

export function renderSettings(root: HTMLElement): void {
  let state = loadState();

  function update(patch: Partial<Preferences>): void {
    state = setPreferences(state, patch);
    saveState(state);
  }

  root.innerHTML = `
    <div class="drill-view">
      <div class="drill-topbar">
        <button type="button" class="btn btn-ghost" id="home-btn">${iconArrowLeft()}Home</button>
      </div>
      <div class="drill-body" style="padding-bottom:60px;">
        <h3>Settings</h3>

        <div class="card setting-row">
          <div>
            <div class="card-title" style="font-size:16px;">Daily goal</div>
            <p class="card-body" style="margin-top:2px;">Answers per day to keep the streak alive.</p>
          </div>
          <input type="number" id="daily-goal" class="setting-number"
                 min="${DAILY_GOAL_MIN}" max="${DAILY_GOAL_MAX}" value="${state.preferences.dailyGoal}" />
        </div>

        <div class="card setting-row">
          <div>
            <div class="card-title" style="font-size:16px;">Round length</div>
            <p class="card-body" style="margin-top:2px;">Questions in a speed round.</p>
          </div>
          <select id="round-length" class="setting-number">
            ${ROUND_LENGTH_OPTIONS.map(
              (n) => `<option value="${n}"${n === state.preferences.roundLength ? ' selected' : ''}>${n}</option>`,
            ).join('')}
          </select>
        </div>

        ${TOGGLES.map(
          (t) => `
        <label class="card setting-row" for="toggle-${t.key}">
          <div>
            <div class="card-title" style="font-size:16px;">${t.label}</div>
            <p class="card-body" style="margin-top:2px;">${t.hint}</p>
          </div>
          <input type="checkbox" id="toggle-${t.key}" class="setting-check"${state.preferences[t.key] ? ' checked' : ''} />
        </label>`,
        ).join('')}

        <div class="hr" style="margin:22px 0 14px;"></div>
        <h6 class="home-section-label">Your data</h6>
        <p class="drill-hint">
          Everything lives in this browser only. Clearing site data wipes your history —
          export a copy if you'd rather not lose it.
        </p>

        <div class="summary-actions" style="margin-top:14px;">
          <button type="button" class="btn btn-secondary btn-block" id="export-btn">Export backup</button>
          <button type="button" class="btn btn-secondary btn-block" id="import-btn">Import backup</button>
          <input type="file" id="import-input" accept="application/json,.json" hidden />
          <button type="button" class="btn btn-ghost btn-block" id="reset-btn">Reset all stats</button>
        </div>
        <p class="drill-hint" id="data-status" role="status" aria-live="polite" style="margin-top:10px;"></p>
      </div>
    </div>
  `;

  const status = root.querySelector<HTMLElement>('#data-status')!;
  function say(message: string): void {
    status.textContent = message;
  }

  root.querySelector<HTMLButtonElement>('#home-btn')!.addEventListener('click', () => navigate('/'));

  const goalInput = root.querySelector<HTMLInputElement>('#daily-goal')!;
  goalInput.addEventListener('change', () => {
    // Clamp rather than reject: a typed 99 becomes 30 instead of silently
    // persisting a goal the progress display can't represent.
    const clamped = Math.min(DAILY_GOAL_MAX, Math.max(DAILY_GOAL_MIN, Math.round(Number(goalInput.value) || DAILY_GOAL_MIN)));
    goalInput.value = String(clamped);
    update({ dailyGoal: clamped });
  });

  const lengthSelect = root.querySelector<HTMLSelectElement>('#round-length')!;
  lengthSelect.addEventListener('change', () => update({ roundLength: Number(lengthSelect.value) }));

  for (const t of TOGGLES) {
    const box = root.querySelector<HTMLInputElement>(`#toggle-${t.key}`)!;
    box.addEventListener('change', () => update({ [t.key]: box.checked } as Partial<Preferences>));
  }

  root.querySelector<HTMLButtonElement>('#export-btn')!.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thai-tones-backup-${dateStrLocal(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    say('Backup downloaded.');
  });

  const importInput = root.querySelector<HTMLInputElement>('#import-input')!;
  root.querySelector<HTMLButtonElement>('#import-btn')!.addEventListener('click', () => importInput.click());

  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<PersistedState>;
      // Same path as loadState, so a backup written by an older schema still
      // opens instead of being rejected.
      const next = hydrate(parsed);
      saveState(next);
      state = next;
      // Re-render first: it replaces the DOM, so a status set before this
      // would be thrown away with the old nodes.
      renderSettings(root);
      root.querySelector<HTMLElement>('#data-status')!.textContent = 'Backup imported.';
    } catch {
      say("That file couldn't be read as a Thai Tones backup.");
    } finally {
      importInput.value = '';
    }
  });

  root.querySelector<HTMLButtonElement>('#reset-btn')!.addEventListener('click', () => {
    if (!confirm('Reset all drill history, streak and preferences? This cannot be undone.')) return;
    clearState();
    state = loadState();
    renderSettings(root);
    root.querySelector<HTMLElement>('#data-status')!.textContent = 'Everything reset.';
  });
}
