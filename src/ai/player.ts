import {
  adjust,
  countKinds,
  countOf,
  distance,
  kindOf,
  setsNeeded,
  usefulKinds,
} from '../rules/hand';
import { claimOptions, playerAt, turnOptions } from '../rules/options';
import type { CardId, ClaimAction, Game, Kind, Random, Seat } from '../rules/types';
import { unseenKinds } from '../rules/view';

export type Level = 'easy' | 'normal';
export interface Brain {
  readonly level: Level;
  readonly random: Random;
}
export type Move =
  | { readonly type: 'win' }
  | { readonly type: 'kong'; readonly kind: Kind }
  | { readonly type: 'discard'; readonly card: CardId };

const EASY_SKIP = 0.4;
const DISTANCE_WEIGHT = 1000;
const EASY_NOISE = 40;

/** 分數越低越該丟：先看離胡牌多近，再看還有幾張牌幫得上忙 */
function discardScore(game: Game, kind: Kind, brain: Brain): number {
  const player = playerAt(game, game.turn);
  const sets = setsNeeded(game.rules, player);
  const rest = adjust(countKinds(player.hand), kind, -1);
  const unseen = unseenKinds(game, game.turn);
  const outs = usefulKinds(rest, sets).reduce((sum, k) => sum + countOf(unseen, k), 0);
  const noise = brain.random() * (brain.level === 'easy' ? EASY_NOISE : 1);
  return distance(rest, sets) * DISTANCE_WEIGHT - outs + noise;
}

export function chooseDiscard(game: Game, brain: Brain): CardId {
  const { hand } = playerAt(game, game.turn);
  const kinds = [...new Set(hand.map(kindOf))];
  const scored = kinds.map((kind) => ({ kind, score: discardScore(game, kind, brain) }));
  const best = scored.sort((a, b) => a.score - b.score)[0];
  const card = hand.findLast((c) => kindOf(c) === best?.kind);
  if (card === undefined) throw new Error('手上沒有牌可以丟');
  return card;
}

function kongKeepsPace(game: Game, kind: Kind): boolean {
  const player = playerAt(game, game.turn);
  const counts = countKinds(player.hand);
  const sets = setsNeeded(game.rules, player);
  const hidden = countOf(counts, kind) >= 4;
  const after = distance(adjust(counts, kind, hidden ? -4 : -1), hidden ? sets - 1 : sets);
  return after <= distance(counts, sets);
}

export function chooseMove(game: Game, brain: Brain): Move {
  const options = turnOptions(game);
  if (options.win) return { type: 'win' };
  const kind = options.kongs.find((k) => kongKeepsPace(game, k));
  if (kind !== undefined) return { type: 'kong', kind };
  return { type: 'discard', card: chooseDiscard(game, brain) };
}

export function chooseClaim(game: Game, seat: Seat, brain: Brain): ClaimAction | null {
  const options = claimOptions(game, seat);
  if (options.includes('win')) return 'win';
  if (options.length === 0 || game.phase.name !== 'claim') return null;
  if (brain.level === 'easy' && brain.random() < EASY_SKIP) return null;
  const player = playerAt(game, seat);
  const kind = kindOf(game.phase.discard.card);
  const counts = countKinds(player.hand);
  const sets = setsNeeded(game.rules, player);
  const now = distance(counts, sets);
  if (options.includes('eat4') && distance(adjust(counts, kind, -3), sets - 1) <= now)
    return 'eat4';
  return distance(adjust(counts, kind, -2), sets - 1) < now ? 'eat3' : null;
}
