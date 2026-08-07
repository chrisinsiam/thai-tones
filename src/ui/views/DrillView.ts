import { CELEBRATIONS_ENABLED, DAILY_GOAL } from '../../config.ts';
import { pickNextRulePath } from '../../srs/scheduler.ts';
import {
  bumpDailyAndStreak,
  loadState,
  saveState,
  setClassChartVisible,
  setScaffoldVisible,
  type PersistedState,
} from '../../srs/storage.ts';
import { dateStrLocal, isStreakActive } from '../../srs/streak.ts';
import { renderAnswerChoices } from '../components/AnswerChoices.ts';
import { renderConsonantClassChart } from '../components/ConsonantClassChart.ts';
import { renderScaffoldChart, type ScaffoldChartHandle } from '../components/ScaffoldChart.ts';
import { renderToast } from '../components/Toast.ts';
import { iconArrowLeft, iconCheck, iconFlame, iconX } from '../icons.ts';
import { MODE_CONFIG, type DrillQuestion } from '../modes.ts';
import { navigate } from '../router.ts';

const AUTO_HIDE_STREAK = 5;

function scaffoldPrefKey(kind: 'rule' | 'class'): 'scaffoldVisible' | 'classChartVisible' {
  return kind === 'rule' ? 'scaffoldVisible' : 'classChartVisible';
}

function getScaffoldVisible(state: PersistedState, kind: 'rule' | 'class'): boolean {
  return state.preferences[scaffoldPrefKey(kind)];
}

function setScaffoldVisibleForKind(state: PersistedState, kind: 'rule' | 'class', visible: boolean): PersistedState {
  return kind === 'rule' ? setScaffoldVisible(state, visible) : setClassChartVisible(state, visible);
}

/** Streak-chip text shown in the drill topbar, matching the home view's "active or reset to 0" display rule. */
function streakDisplay(state: PersistedState, now: number): number {
  return isStreakActive(state.streak, now) ? state.streak.current : 0;
}

