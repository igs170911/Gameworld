import { playOut } from '../src/app/session';
import { DEFAULT_RULES } from '../src/rules/config';
import { newGame } from '../src/rules/game';
import { seededRandom } from '../src/rules/random';
import { nextDealer } from '../src/rules/scoring';
import type { Game, Rules } from '../src/rules/types';

const ROUNDS = Number(process.argv[2] ?? 400);
const SEED = Number(process.argv[3] ?? 1);

interface Stats {
  dealerWins: number;
  draws: number;
  selfDraws: number;
  discards: number;
  hiddenKongs: number;
  dealerNet: number;
}

function record(stats: Stats, history: readonly Game[]): Game {
  const last = history.at(-1);
  if (last?.phase.name !== 'over') throw new Error('沒打完');
  const { winner, loser, delta } = last.phase.result;
  if (winner === null) stats.draws++;
  else if (winner === last.dealer) stats.dealerWins++;
  if (winner !== null && loser === null) stats.selfDraws++;
  stats.discards += history.filter((g) => g.phase.name === 'claim').length;
  stats.hiddenKongs += last.players
    .flatMap((p) => p.melds)
    .filter((m) => m.form === 'hidden').length;
  stats.dealerNet += delta[last.dealer] ?? 0;
  return last;
}

function simulate(rules: Rules): Stats {
  const random = seededRandom(SEED);
  const stats = {
    dealerWins: 0,
    draws: 0,
    selfDraws: 0,
    discards: 0,
    hiddenKongs: 0,
    dealerNet: 0,
  };
  let dealer = 0;
  for (let i = 0; i < ROUNDS; i++) {
    const history = playOut(newGame(rules, dealer, random), { level: 'normal', random });
    dealer = nextDealer(record(stats, history));
  }
  return stats;
}

for (const nextDealerRule of ['winner', 'rotate'] as const) {
  const stats = simulate({ ...DEFAULT_RULES, nextDealer: nextDealerRule });
  const perRound = Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, v / ROUNDS]));
  console.log(nextDealerRule, perRound);
}
