export interface ChoiceButtonsHandle {
  setDisabled(disabled: boolean): void;
  destroy(): void;
}

export interface Choice<T extends string> {
  value: T;
  label: string;
}

/** Generic small-N labeled-choice buttons with 1-based number-key shortcuts, used by the sub-skill drills. */
export function renderChoiceButtons<T extends string>(
  container: HTMLElement,
  choices: Array<Choice<T>>,
  onChoose: (value: T) => void,
): ChoiceButtonsHandle {
  const wrap = document.createElement('div');
  wrap.className = 'answer-buttons';

  let disabled = false;

  const buttons = choices.map((choice, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'answer-button';
    btn.innerHTML = `${choice.label} <kbd>${i + 1}</kbd>`;
    btn.addEventListener('click', () => onChoose(choice.value));
    wrap.appendChild(btn);
    return btn;
  });

  function keyHandler(e: KeyboardEvent): void {
    if (disabled) return;
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < choices.length) onChoose(choices[idx].value);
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
