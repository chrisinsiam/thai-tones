import { enumerateRulePaths, parseRulePathId, rulePathId } from '../../core/rulePaths.ts';
import { generateSyllable } from '../../core/syllableGenerator.ts';
import type { SyllableInstance, Tone } from '../../core/types.ts';
import { pickNextRulePath } from '../../srs/scheduler.ts';
import { loadState, recordRulePathAnswer, saveState, setScaffoldVisible } from '../../srs/storage.ts';
import { renderAnswerButtons } from '../components/AnswerButtons.ts';
import { renderFeedback } from '../components/FeedbackBanner.ts';
import { renderScaffoldChart } from '../components/ScaffoldChart.ts';
import { navigate } from '../router.ts';

const ALL_PATH_IDS = enumerateRulePaths().map(rulePathId);
const AUTO_HIDE_STREAK = 5;

export function renderCombinedDrill(root: HTMLElement): () => void {
  let state = loadState();
  let previousId: string | null = null;
  let current: SyllableInstance;
  let answered = false;
  let correctStreak = 0;

  root.innerHTML = `
    <div class="drill-view">
      <button type="button" class="back-link">← Home</button>
      <h1>Combined drill</h1>
      <div id="scaffold-slot"></div>
      <div class="syllable-card">
        <div class="syllable-display" id="syllable-display"></div>
      </div>
      <div id="answers-slot"></div>
      <div id="feedback-slot"></div>
    </div>
  `;

  root.querySelector<HTMLButtonElement>('.back-link')!.addEventListener('click', () => navigate('/'));

  const scaffold = renderScaffoldChart(root.querySelector('#scaffold-slot')!, state.preferences.scaffoldVisible, (visible) => {
    state = setScaffoldVisible(state, visible);
    saveState(state);
  });

  const syllableDisplay = root.querySelector<HTMLElement>('#syllable-display')!;
  const answersSlot = root.querySelector<HTMLElement>('#answers-slot')!;
  const feedbackSlot = root.querySelector<HTMLElement>('#feedback-slot')!;

  const answerButtons = renderAnswerButtons(answersSlot, handleAnswer);

  function nextSyllable(): void {
    answered = false;
    feedbackSlot.innerHTML = '';
    const pathId = pickNextRulePath(ALL_PATH_IDS, state.rulePathStats, { previousId });
    previousId = pathId;
    current = generateSyllable(parseRulePathId(pathId));
    syllableDisplay.textContent = current.display;
    answerButtons.setDisabled(false);
  }

  function handleAnswer(tone: Tone): void {
    if (answered) return;
    answered = true;
    const correct = tone === current.tone;
    state = recordRulePathAnswer(state, current.rulePathId, correct);
    saveState(state);
    answerButtons.setDisabled(true);

    correctStreak = correct ? correctStreak + 1 : 0;
    if (correctStreak >= AUTO_HIDE_STREAK && scaffold.isVisible()) {
      scaffold.setVisible(false);
      state = setScaffoldVisible(state, false);
      saveState(state);
    }

    renderFeedback(feedbackSlot, current, tone, correct);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'next-button';
    nextBtn.textContent = 'Next (Enter) →';
    nextBtn.addEventListener('click', nextSyllable);
    feedbackSlot.appendChild(nextBtn);
    nextBtn.focus();
  }

  function advanceKeyHandler(e: KeyboardEvent): void {
    if (answered && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      nextSyllable();
    }
  }
  window.addEventListener('keydown', advanceKeyHandler);

  nextSyllable();

  return () => {
    answerButtons.destroy();
    window.removeEventListener('keydown', advanceKeyHandler);
  };
}
