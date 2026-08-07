export function renderToast(container: HTMLElement, message: string, onDismiss: () => void): void {
  const el = document.createElement('div');
  el.className = 'toast';

  const text = document.createElement('span');
  text.textContent = message;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '✕';
  btn.addEventListener('click', onDismiss);

  el.append(text, btn);
  container.appendChild(el);
}
