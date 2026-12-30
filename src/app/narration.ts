import { ZODIAC } from '../rules/config';
import {
  countKinds,
  countOf,
  distance,
  kindOf,
  setsNeeded,
  sortHand,
  usefulKinds,
  adjust,
} from '../rules/hand';
import { playerAt, turnOptions } from '../rules/options';
import type { CardId, ClaimAction, Game, Kind, Seat } from '../rules/types';
import { unseenKinds } from '../rules/view';

const NAMES = ['你', '阿舅', '阿嬤', '表妹', '阿伯', '阿姨', '同學', '司機', '老闆'] as const;
export const nameOf = (seat: Seat): string => NAMES[seat] ?? '';
export const zodiacOf = (card: CardId): string => ZODIAC[kindOf(card)] ?? '';

export type ActionId = ClaimAction | 'pass' | 'self-win' | 'discard' | 'hint' | `kong-${number}`;
interface ActionButton {
  readonly id: ActionId;
  readonly label: string;
  readonly tone: 'win' | 'main' | 'plain';
}
export interface Narration {
  readonly message: string;
  readonly actions: readonly ActionButton[];
}

const CLAIM_BUTTONS: Record<ClaimAction, ActionButton> = {
  win: { id: 'win', label: '胡！', tone: 'win' },
  eat4: { id: 'eat4', label: '吃成 4 張', tone: 'main' },
  eat3: { id: 'eat3', label: '吃成 3 張', tone: 'main' },
};

function kongButton(game: Game, me: Seat, kind: Kind): ActionButton {
  const hidden = countOf(countKinds(playerAt(game, me).hand), kind) >= 4;
  const label = `${hidden ? '暗槓' : '補成 4 張'} ${ZODIAC[kind] ?? ''}`;
  return { id: `kong-${kind}`, label, tone: 'main' };
}

function myTurn(game: Game, me: Seat, selected: CardId | null): Narration {
  const options = turnOptions(game);
  const drawn = game.phase.name === 'act' ? game.phase.drawn : null;
  const kongs = options.kongs.map((kind) => kongButton(game, me, kind));
  const win: ActionButton[] = options.win ? [{ id: 'self-win', label: '胡！', tone: 'win' }] : [];
  if (selected !== null) {
    const button = { id: 'discard', label: '丟出', tone: 'main' } as const;
    return {
      message: `要丟${zodiacOf(selected)}嗎？再點一次就丟`,
      actions: [...win, ...kongs, button],
    };
  }
  const message = drawn === null ? '選一張丟掉' : `你抽到${zodiacOf(drawn)}，選一張丟掉`;
  return { message, actions: [...win, ...kongs, { id: 'hint', label: '提示', tone: 'plain' }] };
}

/** 現在要跟玩家說什麼、給哪些按鈕 */
export function narrate(
  game: Game,
  me: Seat,
  choices: readonly ClaimAction[],
  selected: CardId | null,
): Narration {
  if (game.phase.name === 'over') return { message: '這局結束', actions: [] };
  if (game.phase.name === 'act') {
    if (game.turn === me) return myTurn(game, me, selected);
    return { message: `${nameOf(game.turn)}在想要丟哪張`, actions: [] };
  }
  const { card, from } = game.phase.discard;
  const thrown = `${nameOf(from)}丟了${zodiacOf(card)}`;
  if (choices.length === 0) return { message: thrown, actions: [] };
  const pass: ActionButton = { id: 'pass', label: '不要', tone: 'plain' };
  return {
    message: `${thrown}，你要嗎？`,
    actions: [...choices.map((c) => CLAIM_BUTTONS[c]), pass],
  };
}

/** 聽牌提示，例如「聽 虎（剩 3）」；還沒聽牌就是空字串 */
export function describeWaits(game: Game, me: Seat, selected: CardId | null): string {
  const myAct = game.phase.name === 'act' && game.turn === me;
  if (game.phase.name === 'over' || (myAct && selected === null)) return '';
  const player = playerAt(game, me);
  const all = countKinds(player.hand);
  const counts = myAct && selected !== null ? adjust(all, kindOf(selected), -1) : all;
  const sets = setsNeeded(game.rules, player);
  if (distance(counts, sets) !== 1) return '';
  const unseen = unseenKinds(game, me);
  const waits = usefulKinds(counts, sets).map(
    (k) => `${ZODIAC[k] ?? ''}（剩 ${countOf(unseen, k)}）`,
  );
  return `${myAct ? '丟這張就聽' : '聽'} ${waits.join('、')}`;
}

export type Happening =
  'draw' | 'discard' | 'eat3' | 'eat4' | 'hidden' | 'added' | 'win' | 'drawn-game';

const cardsInMelds = (game: Game, seat: Seat): number =>
  playerAt(game, seat).melds.reduce((sum, m) => sum + m.cards.length, 0);

/** 比較前後兩個狀態，看剛剛發生什麼事，用來配音效和台詞 */
export function whatHappened(before: Game, after: Game): { what: Happening; seat: Seat } {
  if (after.phase.name === 'over') {
    const { winner } = after.phase.result;
    return winner === null
      ? { what: 'drawn-game', seat: after.turn }
      : { what: 'win', seat: winner };
  }
  if (after.phase.name === 'claim') return { what: 'discard', seat: after.turn };
  const seat = after.turn;
  const grew = cardsInMelds(after, seat) - cardsInMelds(before, seat);
  if (grew === 0) return { what: 'draw', seat };
  if (grew === 1) return { what: 'added', seat };
  if (grew === 3) return { what: 'eat3', seat };
  return { what: before.phase.name === 'claim' ? 'eat4' : 'hidden', seat };
}

/** 手牌順序：照生肖排好，剛抽到的放最後 */
export function handOrder(game: Game, me: Seat): CardId[] {
  const drawn = game.phase.name === 'act' && game.turn === me ? game.phase.drawn : null;
  const rest = playerAt(game, me).hand.filter((card) => card !== drawn);
  const sorted = sortHand(rest);
  return drawn === null ? sorted : [...sorted, drawn];
}
