import type { Brain } from '../ai/player';
import { chooseClaim, chooseMove } from '../ai/player';
import { discard, kong, settleClaims, winBySelf } from '../rules/game';
import type { Claim } from '../rules/options';
import { claimOptions, claimRank } from '../rules/options';
import type { ClaimAction, Game, Seat } from '../rules/types';

/** 別人丟牌後，你手上的選擇。rivals 是電腦已經決定要拿的 */
export interface Prompt {
  readonly choices: readonly ClaimAction[];
  readonly rivals: readonly Claim[];
}

function rivalClaims(game: Game, human: Seat | null, brain: Brain): Claim[] {
  return game.players.flatMap((_, seat) => {
    const action = seat === human ? null : chooseClaim(game, seat, brain);
    return action ? [{ seat, action }] : [];
  });
}

/** 只問你真的拿得到的選項；被別人搶先的不會問 */
export function promptFor(game: Game, human: Seat, brain: Brain): Prompt {
  const rivals = rivalClaims(game, human, brain);
  if (game.phase.name !== 'claim') return { choices: [], rivals };
  const { from } = game.phase.discard;
  const bestRival = Math.min(...rivals.map((c) => claimRank(game, from, c)));
  const choices = claimOptions(game, human).filter(
    (action) => claimRank(game, from, { seat: human, action }) < bestRival,
  );
  return { choices, rivals };
}

export function answerPrompt(
  game: Game,
  human: Seat,
  prompt: Prompt,
  answer: ClaimAction | null,
): Game {
  const mine = answer ? [{ seat: human, action: answer }] : [];
  return settleClaims(game, [...prompt.rivals, ...mine]);
}

/** 讓電腦走一步（輪到電腦出牌時） */
export function computerMove(game: Game, brain: Brain): Game {
  const move = chooseMove(game, brain);
  switch (move.type) {
    case 'win':
      return winBySelf(game);
    case 'kong':
      return kong(game, move.kind);
    case 'discard':
      return discard(game, move.card);
  }
}

/** 全部由電腦打完一局，給模擬和測試用 */
export function playOut(start: Game, brain: Brain): Game[] {
  const history = [start];
  let game = start;
  while (game.phase.name !== 'over') {
    game =
      game.phase.name === 'act'
        ? computerMove(game, brain)
        : settleClaims(game, rivalClaims(game, null, brain));
    history.push(game);
  }
  return history;
}
