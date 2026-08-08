import { AUTO_ADVANCE_DELAY_MS, TIME_LIMIT_MS } from '../../config.ts';
import {
  createRound,
  isComplete,
  recordResult,
  summarize,
  toRecord,
  type RoundState,
} from '../../round.ts';
import { pickNextRulePath } from '../../srs/scheduler.ts';
import {
  bumpDailyAndStreak,
  loadState,
  recordRound,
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
import { setFinishedRound, takePendingPool } from '../roundSession.ts';

const AUTO_HIDE_STREAK = 5;

export interface DrillViewOptions {
  /** Run as a finite scored round rather than an endless drill. */
  round?: boolean;
}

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

export function createDrillView(modeKey: string, options: DrillViewOptions = {}) {
  const cfg = MODE_CONFIG[modeKey];

  return function renderDrillView(root: HTMLElement): () => void {
    let state = loadState();
    let previousId: string | null = null;
    let currentId = '';
    let currentQuestion: DrillQuestion | null = null;
    let answered = false;
    let correctStreakLocal = 0;
    let toastMessage: string | null = null;
    let questionShownAt = 0;
    let autoAdvanceTimer: ReturnType<typeof setTimeout> | null = null;
    let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

    // A round scoped to specific rule-paths ("drill my misses") overrides the
    // mode's usual pool for this one run only.
    const poolOverride = options.round ? takePendingPool() : null;
    let round: RoundState | null = options.round
      ? createRound(poolOverride ? Math.min(state.preferences.roundLength, poolOverride.length * 2) : state.preferences.roundLength)
      : null;
    const timed = round !== null && state.preferences.speedPressure;

    function clearTimers(): void {
      if (autoAdvanceTimer !== null) {
        clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = null;
      }
      if (timeoutTimer !== null) {
        clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
    }

    root.innerHTML = `
      <div class="drill-view">
        <div id="toast-slot"></div>
        <div class="drill-topbar">
          <button type="button" class="btn btn-ghost" id="home-btn">${iconArrowLeft()}Home</button>
          <div class="drill-topbar-right">
            ${round ? '<div class="round-progress" id="round-progress"></div>' : ''}
            <div class="drill-streak-chip" id="streak-chip"></div>
          </div>
        </div>
        <div class="drill-body">
          <h3>${round ? 'Speed round' : cfg.title}</h3>
          ${cfg.hint && !round ? `<p class="drill-hint">${cfg.hint}</p>` : ''}
          <p class="drill-hint" id="fallback-notice" style="font-style:italic;display:none;"></p>
          <div id="scaffold-slot"></div>
          ${timed ? '<div class="round-timer"><div class="round-timer-fill" id="round-timer-fill"></div></div>' : ''}
          <div class="card elev-sm syllable-card" id="question-card"></div>
          <div id="choices-slot"></div>
          <div id="feedback-slot" role="status" aria-live="polite"></div>
        </div>
        <div id="next-slot"></div>
      </div>
    `;

    root.querySelector<HTMLButtonElement>('#home-btn')!.addEventListener('click', () => navigate('/'));

    const toastSlot = root.querySelector<HTMLElement>('#toast-slot')!;
    const streakChip = root.querySelector<HTMLElement>('#streak-chip')!;
    const progressEl = root.querySelector<HTMLElement>('#round-progress');
    const timerFill = root.querySelector<HTMLElement>('#round-timer-fill');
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

    const choices = renderAnswerChoices(choicesSlot, cfg.choiceSet, (value) => resolveQuestion(value));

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

    function renderProgress(): void {
      if (!progressEl || !round) return;
      progressEl.textContent = `${Math.min(round.results.length + 1, round.length)} / ${round.length}`;
    }

    function renderQuestionCard(q: DrillQuestion): void {
      if (q.displayMode === 'syllable') {
        // lang="th" matters here beyond screen readers: it steers font and
        // combining-mark selection, and a tone mark sitting over a consonant is
        // the entire subject of this app.
        questionCard.innerHTML = `<div class="syllable-display" lang="th">${q.syllableText}</div>`;
      } else {
        questionCard.innerHTML = `<div class="prompt-display">${q.promptClassText}<span class="prompt-plus">+</span>${q.promptMarkText}</div>`;
      }
    }

    /**
     * Restarts the countdown bar. The width is driven by a CSS transition rather
     * than an animation frame loop: one style write per question instead of
     * sixty a second, and `prefers-reduced-motion` can restyle it in CSS alone.
     */
    function startTimerBar(): void {
      if (!timerFill) return;
      timerFill.style.transition = 'none';
      timerFill.style.transform = 'scaleX(1)';
      void timerFill.offsetWidth; // force the reset to land before the drain starts
      timerFill.style.transition = `transform ${TIME_LIMIT_MS}ms linear`;
      timerFill.style.transform = 'scaleX(0)';
    }

    function stopTimerBar(): void {
      if (!timerFill) return;
      const computed = getComputedStyle(timerFill).transform;
      timerFill.style.transition = 'none';
      timerFill.style.transform = computed === 'none' ? 'scaleX(0)' : computed;
    }

    function nextQuestion(): void {
      // Every path into the next question funnels through here, so cancelling
      // pending timers once at the top covers the manual "Next" tap and the
      // Enter/Space shortcut alike - neither can double-advance.
      clearTimers();

      if (round && isComplete(round)) {
        finishRound();
        return;
      }

      answered = false;
      feedbackSlot.innerHTML = '';
      nextSlot.innerHTML = '';

      const pool = poolOverride ?? cfg.poolIds(state);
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
      renderProgress();
      choices.reset();
      // A wrong answer scrolls down to the feedback; without this the next
      // syllable would open half off-screen.
      window.scrollTo(0, 0);
      questionShownAt = performance.now();

      if (timed) {
        startTimerBar();
        timeoutTimer = setTimeout(() => {
          timeoutTimer = null;
          resolveQuestion(null);
        }, TIME_LIMIT_MS);
      }
    }

    /** Handles both a chosen answer and a timeout (`value === null`). */
    function resolveQuestion(value: string | null): void {
      if (answered || !currentQuestion) return;
      answered = true;
      clearTimers();
      stopTimerBar();

      const timedOut = value === null;
      const correct = !timedOut && value === currentQuestion.correctValue;
      const now = Date.now();
      const elapsedMs = timedOut ? TIME_LIMIT_MS : performance.now() - questionShownAt;
      const before = state;
      const prefs = before.preferences;

      let next = cfg.record(before, currentId, correct, now, elapsedMs);
      next = bumpDailyAndStreak(next, now);

      const today = dateStrLocal(new Date(now));
      const todayBefore = before.daily.date === today ? before.daily.count : 0;
      const todayAfter = next.daily.date === today ? next.daily.count : 0;

      toastMessage = null;
      if (prefs.celebrations) {
        if (todayBefore < prefs.dailyGoal && todayAfter >= prefs.dailyGoal) {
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

      if (round) {
        round = recordResult(round, { id: currentId, correct, ms: elapsedMs, timedOut });
      }

      choices.setDisabled(true);
      choices.showResult(currentQuestion.correctValue, value ?? '');
      renderStreakChip();
      renderToastIfAny();

      const feedbackEl = document.createElement('div');
      feedbackEl.className = `feedback ${correct ? 'is-correct' : 'is-incorrect'}`;
      const headline = correct
        ? 'Correct'
        : timedOut
          ? `Time's up — this is ${currentQuestion.correctLabel}`
          : `Not quite — this is ${currentQuestion.correctLabel}`;
      feedbackEl.innerHTML = `
        <div class="feedback-headline">${correct ? iconCheck() : iconX()}${headline}</div>
        ${currentQuestion.breakdown ? `<p class="feedback-breakdown">${currentQuestion.breakdown}</p>` : ''}
      `;
      feedbackSlot.appendChild(feedbackEl);

      // On a correct answer there's nothing left to read, so hold the green
      // colouring just long enough to register and move on. Wrong answers keep
      // the button: that's when the breakdown line is worth stopping for.
      if (correct && prefs.autoAdvance) {
        autoAdvanceTimer = setTimeout(() => {
          autoAdvanceTimer = null;
          nextQuestion();
        }, AUTO_ADVANCE_DELAY_MS);
        return;
      }

      renderNextButton();
      // The Next button is fixed to the viewport bottom, so on a tall drill
      // screen it sits on top of the feedback the user needs to read. Centring
      // the feedback puts it clear of the button in both directions.
      feedbackEl.scrollIntoView({ block: 'center' });
    }

    function renderNextButton(): void {
      const finishing = round !== null && isComplete(round);

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'btn btn-primary btn-block';
      nextBtn.style.margin = '0';
      nextBtn.style.padding = '15px';
      nextBtn.style.fontSize = '16px';
      nextBtn.textContent = finishing ? 'See results →' : 'Next →';
      nextBtn.addEventListener('click', nextQuestion);

      const nextWrap = document.createElement('div');
      nextWrap.className = 'next-button-wrap';
      nextWrap.appendChild(nextBtn);
      nextSlot.appendChild(nextWrap);
      nextBtn.focus();
    }

    function finishRound(): void {
      if (!round) return;
      const summary = summarize(round);
      const priorHistory = state.roundHistory;

      setFinishedRound({ modeKey, summary, priorHistory });
      state = recordRound(state, toRecord(summary, modeKey, Date.now()));
      saveState(state);

      navigate('/round-summary');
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
      // Without this, navigating Home during the auto-advance delay or a
      // running countdown fires against a torn-down DOM.
      clearTimers();
      choices.destroy();
      window.removeEventListener('keydown', advanceKeyHandler);
    };
  };
}
