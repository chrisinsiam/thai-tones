import { determineTone, validMarksForClass } from '../../core/toneRules.ts';
import { CLASS_LABELS, MARK_LABELS, TONE_LABELS } from '../../core/labels.ts';
import type { ConsonantClass, ToneMark, Tone } from '../../core/types.ts';
import { pickNextRulePath } from '../../srs/scheduler.ts';
import { loadState, recordSubSkillAnswer, saveState } from '../../srs/storage.ts';
import { renderAnswerButtons } from '../components/AnswerButtons.ts';
import { renderSimpleFeedback } from '../components/FeedbackBanner.ts';
import { navigate } from '../router.ts';

const CLASSES: ConsonantClass[] = ['mid', 'high', 'low'];

interface MarkPath {
  class: ConsonantClass;
  mark: ToneMark;
}

// Only marked syllables (excludes 'none'): the tone-mark -> tone mapping is
// fully determined by class + mark alone, with no dependence on live/dead -
// that's exactly the atomic lookup this sub-skill isolates.
function enumerateMarkPaths(): MarkPath[] {
  const paths: MarkPath[] = [];
  for (const cls of CLASSES) {
    for (const mark of validMarksForClass(cls)) {
      if (mark === 'none') continue;
      paths.push({ class: cls, mark });
    }
  }
  return paths;
}

function pathId(p: MarkPath): string {
  return `${p.class}|${p.mark}`;
}

function parsePathId(id: string): MarkPath {
  const [cls, mark] = id.split('|') as [ConsonantClass, ToneMark];
  return { class: cls, mark };
}

const ALL_PATHS = enumerateMarkPaths();
const ALL_PATH_IDS = ALL_PATHS.map(pathId);

export function renderMarkDrill(root: HTMLElement): () => void {
  let state = loadState();
  let previousId: string | null = null;
  let current: MarkPath = ALL_PATHS[0];
  let answered = false;

  root.innerHTML = `
    <div class="drill-view">
      <button type="button" class="back-link">← Home</button>
      <h1>Sub-skill: tone mark lookup</h1>
      <p class="drill-hint">Just class + mark → tone. Live/dead doesn't matter for marked syllables.</p>
      <div class="syllable-card"><div class="prompt-display" id="prompt-display"></div></div>
      <div id="answers-slot"></div>
      <div id="feedback-slot"></div>
    </div>
  `;
  root.querySelector<HTMLButtonElement>('.back-link')!.addEventListener('click', () => navigate('/'));

  const display = root.querySelector<HTMLElement>('#prompt-display')!;
  const answersSlot = root.querySelector<HTMLElement>('#answers-slot')!;
  const feedbackSlot = root.querySelector<HTMLElement>('#feedback-slot')!;

  const buttons = renderAnswerButtons(answersSlot, handleAnswer);

  function next(): void {
    answered = false;
    feedbackSlot.innerHTML = '';
    const id = pickNextRulePath(ALL_PATH_IDS, state.subSkillStats.markId, { previousId });
    previousId = id;
    current = parsePathId(id);
    display.innerHTML = `${CLASS_LABELS[current.class]} class <span class="prompt-plus">+</span> ${MARK_LABELS[current.mark]}`;
    buttons.setDisabled(false);
  }

  function handleAnswer(tone: Tone): void {
    if (answered) return;
    answered = true;
    const correctTone = determineTone(current.class, 'live', current.mark); // syllable arg is irrelevant for non-none marks
    const correct = tone === correctTone;
    state = recordSubSkillAnswer(state, 'markId', pathId(current), correct);
    saveState(state);
    buttons.setDisabled(true);
    renderSimpleFeedback(feedbackSlot, correct, `${TONE_LABELS[correctTone]} tone`);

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
