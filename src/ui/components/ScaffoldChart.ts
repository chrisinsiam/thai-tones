import { iconChevronDown, iconChevronUp } from '../icons.ts';

export interface ScaffoldChartHandle {
  /** Sets visibility programmatically (e.g. auto-hide) without firing onToggle. */
  setVisible(visible: boolean): void;
  isVisible(): boolean;
}

interface RulePair {
  label: string;
  value: string;
}

interface ClassBlock {
  className: string;
  pairs: RulePair[];
}

// Tri/chattawa are omitted for high/low class rather than shown as "—" -
// they're not valid marks there at all (see validMarksForClass), so leaving
// them out entirely is both more compact and more accurate.
const BLOCKS: ClassBlock[] = [
  {
    className: 'Mid',
    pairs: [
      { label: 'Live', value: 'Mid' },
      { label: 'Dead', value: 'Low' },
      { label: '่ ek', value: 'Low' },
      { label: '้ tho', value: 'Falling' },
      { label: '๊ tri', value: 'High' },
      { label: '๋ chattawa', value: 'Rising' },
    ],
  },
  {
    className: 'High',
    pairs: [
      { label: 'Live', value: 'Rising' },
      { label: 'Dead', value: 'Low' },
      { label: '่ ek', value: 'Low' },
      { label: '้ tho', value: 'Falling' },
    ],
  },
  {
    className: 'Low',
    pairs: [
      { label: 'Live', value: 'Mid' },
      { label: 'Dead, short', value: 'High' },
      { label: 'Dead, long', value: 'Falling' },
      { label: '่ ek', value: 'Falling' },
      { label: '้ tho', value: 'High' },
    ],
  },
];

/** Wraps to fit any viewport width - no horizontal scrolling, unlike a fixed-column table. */
export function renderScaffoldChart(
  container: HTMLElement,
  initiallyVisible: boolean,
  onToggle: (visible: boolean) => void,
): ScaffoldChartHandle {
  const wrap = document.createElement('div');
  wrap.className = 'scaffold-toggle-row';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'btn btn-secondary btn-block';
  toggleBtn.style.margin = '0';

  const chart = document.createElement('div');
  chart.className = 'card rule-chart';
  chart.innerHTML = BLOCKS.map(
    (block) => `
      <div class="rule-chart-block">
        <div class="rule-chart-class-label">${block.className}</div>
        <div class="rule-chart-pairs">
          ${block.pairs.map((p) => `<span class="rule-chart-pair"><b>${p.label}</b>${p.value}</span>`).join('')}
        </div>
      </div>
    `,
  ).join('');

  let visible = initiallyVisible;

  function applyVisible(next: boolean): void {
    visible = next;
    chart.style.display = next ? 'flex' : 'none';
    toggleBtn.innerHTML = `${next ? 'Hide reference chart' : 'Show reference chart'} ${next ? iconChevronUp() : iconChevronDown()}`;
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
