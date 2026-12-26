import { countKinds, kindOf } from '../rules/hand';
import type { Game, Player, Result } from '../rules/types';
import { nameOf, zodiacOf } from './narration';

interface ResultRow {
  readonly name: string;
  readonly winner: boolean;
  readonly groups: readonly (readonly number[])[];
  readonly delta: number;
  readonly seeds: number;
}

/** 把一家的牌分組，吃的牌在前，手上的照生肖排 */
function groupsOf(player: Player): number[][] {
  const melds = player.melds.map((m) => m.cards.map(kindOf));
  const hand = countKinds(player.hand).flatMap((n, kind) =>
    n > 0 ? [new Array<number>(n).fill(kind)] : [],
  );
  return [...melds, ...hand];
}

function explain(game: Game, result: Result): string {
  const { winner, loser, winningCard } = result;
  if (winner === null) return '牌抽完了還沒人胡，莊家不變。';
  const how =
    loser === null
      ? `${nameOf(winner)}自摸，每家都要付。`
      : `${nameOf(winner)}胡${nameOf(loser)}丟的${winningCard === null ? '牌' : zodiacOf(winningCard)}。`;
  const dealerPays = (result.delta[game.dealer] ?? 0) < 0;
  const penalty = dealerPays
    ? `${nameOf(game.dealer)}是莊家，多付 ${game.rules.score.dealerPenalty} 顆。`
    : '';
  return how + penalty;
}

export function viewResult(
  game: Game,
  result: Result,
  scores: readonly number[],
): { heading: string; detail: string; rows: ResultRow[] } {
  const { winner } = result;
  const heading = winner === null ? '流局' : winner === 0 ? '你胡了！' : `${nameOf(winner)}胡了`;
  const rows = game.players.map((player, seat) => ({
    name: nameOf(seat),
    winner: seat === winner,
    groups: groupsOf(player),
    delta: result.delta[seat] ?? 0,
    seeds: scores[seat] ?? 0,
  }));
  return { heading, detail: explain(game, result), rows };
}
