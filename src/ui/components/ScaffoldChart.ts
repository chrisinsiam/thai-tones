export interface ScaffoldChartHandle {
  /** Sets visibility programmatically (e.g. auto-hide) without firing onToggle. */
  setVisible(visible: boolean): void;
  isVisible(): boolean;
}

export function renderScaffoldChart(
  container: HTMLElement,
  initiallyVisible: boolean,
  onToggle: (visible: boolean) => void,
): ScaffoldChartHandle {
  const wrap = document.createElement('div');
  wrap.className = 'scaffold';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'scaffold-toggle';

  const chart = document.createElement('div');
  chart.className = 'scaffold-chart';
  chart.innerHTML = `
    <p class="scroll-hint">Scroll sideways to see all columns →</p>
    <div class="table-scroll">
      <table>
        <thead>
          <tr><th>Class</th><th>Live, no mark</th><th>Dead, no mark</th><th>+ mai ek (่)</th><th>+ mai tho (้)</th><th>+ mai tri (๊)</th><th>+ mai chattawa (๋)</th></tr>
        </thead>
        <tbody>
          <tr><td>Mid</td><td>Mid</td><td>Low</td><td>Low</td><td>Falling</td><td>High</td><td>Rising</td></tr>
          <tr><td>High</td><td>Rising</td><td>Low</td><td>Low</td><td>Falling</td><td>—</td><td>—</td></tr>
          <tr><td>Low</td><td>Mid</td><td>High (short) / Falling (long)</td><td>Falling</td><td>High</td><td>—</td><td>—</td></tr>
        </tbody>
      </table>
    </div>
  `;

  let visible = initiallyVisible;

  function applyVisible(next: boolean): void {
    visible = next;
    chart.style.display = next ? 'block' : 'none';
    toggleBtn.textContent = next ? 'Hide reference chart' : 'Show reference chart';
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
