import { countKinds, distance, setsNeeded } from '../rules/hand';
import { playerAt } from '../rules/options';
import type { Game, Random, Seat } from '../rules/types';
import { pickFresh } from './fresh';
import type { Topic } from './lines';
import { BANTER, LINES, TOPIC_OF } from './lines';
import type { Happening } from './narration';

export interface Remark {
  readonly seat: Seat;
  readonly text: string;
  readonly mood: 'laugh' | 'surprise' | 'worry' | 'calm';
}

const FAMILY = [1, 2, 3] as const;
const MOODS: Record<Topic, Remark['mood']> = {
  eat: 'laugh',
  kong: 'laugh',
  win: 'laugh',
  gaveWin: 'surprise',
  lost: 'worry',
  playerWon: 'surprise',
  threw: 'calm',
  playerThrew: 'surprise',
  playerAte: 'worry',
  playerClose: 'worry',
  nearlyThere: 'laugh',
  badDraw: 'worry',
  fewLeft: 'worry',
  drawnGame: 'worry',
  waiting: 'calm',
  wandering: 'surprise',
  peeking: 'surprise',
  poked: 'surprise',
  doorway: 'surprise',
  leading: 'laugh',
  behind: 'worry',
  chat: 'laugh',
  tea: 'laugh',
  gift: 'laugh',
  greet: 'laugh',
  caught: 'surprise',
  robbed: 'worry',
  hit: 'surprise',
  show: 'laugh',
  hurt: 'worry',
  fight: 'surprise',
  mugged: 'worry',
  floored: 'worry',
  revived: 'surprise',
  smash: 'worry',
  bust: 'laugh',
  flip: 'surprise',
  bang: 'surprise',
};
/** 平常的牌，多常會有人開口。一直講會很吵 */
const CHANCE = {
  threw: 0.32,
  playerThrew: 0.4,
  playerAte: 0.8,
  badDraw: 0.22,
  close: 0.35,
  banter: 0.5,
};
const FEW_LEFT = 12;

function pick<T>(list: readonly T[], random: Random): T | undefined {
  return list[Math.floor(random() * list.length)];
}

/** 某個人針對某件事說一句話 */
export function speak(seat: Seat, topic: Topic, random: Random): Remark {
  const text = pickFresh(LINES[seat - 1]?.[topic] ?? [], random);
  return { seat, text, mood: MOODS[topic] };
}

/** 隨便一個家人；可以排除某人 */
export function someone(random: Random, except: Seat | null = null): Seat {
  const others = FAMILY.filter((seat) => seat !== except);
  return pick(others, random) ?? others[0] ?? 1;
}

/** 還差一張就胡 */
function isClose(game: Game, seat: Seat): boolean {
  const player = playerAt(game, seat);
  if (player.hand.length % 3 !== 1) return false;
  return distance(countKinds(player.hand), setsNeeded(game.rules, player)) === 1;
}

function afterRound(game: Game, random: Random): Remark[] {
  if (game.phase.name !== 'over') return [];
  const { winner, loser } = game.phase.result;
  if (winner === null) return [speak(someone(random), 'drawnGame', random)];
  const first = winner === 0 ? someone(random) : winner;
  const opening = speak(first, winner === 0 ? 'playerWon' : 'win', random);
  if (loser !== null && loser !== 0) return [opening, speak(loser, 'gaveWin', random)];
  return [opening, speak(someone(random, first), 'lost', random)];
}

function afterDiscard(game: Game, seat: Seat, random: Random): Remark[] {
  if (game.phase.name !== 'claim') return [];
  const chance = random();
  if (seat === 0) {
    return chance < CHANCE.playerThrew ? [speak(someone(random), 'playerThrew', random)] : [];
  }
  if (chance < CHANCE.close && isClose(game, seat)) return [speak(seat, 'nearlyThere', random)];
  return chance < CHANCE.threw ? [speak(seat, 'threw', random)] : [];
}

function afterDraw(game: Game, seat: Seat, random: Random): Remark[] {
  if (game.wall.length === FEW_LEFT) return [speak(someone(random), 'fewLeft', random)];
  // 看桌上吃了幾組，不偷看玩家的手牌
  const melds = playerAt(game, 0).melds.length;
  if (seat === 0) {
    const worried = melds >= 3 && random() < CHANCE.close;
    return worried ? [speak(someone(random), 'playerClose', random)] : [];
  }
  return random() < CHANCE.badDraw ? [speak(seat, 'badDraw', random)] : [];
}

/** 剛剛發生的事，家人會說什麼。大部分時候是空的 */
export function remarksOn(
  game: Game,
  what: Happening,
  seat: Seat,
  random: Random,
): readonly Remark[] {
  if (what === 'win' || what === 'drawn-game') return afterRound(game, random);
  if (what === 'discard') return afterDiscard(game, seat, random);
  if (what === 'draw') return afterDraw(game, seat, random);
  if (seat !== 0) return [speak(seat, TOPIC_OF[what] ?? 'eat', random)];
  return random() < CHANCE.playerAte ? [speak(someone(random), 'playerAte', random)] : [];
}

/** 家人自己鬥嘴。每一段講過就換下一段 */
export function banter(random: Random): readonly Remark[] {
  const opening = pickFresh(
    BANTER.map(([first]) => first?.text ?? ''),
    random,
  );
  const scene = BANTER.find(([first]) => first?.text === opening) ?? [];
  return scene.map(({ seat, text }, i) => ({ seat, text, mood: i === 0 ? 'calm' : 'laugh' }));
}

/** 你想太久：催一下，或是他們自己聊起來 */
export function whileWaiting(random: Random): readonly Remark[] {
  if (random() < CHANCE.banter) return banter(random);
  return [speak(someone(random), 'waiting', random)];
}

/** 新的一局開始前，聊一下目前輸贏 */
export function remarkOnScores(scores: readonly number[], random: Random): Remark | null {
  const family = FAMILY.map((seat) => ({ seat, seeds: scores[seat] ?? 0 }));
  const sorted = family.sort((a, b) => b.seeds - a.seeds);
  const [first, last] = [sorted[0], sorted.at(-1)];
  if (!first || !last || first.seeds === last.seeds) return null;
  return random() < 0.5 ? speak(first.seat, 'leading', random) : speak(last.seat, 'behind', random);
}
