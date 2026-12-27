import script from './lines.json';
import type { Seat } from '../rules/types';
import type { Happening } from './narration';
import street from './street.json';

/** 對話裡的情境。台詞在 lines.json，每句都有錄音，改了字就要重錄 */
export type Topic =
  | 'eat'
  | 'kong'
  | 'win'
  | 'gaveWin'
  | 'lost'
  | 'playerWon'
  | 'threw'
  | 'playerThrew'
  | 'playerAte'
  | 'playerClose'
  | 'nearlyThere'
  | 'badDraw'
  | 'fewLeft'
  | 'drawnGame'
  | 'waiting'
  | 'wandering'
  | 'peeking'
  | 'poked'
  | 'doorway'
  | 'leading'
  | 'behind'
  | 'chat'
  | 'tea'
  | 'gift'
  | 'greet'
  | 'caught'
  | 'robbed'
  | 'hit'
  | 'show'
  | 'hurt'
  | 'fight'
  | 'mugged'
  | 'floored'
  | 'revived'
  | 'smash'
  | 'bust'
  | 'flip'
  | 'bang';

type Lines = Readonly<Record<Topic, readonly string[]>>;

/** 依座位 1、2、3 */
export const LINES: readonly Lines[] = script.lines;

/** 家人之間鬥嘴，一人一句照順序講 */
export const BANTER: readonly (readonly { readonly seat: number; readonly text: string }[])[] =
  script.banter;

/** 街上的人只有幾種話可以講，其他的都借這幾種 */
const BORROWED: Partial<Record<Topic, 'hello' | 'hurt' | 'angry'>> = {
  hurt: 'hurt',
  hit: 'hurt',
  floored: 'hurt',
  fight: 'angry',
  revived: 'angry',
  mugged: 'angry',
  smash: 'angry',
  bust: 'angry',
};

/** 這個座位的人，在這種時候會說的話；沒話講就是空的 */
export function linesFor(seat: Seat, topic: Topic): readonly string[] {
  const own = LINES[seat - 1];
  if (own) return own[topic];
  const kind = BORROWED[topic];
  return kind === undefined ? [] : (street[seat - 1 - LINES.length]?.[kind] ?? []);
}

export const TOPIC_OF: Readonly<Partial<Record<Happening, Topic>>> = {
  eat3: 'eat',
  eat4: 'kong',
  hidden: 'kong',
  added: 'kong',
};
