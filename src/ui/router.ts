export type ViewRender = (container: HTMLElement) => void | (() => void);

const routes: Record<string, ViewRender> = {};
let container: HTMLElement | null = null;
let currentCleanup: (() => void) | void;

export function registerRoute(path: string, render: ViewRender): void {
  routes[path] = render;
}

function currentPath(): string {
  return window.location.hash.slice(1) || '/';
}

function renderCurrentRoute(): void {
  if (!container) return;
  if (currentCleanup) currentCleanup();
  const render = routes[currentPath()] ?? routes['/'];
  container.innerHTML = '';
  currentCleanup = render(container);
}

export function startRouter(root: HTMLElement): void {
  container = root;
  window.addEventListener('hashchange', renderCurrentRoute);
  renderCurrentRoute();
}

export function navigate(path: string): void {
  window.location.hash = path;
}
