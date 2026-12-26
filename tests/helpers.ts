import { KINDS, DEFAULT_RULES, ZODIAC } from '../src/rules/config';
import type { CardId, Game, Meld, Phase, Rules } from '../src/rules/types';

/** 用生肖字寫牌，例如 cards('鼠鼠鼠牛')；同一種依序拿不同張。take 避免跟別家重複 */
export function cards(text: string, skip = 0): CardId[] {
  const used = new Map<number, number>();
  return Array.from(text).map((char) => {
    const kind = ZODIAC.findIndex((z) => z === char);
    const nth = used.get(kind) ?? skip;
    used.set(kind, nth + 1);
    return kind + nth * KINDS;
  });
}

export function eaten(char: string, skip = 6): Meld {
  const list = cards(char.repeat(3), skip);
  return { form: 'eaten', kind: (list[0] ?? 0) % KINDS, cards: list };
}

/** 小牌局：每人兩組三張加一對（莊家 8 張） */
export const SMALL: Rules = { ...DEFAULT_RULES, dealerCards: 8 };

interface Setup {
  hands: CardId[][];
  melds?: Meld[][];
  wall?: CardId[];
  phase?: Phase;
  rules?: Rules;
  turn?: number;
}

export function table(setup: Setup): Game {
  return {
    rules: setup.rules ?? SMALL,
    dealer: 0,
    turn: setup.turn ?? 0,
    players: setup.hands.map((hand, i) => ({ hand, melds: setup.melds?.[i] ?? [] })),
    wall: setup.wall ?? cards('豬狗雞', 9),
    river: setup.phase?.name === 'claim' ? [setup.phase.discard] : [],
    phase: setup.phase ?? { name: 'act', drawn: null, fresh: true },
  };
}

/** 固定順序的假亂數 */
export const constant =
  (value: number): (() => number) =>
  () =>
    value;

export const thrown = (char: string, from: number): Phase => ({
  name: 'claim',
  discard: { card: cards(char, 5)[0] ?? 0, from },
});
