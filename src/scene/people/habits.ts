import type { Mood, Who } from '../cast';
import type { Fidget } from './performer';

/** 每個家人坐著無聊時會做的事 */
const IDLE: Partial<Record<Who, readonly Fidget[]>> = {
  uncle: ['tableScratch', 'tableLook', 'tableYawn', 'tableThink'],
  grandma: ['tableLook', 'tableFace', 'tableEase', 'tableThink'],
  cousin: ['tableHair', 'tableLook', 'tableFace', 'tableEase'],
};
/** 心情一變，身體跟著反應 */
const REACTIONS: Record<Mood, readonly Fidget[]> = {
  laugh: ['tableLaugh', 'tableClap', 'tableCheer'],
  surprise: ['tableShrug'],
  worry: ['tableThink', 'tableNervous', 'tableFace'],
  angry: ['tableAngry'],
  calm: [],
};
/** 隔幾秒動一下：最少，和最多再加多少 */
const REST = { least: 5, more: 9 } as const;
/** 剛做完反應，至少隔多久才再做，不然像抽筋 */
const COOL = 2.5;

interface State {
  readonly mood: Mood;
  readonly talking: boolean;
  readonly busy: boolean;
}

/** 坐在牌桌邊什麼時候要做什麼小動作 */
export class Habits {
  private wait: number;
  private cool = 0;
  private mood: Mood = 'calm';
  private talking = false;
  private last: Fidget | null = null;

  constructor(
    private readonly who: Who,
    private readonly random: () => number,
  ) {
    this.wait = REST.least * random();
  }

  /** 這一刻要開始做的動作；不用做就是 null */
  update(dt: number, { mood, talking, busy }: State): Fidget | null {
    const moved = mood !== this.mood;
    const spoke = talking && !this.talking;
    this.mood = mood;
    this.talking = talking;
    this.cool = Math.max(0, this.cool - dt);
    if (!busy) this.wait -= dt;
    if (moved && this.cool === 0 && REACTIONS[mood].length > 0) return this.start(REACTIONS[mood]);
    if (busy) return null;
    if (spoke) return this.start(['tableTalk']);
    return this.wait > 0 ? null : this.start(IDLE[this.who] ?? []);
  }

  /** 挑一個，不要連續兩次一樣 */
  private start(choices: readonly Fidget[]): Fidget | null {
    const fresh = choices.filter((name) => name !== this.last);
    const pool = fresh.length > 0 ? fresh : choices;
    this.last = pool[Math.floor(this.random() * pool.length)] ?? null;
    this.wait = REST.least + REST.more * this.random();
    this.cool = COOL;
    return this.last;
  }
}
