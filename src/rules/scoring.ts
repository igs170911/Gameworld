import { playerAt } from './options';
import type { CardId, Game, Result, Seat } from './types';

export interface WinFacts {
  readonly winner: Seat;
  /** null 代表自摸，每家都付 */
  readonly loser: Seat | null;
  readonly winningCard: CardId | null;
}

function handValue(game: Game, facts: WinFacts): number {
  const { base, hiddenKong, selfDraw } = game.rules.score;
  const kongs = playerAt(game, facts.winner).melds.filter((m) => m.form === 'hidden').length;
  return base + kongs * hiddenKong + (facts.loser === null ? selfDraw : 0);
}

export function scoreWin(game: Game, facts: WinFacts): Result {
  const value = handValue(game, facts);
  const pays = (seat: Seat): number => {
    if (seat === facts.winner || (facts.loser !== null && seat !== facts.loser)) return 0;
    return value + (seat === game.dealer ? game.rules.score.dealerPenalty : 0);
  };
  const paid = game.players.map((_, seat) => pays(seat));
  const total = paid.reduce((a, b) => a + b, 0);
  return { ...facts, delta: paid.map((p, seat) => (seat === facts.winner ? total : 0 - p)) };
}

export const drawnGame = (game: Game): Result => ({
  winner: null,
  loser: null,
  winningCard: null,
  delta: game.players.map(() => 0),
});

/** 下一局誰當莊；流局時莊家不變 */
export function nextDealer(game: Game): Seat {
  if (game.phase.name !== 'over') throw new Error('這局還沒結束');
  if (game.rules.nextDealer === 'rotate') return (game.dealer + 1) % game.rules.players;
  return game.phase.result.winner ?? game.dealer;
}
