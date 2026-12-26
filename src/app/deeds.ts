import type { Seat } from '../rules/types';
import type { Gesture } from '../scene/player/performer';
import type { Stage } from '../scene/stage';
import { find } from '../ui/dom';
import type { Sound } from '../ui/sound';
import { someone, speak } from './chatter';
import type { Family } from './family';
import type { Move } from './mischief';
import { attempt } from './mischief';
import { nameOf } from './narration';
import { ME } from './table';

const FAMILY: readonly Seat[] = [1, 2, 3];
/** 偷過以後大家會提防一陣子 */
const COOL_DOWN = 60_000;
/** 被偷的人過多久才發現 */
const NOTICE = 7000;
const NOTE_TIME = 2600;

/** 站起來以後能做的事：偷、搶、丟、蹲、跳舞 */
export class Deeds {
  private attempts: number[] = [];
  private noteTimer = 0;

  constructor(
    private readonly stage: Stage,
    private readonly sound: Sound,
    readonly family: Family,
    private readonly settle: (move: Move) => void,
  ) {
    stage.me.onHit = (seat) => {
      this.sound.make('thud');
      this.family.tell([speak(seat, 'hit', Math.random)]);
    };
    stage.me.onStep = (loud) => {
      this.sound.step(loud);
    };
  }

  /** 把手上的橘子丟出去；說了要丟誰就瞄準他 */
  toss(seat?: Seat): void {
    if (this.stage.me.throw(seat)) this.sound.make('whoosh');
  }

  /** 伸手拿這個人面前的瓜子 */
  steal(seat: Seat): void {
    const { me } = this.stage;
    const crouched = me.posture === 'crouch';
    if (!me.perform('reach')) return;
    const outcome = attempt(
      { behind: this.stage.behind(seat), crouched, heat: this.heat() },
      Math.random,
    );
    this.sound.make('grab');
    if (outcome.caught) this.pay(seat, outcome.seeds);
    else this.pocket(seat, outcome.seeds);
  }

  /** 把桌上那盤瓜子抓一把走：每個人都看得到 */
  grab(): void {
    if (!this.stage.me.perform('reach')) return;
    const { caught, seeds } = attempt(
      { behind: false, crouched: false, heat: this.heat() },
      Math.random,
    );
    this.sound.make('grab');
    const witness = someone(Math.random);
    if (caught) {
      this.pay(witness, seeds);
      return;
    }
    const share = Math.ceil(seeds / 2);
    for (const seat of FAMILY) this.settle({ from: seat, to: ME, seeds: share });
    this.show(`搶了就跑！抓到 ${share * FAMILY.length} 顆瓜子`);
    this.family.tell([speak(witness, 'robbed', Math.random)]);
  }

  /** 跳舞、揮手這些，家人會有反應 */
  perform(gesture: Gesture): void {
    if (!this.stage.me.perform(gesture)) return;
    if (gesture !== 'drink') this.family.chat([speak(someone(Math.random), 'show', Math.random)]);
  }

  /** 寫一行字，過一下就消失 */
  show(text: string): void {
    const note = find('note');
    note.textContent = text;
    note.hidden = false;
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => {
      note.hidden = true;
    }, NOTE_TIME);
  }

  private heat(): number {
    const now = performance.now();
    this.attempts = this.attempts.filter((at) => now - at < COOL_DOWN);
    this.attempts.push(now);
    return this.attempts.length - 1;
  }

  private pay(seat: Seat, seeds: number): void {
    this.settle({ from: ME, to: seat, seeds });
    this.show(`被${nameOf(seat)}抓到，賠 ${seeds} 顆瓜子`);
    this.stage.feel(seat, 'worry');
    this.family.tell([speak(seat, 'caught', Math.random)]);
  }

  private pocket(seat: Seat, seeds: number): void {
    this.settle({ from: seat, to: ME, seeds });
    this.show(`偷到${nameOf(seat)} ${seeds} 顆瓜子，沒人發現`);
    window.setTimeout(() => {
      this.family.chat([speak(seat, 'robbed', Math.random)]);
    }, NOTICE);
  }
}
