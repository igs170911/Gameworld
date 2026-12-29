import { button, find, make, miniCard } from './dom';

const SHEETS = ['title', 'rules', 'settings', 'result', 'map'] as const;
export type SheetId = (typeof SHEETS)[number];

/** 有視窗打開時，底下的牌桌不能操作 */
function refresh(): void {
  find('game').inert = SHEETS.some((id) => !find(id).hidden);
}

export function openSheet(id: SheetId): void {
  find(id).hidden = false;
  refresh();
  find(id).querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true });
}

export function closeSheet(id: SheetId): void {
  find(id).hidden = true;
  refresh();
}

export function wireSheets(): void {
  for (const id of ['rules', 'settings', 'map'] as const) {
    find(`close-${id}`).addEventListener('click', () => {
      closeSheet(id);
    });
  }
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeSheet('rules');
    closeSheet('settings');
    closeSheet('map');
  });
}

interface ResultRow {
  readonly name: string;
  readonly winner: boolean;
  /** 每一組牌的生肖編號 */
  readonly groups: readonly (readonly number[])[];
  readonly delta: number;
  readonly seeds: number;
}

function resultRow(row: ResultRow): HTMLElement {
  const groups = row.groups.map((group) =>
    make('span', { className: 'group' }, group.map(miniCard)),
  );
  const delta = row.delta > 0 ? `+${row.delta}` : String(row.delta);
  return make('li', { className: row.winner ? 'winner' : '' }, [
    make('div', { className: 'who' }, [
      make('b', { text: row.name }),
      make('strong', { text: delta }),
      make('small', { text: `共 ${row.seeds} 顆瓜子` }),
    ]),
    make('div', { className: 'cards' }, groups),
  ]);
}

export interface ResultView {
  readonly heading: string;
  readonly detail: string;
  readonly rows: readonly ResultRow[];
}

export function showResult(view: ResultView, onNext: () => void): void {
  const next = button('再來一局', 'btn main', () => {
    closeSheet('result');
    onNext();
  });
  next.id = 'next-round';
  find('result-body').replaceChildren(
    make('h2', { text: view.heading }),
    make('p', { text: view.detail }),
    make('ul', {}, view.rows.map(resultRow)),
    next,
  );
  openSheet('result');
}

/** 設定表單：讀值、填值，改了就通知 */
export function wireSettings(
  current: Readonly<Record<string, string>>,
  onChange: (key: string, value: string) => void,
): void {
  for (const input of find('settings').querySelectorAll('input')) {
    input.checked = current[input.name] === input.value;
    input.addEventListener('change', () => {
      onChange(input.name, input.value);
    });
  }
}
