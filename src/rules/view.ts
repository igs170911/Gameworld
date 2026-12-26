import { countKinds } from './hand';
import type { Counts } from './hand';
import { playerAt } from './options';
import type { Game, Seat } from './types';

/** 從某個座位看出去，每種動物還有幾張沒出現。別家的手牌和暗槓不會洩漏 */
export function unseenKinds(game: Game, seat: Seat): Counts {
  const melds = game.players.flatMap((p, i) =>
    p.melds.filter((m) => i === seat || m.form !== 'hidden').flatMap((m) => m.cards),
  );
  const river = game.river.map((d) => d.card);
  const seen = countKinds([...playerAt(game, seat).hand, ...melds, ...river]);
  return seen.map((n) => game.rules.copies - n);
}
