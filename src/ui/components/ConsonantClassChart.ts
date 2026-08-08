import { consonantsOfClass } from '../../core/consonants.ts';
import { iconChevronDown, iconChevronUp } from '../icons.ts';

export interface ConsonantClassChartHandle {
  setVisible(visible: boolean): void;
  isVisible(): boolean;
}

const GROUPS: Array<{ label: string; chars: string }> = [
  { label: 'Mid', chars: consonantsOfClass('mid').map((c) => c.char).join(' ') },
  { label: 'High', chars: consonantsOfClass('high').map((c) => c.char).join(' ') },
  {
    label: 'Low sonorant',
    chars: consonantsOfClass('low')
      .filter((c) => c.lowSubclass === 'sonorant')
      .map((c) => c.char)
      .join(' '),
  },
  {
    label: 'Low paired',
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
  wrap.className = 'scaffold-toggle-row';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'btn btn-secondary btn-block';
  toggleBtn.style.margin = '0';

  const chart = document.createElement('div');
  chart.className = 'card class-chart';
  chart.style.marginBottom = '16px';
  chart.innerHTML = GROUPS.map(
    (g) => `<div class="class-chart-row"><span class="class-chart-label">${g.label}</span><span class="class-chart-chars" lang="th">${g.chars}</span></div>`,
  ).join('');

  let visible = initiallyVisible;

  function applyVisible(next: boolean): void {
    visible = next;
    chart.style.display = next ? 'flex' : 'none';
    toggleBtn.innerHTML = `${next ? 'Hide consonant chart' : 'Show consonant chart'} ${next ? iconChevronUp() : iconChevronDown()}`;
  }
  applyVisible(initiallyVisible);

  toggleBtn.addEventListener('click', () => {
    const next = !visible;
    applyVisible(next);
    onToggle(next);
  });

  wrap.append(toggleBtn);
  container.append(wrap, chart);

  return {
    setVisible: applyVisible,
    isVisible: () => visible,
  };
}
