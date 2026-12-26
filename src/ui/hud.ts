import { button, find, make } from './dom';

export interface PlayerTag {
  readonly name: string;
  readonly dealer: boolean;
  readonly active: boolean;
  readonly cards: number;
  readonly seeds: number;
}
export interface HudAction<Id extends string> {
  readonly id: Id;
  readonly label: string;
  readonly tone: string;
}
export interface HandButton {
  readonly card: number;
  readonly label: string;
  readonly selected: boolean;
  readonly drawn: boolean;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const title = (tag: PlayerTag): HTMLElement =>
  make('b', { text: tag.name }, tag.dealer ? [make('i', { text: '莊' })] : []);

export function renderTag(seat: number, tag: PlayerTag): void {
  const node = find(`tag-${seat}`);
  node.classList.toggle('active', tag.active);
  const detail = seat === 0 ? `${tag.seeds} 顆瓜子` : `${tag.cards} 張．瓜子 ${tag.seeds}`;
  node.replaceChildren(title(tag), make('small', { text: detail }));
}

export function placeTag(seat: number, x: number, y: number, behind: boolean): void {
  const node = find(`tag-${seat}`);
  const half = node.offsetWidth / 2 + 6;
  const left = Math.min(window.innerWidth - half, Math.max(half, behind ? 0 : x));
  const low = window.innerHeight * 0.6;
  const top = Math.min(low, Math.max(window.innerHeight < 480 ? 52 : 104, behind ? 0 : y));
  node.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
  const bubble = find(`say-${seat}`);
  const reach = bubble.offsetWidth / 2 + 6;
  const middle = Math.min(window.innerWidth - reach, Math.max(reach, left));
  // 蓋在名牌上，不要擋住臉
  bubble.style.transform = `translate(${middle}px, ${top}px) translate(-50%, -100%)`;
}

const bubbleTimers = new Map<number, number>();

/** 頭上冒出一句話，過一下自己消失 */
export function say(seat: number, text: string, seconds: number): void {
  const node = find(`say-${seat}`);
  node.textContent = text;
  node.hidden = false;
  window.clearTimeout(bubbleTimers.get(seat));
  const hide = (): void => {
    node.hidden = true;
  };
  bubbleTimers.set(seat, window.setTimeout(hide, seconds * 1000));
}

export function renderBar<Id extends string>(
  message: string,
  actions: readonly HudAction<Id>[],
  onAction: (id: Id) => void,
): void {
  const status = find('message');
  if (status.textContent !== message) status.textContent = message;
  const nodes = actions.map(({ id, label, tone }) => {
    const node = button(label, `btn ${tone}`, () => {
      onAction(id);
    });
    node.dataset['action'] = id;
    return node;
  });
  find('actions').replaceChildren(...nodes);
}

/** 透明按鈕疊在 3D 手牌上，點選、鍵盤和報讀都靠它 */
export function renderHand(cards: readonly HandButton[], onPick: (card: number) => void): void {
  const focused = document.activeElement?.getAttribute('data-card');
  const nodes = cards.map((card) => {
    const node = button('', 'pick', () => {
      onPick(card.card);
    });
    node.setAttribute('aria-label', card.label + (card.selected ? '，已選，再點一次丟出' : ''));
    node.dataset['card'] = String(card.card);
    node.classList.toggle('selected', card.selected);
    node.classList.toggle('drawn', card.drawn);
    const lift = card.selected ? 12 : 0;
    node.style.cssText = `left:${card.left}px;top:${card.top - lift}px;width:${card.width}px;height:${card.height}px`;
    return node;
  });
  find('hand').replaceChildren(...nodes);
  nodes.find((n) => n.dataset['card'] === focused)?.focus({ preventScroll: true });
}