export function createDrillView(modeKey: string) {
  const cfg = MODE_CONFIG[modeKey];

  return function renderDrillView(root: HTMLElement): () => void {
    let state = loadState();
    let previousId: string | null = null;
    let currentId = '';
    let currentQuestion: DrillQuestion | null = null;
    let answered = false;
    let correctStreakLocal = 0;
    let toastMessage: string | null = null;

    root.innerHTML = `
      <div class="drill-view">
        <div id="toast-slot"></div>
        <div class="drill-topbar">
          <button type="button" class="btn btn-ghost" id="home-btn">${iconArrowLeft()}Home</button>
          <div class="drill-streak-chip" id="streak-chip"></div>
        </div>
        <div class="drill-body">
          <h3>${cfg.title}</h3>
          ${cfg.hint ? `<p class="drill-hint">${cfg.hint}</p>` : ''}
          <p class="drill-hint" id="fallback-notice" style="font-style:italic;display:none;"></p>
          <div id="scaffold-slot"></div>
          <div class="card elev-sm syllable-card" id="question-card"></div>
          <div id="choices-slot"></div>
          <div id="feedback-slot"></div>
        </div>
        <div id="next-slot"></div>
      </div>
    `;

    root.querySelector<HTMLButtonElement>('#home-btn')!.addEventListener('click', () => navigate('/'));

    const toastSlot = root.querySelector<HTMLElement>('#toast-slot')!;
    const streakChip = root.querySelector<HTMLElement>('#streak-chip')!;
    const fallbackNoticeEl = root.querySelector<HTMLElement>('#fallback-notice')!;
    const questionCard = root.querySelector<HTMLElement>('#question-card')!;
    const choicesSlot = root.querySelector<HTMLElement>('#choices-slot')!;
    const feedbackSlot = root.querySelector<HTMLElement>('#feedback-slot')!;
    const nextSlot = root.querySelector<HTMLElement>('#next-slot')!;

    let scaffold: ScaffoldChartHandle | null = null;
    if (cfg.scaffold === 'rule') {
      scaffold = renderScaffoldChart(root.querySelector('#scaffold-slot')!, getScaffoldVisible(state, 'rule'), (visible) => {
        state = setScaffoldVisibleForKind(state, 'rule', visible);
        saveState(state);
      });
    } else if (cfg.scaffold === 'class') {
      scaffold = renderConsonantClassChart(root.querySelector('#scaffold-slot')!, getScaffoldVisible(state, 'class'), (visible) => {
        state = setScaffoldVisibleForKind(state, 'class', visible);
        saveState(state);
      });
    }

    const choices = renderAnswerChoices(choicesSlot, cfg.choiceSet, handleAnswer);

    function renderToastIfAny(): void {
      toastSlot.innerHTML = '';
      if (toastMessage) {
        renderToast(toastSlot, toastMessage, () => {
          toastMessage = null;
          renderToastIfAny();
        });
      }
    }

    function renderStreakChip(): void {
      streakChip.innerHTML = `${iconFlame(14)}${streakDisplay(state, Date.now())}`;
    }

    function renderQuestionCard(q: DrillQuestion): void {
      if (q.displayMode === 'syllable') {
        questionCard.innerHTML = `<div class="syllable-display">${q.syllableText}</div>`;
      } else {
        questionCard.innerHTML = `<div class="prompt-display">${q.promptClassText}<span class="prompt-plus">+</span>${q.promptMarkText}</div>`;
      }
    }

    function nextQuestion(): void {
      answered = false;
      feedbackSlot.innerHTML = '';
      nextSlot.innerHTML = '';

      const pool = cfg.poolIds(state);
      const statsById = cfg.statsBucket(state);
      const id = pickNextRulePath(pool, statsById, { previousId });
      previousId = id;
      currentId = id;
      currentQuestion = cfg.generate(id);

      if (cfg.fallbackNotice) {
        const notice = cfg.fallbackNotice(state);
        fallbackNoticeEl.style.display = notice ? 'block' : 'none';
        fallbackNoticeEl.textContent = notice ?? '';
      }

      renderQuestionCard(currentQuestion);
      choices.reset();
    }

    function handleAnswer(value: string): void {
      if (answered || !currentQuestion) return;
      answered = true;

      const correct = value === currentQuestion.correctValue;
      const now = Date.now();
      const before = state;

      let next = cfg.record(before, currentId, correct, now);
      next = bumpDailyAndStreak(next, now);

      const today = dateStrLocal(new Date(now));
      const todayBefore = before.daily.date === today ? before.daily.count : 0;
      const todayAfter = next.daily.date === today ? next.daily.count : 0;

      toastMessage = null;
      if (CELEBRATIONS_ENABLED) {
        if (todayBefore < DAILY_GOAL && todayAfter >= DAILY_GOAL) {
          toastMessage = 'Daily goal reached — nicely done.';
        } else if (
          next.streak.current > before.streak.current &&
          next.streak.current > 1 &&
          next.streak.current % 7 === 0
        ) {
          toastMessage = `${next.streak.current}-day streak.`;
        }
      }

      correctStreakLocal = correct ? correctStreakLocal + 1 : 0;
      if (cfg.scaffold && correctStreakLocal >= AUTO_HIDE_STREAK && getScaffoldVisible(next, cfg.scaffold)) {
        next = setScaffoldVisibleForKind(next, cfg.scaffold, false);
        scaffold?.setVisible(false);
      }

      state = next;
      saveState(state);

      choices.setDisabled(true);
      choices.showResult(currentQuestion.correctValue, value);
      renderStreakChip();
      renderToastIfAny();

      const feedbackEl = document.createElement('div');
      feedbackEl.className = `feedback ${correct ? 'is-correct' : 'is-incorrect'}`;
      const headline = correct ? 'Correct' : `Not quite — this is ${currentQuestion.correctLabel}`;
      feedbackEl.innerHTML = `
        <div class="feedback-headline">${correct ? iconCheck() : iconX()}${headline}</div>
        ${currentQuestion.breakdown ? `<p class="feedback-breakdown">${currentQuestion.breakdown}</p>` : ''}
      `;
      feedbackSlot.appendChild(feedbackEl);

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'btn btn-primary btn-block';
      nextBtn.style.margin = '0';
      nextBtn.style.padding = '15px';
      nextBtn.style.fontSize = '16px';
      nextBtn.textContent = 'Next →';
      nextBtn.addEventListener('click', nextQuestion);

      const nextWrap = document.createElement('div');
      nextWrap.className = 'next-button-wrap';
      nextWrap.appendChild(nextBtn);
      nextSlot.appendChild(nextWrap);
      nextBtn.focus();
    }

    function advanceKeyHandler(e: KeyboardEvent): void {
      if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        nextQuestion();
      }
    }
    window.addEventListener('keydown', advanceKeyHandler);

    renderStreakChip();
    nextQuestion();

    return () => {
      choices.destroy();
      window.removeEventListener('keydown', advanceKeyHandler);
    };
  };
}
