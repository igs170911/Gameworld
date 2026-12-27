import script from './lines.json';
import type { Happening } from './narration';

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

export const TOPIC_OF: Readonly<Partial<Record<Happening, Topic>>> = {
  eat3: 'eat',
  eat4: 'kong',
  hidden: 'kong',
  added: 'kong',
};
