export interface ChoiceItem {
  value: string;
  label: string;
}

export interface AnswerChoicesHandle {
  /** Enable/disable all choices (without touching result coloring). */
  setDisabled(disabled: boolean): void;
  /** Color the correct choice green, the user's wrong pick (if different) red, and dim the rest. */
  showResult(correctValue: string, chosenValue: string): void;
  /** Clear result coloring and re-enable, for a fresh question. */
  reset(): void;
  destroy(): void;
}

/**
 * Generic small-N choice list with 1-based number-key shortcuts. Replaces the
 * two previous mode-specific components (5-tone AnswerButtons, 3-choice
 * ChoiceButtons) now that every drill mode is config-driven and just needs
 * "N labeled choices, pick one, show correct/incorrect".
 */
export function renderAnswerChoices(
  container: HTMLElement,
  choices: ChoiceItem[],
  onChoose: (value: string) => void,
): AnswerChoicesHandle {
  const wrap = document.createElement('div');
  wrap.className = 'answer-choices';

  let disabled = false;

  const buttons = choices.map((choice, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'answer-choice';
    btn.innerHTML = `<span>${choice.label}</span><kbd>${i + 1}</kbd>`;
    btn.addEventListener('click', () => onChoose(choice.value));
    wrap.appendChild(btn);
    return { el: btn, value: choice.value };
  });

  function keyHandler(e: KeyboardEvent): void {
    if (disabled) return;
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < choices.length) onChoose(choices[idx].value);
  }
  window.addEventListener('keydown', keyHandler);

  container.appendChild(wrap);

  function clearResultClasses(): void {
    for (const b of buttons) {
      b.el.classList.remove('is-correct', 'is-incorrect', 'is-dimmed');
    }
  }

  return {
    setDisabled(next: boolean) {
      disabled = next;
      buttons.forEach((b) => (b.el.disabled = next));
    },
    showResult(correctValue: string, chosenValue: string) {
      clearResultClasses();
      for (const b of buttons) {
        if (b.value === correctValue) b.el.classList.add('is-correct');
        else if (b.value === chosenValue) b.el.classList.add('is-incorrect');
        else b.el.classList.add('is-dimmed');
      }
    },
    reset() {
      clearResultClasses();
      this.setDisabled(false);
    },
    destroy() {
      window.removeEventListener('keydown', keyHandler);
      wrap.remove();
    },
  };
}
