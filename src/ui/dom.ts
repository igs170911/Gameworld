export function find(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`網頁少了 #${id}`);
  return node;
}

interface Options {
  readonly className?: string;
  readonly text?: string;
  readonly label?: string;
}

export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: Options = {},
  children: readonly Node[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = options.text;
  if (options.label) node.setAttribute('aria-label', options.label);
  node.append(...children);
  return node;
}

export function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = make('button', { className, text });
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

/** 小張牌面；圖從 --cards 這張合併圖切出來 */
export function miniCard(kind: number): HTMLElement {
  const node = make('span', { className: 'mini' });
  node.style.setProperty('--col', String(kind % 5));
  node.style.setProperty('--row', String(Math.floor(kind / 5)));
  return node;
}
