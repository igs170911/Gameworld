import { assertRules, KINDS } from './config';
import { countKinds, countOf, kindOf } from './hand';
import type { Claim } from './options';
import { cardsOfKind, claimOptions, claimRank, playerAt, turnOptions } from './options';
import { shuffle } from './random';
import { drawnGame, scoreWin } from './scoring';
import type { CardId, Game, Kind, Meld, Player, Random, Rules, Seat } from './types';

export function newGame(rules: Rules, dealer: Seat, random: Random): Game {
  assertRules(rules);
  const wall = shuffle(
    Array.from({ length: rules.copies * KINDS }, (_, id) => id),
    random,
  );
  const deal = (seat: Seat): Player => ({
    hand: wall.splice(0, seat === dealer ? rules.dealerCards : rules.dealerCards - 1),
    melds: [],
  });
  const players = Array.from({ length: rules.players }, (_, seat) => deal(seat));
  const phase = { name: 'act', drawn: null, fresh: true } as const;
  return { rules, dealer, turn: dealer, players, wall, river: [], phase };
}

const without = (cards: readonly CardId[], gone: readonly CardId[]): CardId[] =>
  cards.filter((card) => !gone.includes(card));

const setPlayer = (game: Game, seat: Seat, player: Player): Game => ({
  ...game,
  players: game.players.map((p, i) => (i === seat ? player : p)),
});

function draw(game: Game, seat: Seat): Game {
  const card = game.wall.at(-1);
  if (card === undefined) return { ...game, phase: { name: 'over', result: drawnGame(game) } };
  const player = playerAt(game, seat);
  const next = setPlayer(game, seat, { ...player, hand: [...player.hand, card] });
  return {
    ...next,
    turn: seat,
    wall: game.wall.slice(0, -1),
    phase: { name: 'act', drawn: card, fresh: true },
  };
}

function requireAct(game: Game): Extract<Game['phase'], { name: 'act' }> {
  if (game.phase.name !== 'act') throw new Error('現在不是出牌的時候');
  return game.phase;
}

export function discard(game: Game, card: CardId): Game {
  requireAct(game);
  const player = playerAt(game, game.turn);
  if (!player.hand.includes(card)) throw new Error('手上沒有這張牌');
  const thrown = { card, from: game.turn };
  const next = setPlayer(game, game.turn, { ...player, hand: without(player.hand, [card]) });
  return { ...next, river: [...game.river, thrown], phase: { name: 'claim', discard: thrown } };
}

export function winBySelf(game: Game): Game {
  const { drawn } = requireAct(game);
  if (!turnOptions(game).win) throw new Error('還不能胡');
  const facts = { winner: game.turn, loser: null, winningCard: drawn };
  return { ...game, phase: { name: 'over', result: scoreWin(game, facts) } };
}

function hiddenKong(player: Player, kind: Kind): Player {
  const cards = cardsOfKind(player.hand, kind).slice(0, 4);
  const meld: Meld = { form: 'hidden', kind, cards };
  return { hand: without(player.hand, cards), melds: [...player.melds, meld] };
}

function addedKong(player: Player, kind: Kind): Player {
  const cards = cardsOfKind(player.hand, kind).slice(0, 1);
  const grow = (m: Meld): Meld =>
    m.kind === kind && m.cards.length === 3
      ? { form: 'added', kind, cards: [...m.cards, ...cards] }
      : m;
  // 同一種可能吃了兩組三張，只補第一組
  const index = player.melds.findIndex((m) => m !== grow(m) && m.form === 'eaten');
  const melds = player.melds.map((m, i) => (i === index ? grow(m) : m));
  return { hand: without(player.hand, cards), melds };
}

/** 暗槓或補成四張，然後補抽一張 */
export function kong(game: Game, kind: Kind): Game {
  if (!turnOptions(game).kongs.includes(kind)) throw new Error('這種牌不能槓');
  const player = playerAt(game, game.turn);
  const hidden = countOf(countKinds(player.hand), kind) >= 4;
  const next = hidden ? hiddenKong(player, kind) : addedKong(player, kind);
  return draw(setPlayer(game, game.turn, next), game.turn);
}

function takeDiscard(game: Game, claim: Claim, card: CardId): Game {
  const player = playerAt(game, claim.seat);
  const mine = cardsOfKind(player.hand, kindOf(card)).slice(0, claim.action === 'eat4' ? 3 : 2);
  const meld: Meld = { form: 'eaten', kind: kindOf(card), cards: [...mine, card] };
  const next = setPlayer(game, claim.seat, {
    hand: without(player.hand, mine),
    melds: [...player.melds, meld],
  });
  const after: Game = {
    ...next,
    turn: claim.seat,
    river: game.river.slice(0, -1),
    phase: { name: 'act', drawn: null, fresh: false },
  };
  return claim.action === 'eat4' ? draw(after, claim.seat) : after;
}

function winByDiscard(game: Game, winner: Seat, thrown: { card: CardId; from: Seat }): Game {
  const player = playerAt(game, winner);
  const next = setPlayer(game, winner, { ...player, hand: [...player.hand, thrown.card] });
  const facts = { winner, loser: thrown.from, winningCard: thrown.card };
  return {
    ...next,
    river: game.river.slice(0, -1),
    phase: { name: 'over', result: scoreWin(next, facts) },
  };
}

/** 收齊大家想怎麼拿這張牌後結算；沒人要就由下家抽牌 */
export function settleClaims(game: Game, claims: readonly Claim[]): Game {
  if (game.phase.name !== 'claim') throw new Error('現在沒有牌可以拿');
  const thrown = game.phase.discard;
  if (claims.some((c) => !claimOptions(game, c.seat).includes(c.action))) {
    throw new Error('有人拿了不能拿的牌');
  }
  const best = [...claims].sort(
    (a, b) => claimRank(game, thrown.from, a) - claimRank(game, thrown.from, b),
  )[0];
  if (!best) return draw(game, (thrown.from + 1) % game.rules.players);
  if (best.action === 'win') return winByDiscard(game, best.seat, thrown);
  return takeDiscard(game, best, thrown.card);
}
