import { TONE_LABELS } from '../../core/labels.ts';
import type { Tone } from '../../core/types.ts';

const TONE_ORDER: Tone[] = ['mid', 'low', 'falling', 'high', 'rising'];
const TONE_KEYS: Record<Tone, string> = { mid: '1', low: '2', falling: '3', high: '4', rising: '5' };

export interface AnswerButtonsHandle {
  setDisabled(disabled: boolean): void;
  destroy(): void;
}

export function renderAnswerButtons(container: HTMLElement, onAnswer: (tone: Tone) => void): AnswerButtonsHandle {
  const wrap = document.createElement('div');
  wrap.className = 'answer-buttons';

  let disabled = false;

  const buttons = TONE_ORDER.map((tone) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'answer-button';
    btn.innerHTML = `${TONE_LABELS[tone]} <kbd>${TONE_KEYS[tone]}</kbd>`;
    btn.addEventListener('click', () => onAnswer(tone));
    wrap.appendChild(btn);
    return btn;
  });

  function keyHandler(e: KeyboardEvent): void {
    if (disabled) return;
    const tone = TONE_ORDER.find((t) => TONE_KEYS[t] === e.key);
    if (tone) onAnswer(tone);
  }
  window.addEventListener('keydown', keyHandler);

  container.appendChild(wrap);

  return {
    setDisabled(next: boolean) {
      disabled = next;
      buttons.forEach((b) => (b.disabled = next));
    },
    destroy() {
      window.removeEventListener('keydown', keyHandler);
      wrap.remove();
    },
  };
}
