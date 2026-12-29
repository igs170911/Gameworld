/** 一個人被惹到以後會怎樣：衝過來打、站遠遠丟拖鞋，還是抱頭躲開 */
export type Nature = 'brave' | 'thrower' | 'timid';
export type Phase =
  | 'seated'
  | 'rising'
  | 'chasing'
  | 'striking'
  | 'throwing'
  | 'cowering'
  | 'fleeing'
  | 'reeling'
  | 'blocking'
  | 'dodging'
  | 'staggering'
  | 'choked'
  | 'down'
  | 'waking'
  | 'leaving'
  | 'sitting';

/** 這一刻發生的事，外面要放聲音、扣血 */
export type Outburst = 'strike' | 'throw' | 'down' | 'woke' | 'stood' | 'sat';

export interface Senses {
  /** 離惹事的人多遠 */
  readonly distance: number;
  /** 對方已經倒地或坐回位子，不用再追 */
  readonly over: boolean;
  /** 走回自己位子旁邊了 */
  readonly home: boolean;
}

/** 每個階段多長（秒）；沒列的要等條件 */
const LASTS: Partial<Record<Phase, number>> = {
  rising: 1,
  striking: 0.85,
  throwing: 1.4,
  cowering: 4,
  fleeing: 5,
  reeling: 0.4,
  blocking: 0.45,
  dodging: 0.6,
  staggering: 1,
  choked: 2.35,
  down: 7,
  waking: 2.1,
  sitting: 1.4,
};
/** 出手的動作做到第幾秒才真的打到、放手 */
const IMPACT = { striking: 0.4, throwing: 0.7 } as const;
const REACH = 8.3;
const RANGE = { near: 9.5, far: 24 } as const;
/** 出手之間休息多久 */
const REST = { fist: 0.9, slipper: 1.5 } as const;
const GRUDGE = 16;
const STAMINA: Record<Nature, number> = { brave: 5, thrower: 4, timid: 3 };

/** 追著你打的時候，多常擋得住、躲得開你的拳頭 */
const SKILL: Record<Nature, { readonly block: number; readonly dodge: number }> = {
  brave: { block: 0.28, dodge: 0.1 },
  thrower: { block: 0.12, dodge: 0.2 },
  timid: { block: 0.05, dodge: 0.3 },
};
const HOSTILE: ReadonlySet<Phase> = new Set([
  ...(['chasing', 'striking', 'throwing', 'reeling', 'blocking', 'dodging', 'staggering'] as const),
]);
/** 被推一把多傷 */
const SHOVED = 0.5;

export class Temper {
  phase: Phase = 'seated';
  private time = 0;
  private rest = 0;
  private grudge = 0;
  private stamina: number;
  private provoked = 0;
  private acted = false;

  constructor(readonly nature: Nature) {
    this.stamina = STAMINA[nature];
  }

  get seated(): boolean {
    return this.phase === 'seated';
  }

  /** 正衝著你來 */
  get hostile(): boolean {
    return HOSTILE.has(this.phase);
  }

  /** 站得住，可以被打、被搶 */
  get awake(): boolean {
    return this.phase !== 'down' && this.phase !== 'waking' && this.phase !== 'choked';
  }

  /** 惹到他了 */
  provoke(): void {
    this.provoked++;
    this.grudge = GRUDGE;
    if (this.phase === 'seated') this.enter('rising');
    else if (this.phase === 'leaving' || this.phase === 'sitting') this.enter('chasing');
  }

  /** 挨了一下；回傳有沒有被打倒 */
  hurt(power: number): boolean {
    if (!this.awake) return false;
    const { seated } = this;
    this.stamina -= power;
    this.provoked++;
    this.grudge = GRUDGE;
    if (this.stamina <= 0) this.enter('down');
    else this.enter(seated ? 'rising' : 'reeling');
    return this.phase === 'down';
  }

  /** 看到拳頭過來：擋住、躲開，或來不及。luck 是 0 到 1 */
  parry(luck: number): 'blocking' | 'dodging' | null {
    if (this.phase !== 'chasing') return null;
    const { block, dodge } = SKILL[this.nature];
    if (luck >= block + dodge) return null;
    const move = luck < block ? 'blocking' : 'dodging';
    this.enter(move);
    return move;
  }

  /** 被推一把，往後踉蹌；坐著的就站起來理論 */
  shove(): void {
    const { seated } = this;
    if (this.hurt(SHOVED) || seated) return;
    if (this.awake) this.enter('staggering');
  }

  /** 拳頭被你擋下來，愣一下 */
  stun(): void {
    if (this.awake) this.enter('reeling');
  }

  /** 被人從背後勒住，過一下就昏過去 */
  choke(): void {
    if (this.awake) this.enter('choked');
  }

  /** 被恐嚇：先舉手投降 */
  threaten(): void {
    if (this.awake) this.enter('cowering');
  }

  update(dt: number, senses: Senses): Outburst | null {
    this.time += dt;
    this.rest -= dt;
    this.grudge -= dt;
    const lasts = LASTS[this.phase];
    if (lasts !== undefined) return this.time < lasts ? this.midway() : this.finish(senses);
    if (this.phase === 'chasing') this.hunt(senses);
    else if (this.phase === 'leaving' && senses.home) this.enter('sitting');
    return null;
  }

  /** 真的打出去的那一刻 */
  private midway(): Outburst | null {
    const { phase } = this;
    if (phase !== 'striking' && phase !== 'throwing') return null;
    if (this.acted || this.time < IMPACT[phase]) return null;
    this.acted = true;
    return phase === 'striking' ? 'strike' : 'throw';
  }

  private finish({ over }: Senses): Outburst | null {
    const { phase } = this;
    if (phase === 'sitting') return this.settle();
    if (phase === 'down') {
      this.enter('waking');
      return 'woke';
    }
    if (phase === 'choked') {
      this.enter('down');
      return 'down';
    }
    if (phase === 'cowering' || phase === 'fleeing') this.enter('leaving');
    else if (phase === 'waking') {
      this.stamina = STAMINA[this.nature];
      this.enter(over || this.nature === 'timid' ? 'leaving' : 'chasing');
    } else this.fightOrFlee();
    return phase === 'rising' ? 'stood' : null;
  }

  /** 坐下來就不氣了 */
  private settle(): Outburst {
    this.provoked = 0;
    this.stamina = STAMINA[this.nature];
    this.enter('seated');
    return 'sat';
  }

  /** 膽小的人被惹第三次才會還手 */
  private fightOrFlee(): void {
    this.enter(this.nature === 'timid' && this.provoked < 3 ? 'fleeing' : 'chasing');
  }

  private hunt({ distance, over }: Senses): void {
    if (over || this.grudge <= 0) {
      this.enter('leaving');
      return;
    }
    if (this.rest > 0) return;
    if (distance < REACH) this.swing('striking', REST.fist);
    else if (this.nature === 'thrower' && distance > RANGE.near && distance < RANGE.far)
      this.swing('throwing', REST.slipper);
  }

  private swing(phase: 'striking' | 'throwing', rest: number): void {
    this.enter(phase);
    this.rest = rest + (LASTS[phase] ?? 0);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.time = 0;
    this.acted = false;
  }
}
