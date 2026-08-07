import { consonantsOfClass } from '../../core/consonants.ts';

export interface ConsonantClassChartHandle {
  setVisible(visible: boolean): void;
  isVisible(): boolean;
}

const GROUPS: Array<{ label: string; chars: string }> = [
  { label: 'Mid', chars: consonantsOfClass('mid').map((c) => c.char).join(' ') },
  { label: 'High', chars: consonantsOfClass('high').map((c) => c.char).join(' ') },
  {
    label: 'Low — sonorant',
    chars: consonantsOfClass('low')
      .filter((c) => c.lowSubclass === 'sonorant')
      .map((c) => c.char)
      .join(' '),
  },
  {
    label: 'Low — paired',
    chars: consonantsOfClass('low')
      .filter((c) => c.lowSubclass === 'paired')
      .map((c) => c.char)
      .join(' '),
  },
];

/** Letter groups fit comfortably on one line each even on a narrow phone, so unlike the tone-mark chart this needs no horizontal scroll. */
export function renderConsonantClassChart(
  container: HTMLElement,
  initiallyVisible: boolean,
  onToggle: (visible: boolean) => void,
): ConsonantClassChartHandle {
  const wrap = document.createElement('div');
  wrap.className = 'scaffold';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'scaffold-toggle';

  const chart = document.createElement('div');
  chart.className = 'scaffold-chart class-chart';
  chart.innerHTML = GROUPS.map(
    (g) => `<div class="class-chart-row"><span class="class-chart-label">${g.label}</span><span class="class-chart-chars">${g.chars}</span></div>`,
  ).join('');

  let visible = initiallyVisible;

  function applyVisible(next: boolean): void {
    visible = next;
    chart.style.display = next ? 'block' : 'none';
    toggleBtn.textContent = next ? 'Hide consonant class chart' : 'Show consonant class chart';
  }
  applyVisible(initiallyVisible);

  toggleBtn.addEventListener('click', () => {
    const next = !visible;
    applyVisible(next);
    onToggle(next);
  });

  wrap.append(toggleBtn, chart);
  container.appendChild(wrap);

  return {
    setVisible: applyVisible,
    isVisible: () => visible,
  };
}
