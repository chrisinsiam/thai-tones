import { navigate } from '../router.ts';

const NAV_ITEMS: Array<{ route: string; label: string; description: string }> = [
  {
    route: '/drill/combined',
    label: 'Combined drill',
    description: 'Full syllable → tone. The core drill — start here.',
  },
  {
    route: '/drill/class',
    label: 'Sub-skill: consonant class',
    description: 'Just identify mid / high / low class.',
  },
  {
    route: '/drill/livedead',
    label: 'Sub-skill: live / dead syllable',
    description: 'Just identify the syllable structure.',
  },
  {
    route: '/drill/mark',
    label: 'Sub-skill: tone mark lookup',
    description: 'Just apply class + mark → tone.',
  },
  {
    route: '/stats',
    label: 'Stats',
    description: 'Per-rule-path accuracy.',
  },
];

export function renderHome(container: HTMLElement): void {
  container.innerHTML = `
    <div class="home-view">
      <h1>Thai Tones</h1>
      <p>Drill the tone-determination rules until they're reflexive, not conscious.</p>
      <nav class="home-nav"></nav>
    </div>
  `;

  const nav = container.querySelector<HTMLElement>('.home-nav')!;
  for (const item of NAV_ITEMS) {
    const btn = document.createElement('button');
    btn.className = 'nav-card';
    btn.innerHTML = `<strong>${item.label}</strong><span>${item.description}</span>`;
    btn.addEventListener('click', () => navigate(item.route));
    nav.appendChild(btn);
  }
}
