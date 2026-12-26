import { countKinds, countOf, distance, adjust, kindOf, setsNeeded } from './hand';
import type { CardId, ClaimAction, Game, Kind, Player, Seat } from './types';

export function playerAt(game: Game, seat: Seat): Player {
  const player = game.players[seat];
  if (!player) throw new RangeError(`沒有 ${seat} 號座位`);
  return player;
}

export interface TurnOptions {
  readonly win: boolean;
  readonly kongs: readonly Kind[];
}

const extendable = (player: Player, kind: Kind): boolean =>
  player.melds.some((m) => m.kind === kind && m.form === 'eaten' && m.cards.length === 3);

/** 剛抽牌（或莊家開局）時，除了丟牌還能做什麼 */
export function turnOptions(game: Game): TurnOptions {
  if (game.phase.name !== 'act' || !game.phase.fresh) return { win: false, kongs: [] };
  const player = playerAt(game, game.turn);
  const counts = countKinds(player.hand);
  const canKong = (n: number, kind: Kind): boolean => n >= 4 || (n > 0 && extendable(player, kind));
  return {
    win: distance(counts, setsNeeded(game.rules, player)) === 0,
    kongs:
      game.wall.length > 0 ? counts.flatMap((n, kind) => (canKong(n, kind) ? [kind] : [])) : [],
  };
}

/** 某個座位可以怎麼拿這張丟出來的牌，最好的排前面 */
export function claimOptions(game: Game, seat: Seat): ClaimAction[] {
  if (game.phase.name !== 'claim' || game.phase.discard.from === seat) return [];
  const player = playerAt(game, seat);
  const kind = kindOf(game.phase.discard.card);
  const counts = countKinds(player.hand);
  const have = countOf(counts, kind);
  const options: ClaimAction[] = [];
  if (distance(adjust(counts, kind, 1), setsNeeded(game.rules, player)) === 0) options.push('win');
  if (have >= 3 && game.wall.length > 0) options.push('eat4');
  if (have >= 2) options.push('eat3');
  return options;
}

export interface Claim {
  readonly seat: Seat;
  readonly action: ClaimAction;
}

/** 數字越小越優先 */
export function claimRank(game: Game, from: Seat, claim: Claim): number {
  const n = game.rules.players;
  const order = (claim.seat - from + n) % n;
  const winsFirst = game.rules.winPriority === 'first' && claim.action === 'win';
  return winsFirst ? order - n : order;
}

export const cardsOfKind = (cards: readonly CardId[], kind: Kind): CardId[] =>
  cards.filter((card) => kindOf(card) === kind);
