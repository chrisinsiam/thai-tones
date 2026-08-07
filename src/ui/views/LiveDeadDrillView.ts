import { generateSyllable } from '../../core/syllableGenerator.ts';
import { SYLLABLE_LABELS } from '../../core/labels.ts';
import type { ConsonantClass, SyllableCategory } from '../../core/types.ts';
import { pickNextRulePath } from '../../srs/scheduler.ts';
import { loadState, recordSubSkillAnswer, saveState } from '../../srs/storage.ts';
import { renderChoiceButtons, type Choice } from '../components/ChoiceButtons.ts';
import { renderSimpleFeedback } from '../components/FeedbackBanner.ts';
import { navigate } from '../router.ts';

const CATEGORY_CHOICES: Array<Choice<SyllableCategory>> = [
  { value: 'live', label: 'Live' },
  { value: 'dead_short', label: 'Dead, short' },
  { value: 'dead_long', label: 'Dead, long' },
];
const ALL_CATEGORIES: SyllableCategory[] = ['live', 'dead_short', 'dead_long'];
const ANY_CLASS: ConsonantClass[] = ['mid', 'high', 'low'];

export function renderLiveDeadDrill(root: HTMLElement): () => void {
  let state = loadState();
  let previousCategory: string | null = null;
  let currentDisplay = '';
  let currentCategory: SyllableCategory = 'live';
  let answered = false;

  root.innerHTML = `
    <div class="drill-view">
      <button type="button" class="back-link">← Home</button>
      <h1>Sub-skill: live / dead syllable</h1>
      <p class="drill-hint">Consonant class doesn't matter here — just the syllable structure.</p>
      <div class="syllable-card"><div class="syllable-display" id="syllable-display"></div></div>
      <div id="answers-slot"></div>
      <div id="feedback-slot"></div>
    </div>
  `;
  root.querySelector<HTMLButtonElement>('.back-link')!.addEventListener('click', () => navigate('/'));

  const display = root.querySelector<HTMLElement>('#syllable-display')!;
  const answersSlot = root.querySelector<HTMLElement>('#answers-slot')!;
  const feedbackSlot = root.querySelector<HTMLElement>('#feedback-slot')!;

  const buttons = renderChoiceButtons(answersSlot, CATEGORY_CHOICES, handleAnswer);

  function next(): void {
    answered = false;
    feedbackSlot.innerHTML = '';
    const category = pickNextRulePath(ALL_CATEGORIES, state.subSkillStats.liveDeadId, {
      previousId: previousCategory,
    }) as SyllableCategory;
    previousCategory = category;
    const randomClass = ANY_CLASS[Math.floor(Math.random() * ANY_CLASS.length)];
    const instance = generateSyllable({ class: randomClass, syllable: category, mark: 'none' });
    currentDisplay = instance.display;
    currentCategory = category;
    display.textContent = currentDisplay;
    buttons.setDisabled(false);
  }

  function handleAnswer(value: SyllableCategory): void {
    if (answered) return;
    answered = true;
    const correct = value === currentCategory;
    state = recordSubSkillAnswer(state, 'liveDeadId', currentCategory, correct);
    saveState(state);
    buttons.setDisabled(true);
    renderSimpleFeedback(feedbackSlot, correct, SYLLABLE_LABELS[currentCategory]);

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
