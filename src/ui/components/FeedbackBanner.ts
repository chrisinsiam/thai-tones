import type { SyllableInstance, Tone } from '../../core/types.ts';
import { CLASS_LABELS, SYLLABLE_LABELS, MARK_LABELS, TONE_LABELS } from '../../core/labels.ts';

export function renderFeedback(
  container: HTMLElement,
  syllable: SyllableInstance,
  chosenTone: Tone,
  correct: boolean,
): HTMLElement {
  const el = document.createElement('div');
  el.className = `feedback ${correct ? 'feedback-correct' : 'feedback-incorrect'}`;
  el.innerHTML = `
    <p class="feedback-headline">
      ${correct ? '✓ Correct' : `✗ You said ${TONE_LABELS[chosenTone]} — this is ${TONE_LABELS[syllable.tone]} tone`}
    </p>
    <p class="feedback-breakdown">
      ${CLASS_LABELS[syllable.class]} class · ${SYLLABLE_LABELS[syllable.syllable]} syllable · ${MARK_LABELS[syllable.mark]}
    </p>
  `;
  container.appendChild(el);
  return el;
}

/** Minimal correct/incorrect feedback for the sub-skill drills, where the prompt itself is already the atomic fact being tested (no further breakdown to show). */
export function renderSimpleFeedback(container: HTMLElement, correct: boolean, correctLabel: string): HTMLElement {
  const el = document.createElement('div');
  el.className = `feedback ${correct ? 'feedback-correct' : 'feedback-incorrect'}`;
  el.innerHTML = `
    <p class="feedback-headline">${correct ? '✓ Correct' : `✗ Not quite — this is ${correctLabel}`}</p>
  `;
  container.appendChild(el);
  return el;
}
