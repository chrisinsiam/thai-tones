import { CONSONANTS } from '../../core/consonants.ts';
import { CLASS_LABELS } from '../../core/labels.ts';
import type { ConsonantClass } from '../../core/types.ts';
import { pickNextRulePath } from '../../srs/scheduler.ts';
import { loadState, recordSubSkillAnswer, saveState, setClassChartVisible } from '../../srs/storage.ts';
import { renderChoiceButtons, type Choice } from '../components/ChoiceButtons.ts';
import { renderConsonantClassChart } from '../components/ConsonantClassChart.ts';
import { renderSimpleFeedback } from '../components/FeedbackBanner.ts';
import { navigate } from '../router.ts';

const CLASS_CHOICES: Array<Choice<ConsonantClass>> = [
  { value: 'mid', label: 'Mid' },
  { value: 'high', label: 'High' },
  { value: 'low', label: 'Low' },
];
const ALL_CHARS = CONSONANTS.map((c) => c.char);
const AUTO_HIDE_STREAK = 5;

export function renderClassDrill(root: HTMLElement): () => void {
  let state = loadState();
  let previousChar: string | null = null;
  let currentChar = '';
  let currentClass: ConsonantClass = 'mid';
  let answered = false;
  let correctStreak = 0;

  root.innerHTML = `
    <div class="drill-view">
      <button type="button" class="back-link">← Home</button>
      <h1>Sub-skill: consonant class</h1>
      <div id="chart-slot"></div>
      <div class="syllable-card"><div class="syllable-display" id="char-display"></div></div>
      <div id="answers-slot"></div>
      <div id="feedback-slot"></div>
    </div>
  `;
  root.querySelector<HTMLButtonElement>('.back-link')!.addEventListener('click', () => navigate('/'));

  const chart = renderConsonantClassChart(root.querySelector('#chart-slot')!, state.preferences.classChartVisible, (visible) => {
    state = setClassChartVisible(state, visible);
    saveState(state);
  });

  const display = root.querySelector<HTMLElement>('#char-display')!;
  const answersSlot = root.querySelector<HTMLElement>('#answers-slot')!;
  const feedbackSlot = root.querySelector<HTMLElement>('#feedback-slot')!;

  const buttons = renderChoiceButtons(answersSlot, CLASS_CHOICES, handleAnswer);

  function next(): void {
    answered = false;
    feedbackSlot.innerHTML = '';
    const chosen = pickNextRulePath(ALL_CHARS, state.subSkillStats.classId, { previousId: previousChar });
    previousChar = chosen;
    const entry = CONSONANTS.find((c) => c.char === chosen)!;
    currentChar = entry.char;
    currentClass = entry.class;
    display.textContent = currentChar;
    buttons.setDisabled(false);
  }

  function handleAnswer(value: ConsonantClass): void {
    if (answered) return;
    answered = true;
    const correct = value === currentClass;
    state = recordSubSkillAnswer(state, 'classId', currentChar, correct);
    saveState(state);
    buttons.setDisabled(true);

    correctStreak = correct ? correctStreak + 1 : 0;
    if (correctStreak >= AUTO_HIDE_STREAK && chart.isVisible()) {
      chart.setVisible(false);
      state = setClassChartVisible(state, false);
      saveState(state);
    }

    renderSimpleFeedback(feedbackSlot, correct, `${CLASS_LABELS[currentClass]} class`);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'next-button';
    nextBtn.textContent = 'Next (Enter) →';
    nextBtn.addEventListener('click', next);
    feedbackSlot.appendChild(nextBtn);
    nextBtn.focus();
  }

  function advanceKeyHandler(e: KeyboardEvent): void {
    if (answered && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      next();
    }
  }
  window.addEventListener('keydown', advanceKeyHandler);

  next();

  return () => {
    buttons.destroy();
    window.removeEventListener('keydown', advanceKeyHandler);
  };
}
