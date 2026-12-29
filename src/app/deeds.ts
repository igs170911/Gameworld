import type { Seat } from '../rules/types';
import type { Gesture } from '../scene/people/performer';
import { showNote } from '../ui/note';
import type { Brawl, World } from './brawl';
import { someone, speak } from './chatter';
import { attempt } from './mischief';
import { nameOf } from './narration';
import { ME } from './table';

const FAMILY: readonly Seat[] = [1, 2, 3];
/** 偷過以後大家會提防一陣子 */
const COOL_DOWN = 60_000;
/** 被偷的人過多久才發現 */
const NOTICE = 7000;
/** 揮手多近的人看得到、多久後揮回來、停下來幾秒 */
const HAIL = { near: 90, delay: 700, wait: 3 } as const;

interface Mischief extends World {
  readonly brawl: Brawl;
}

/** 站起來以後能做的事：偷瓜子、抓一把就跑、跳舞 */
export class Deeds {
  private attempts: number[] = [];

  constructor(private readonly world: Mischief) {
    const { stage, sound } = world;
    stage.me.onStep = (loud) => {
      sound.step(loud);
    };
    stage.me.onLand = () => {
      sound.make('land');
    };
  }

  /** 伸手拿這個人面前的瓜子 */
  steal(seat: Seat): void {
    const { me } = this.world.stage;
    const crouched = me.posture === 'crouch';
    if (!me.perform('reach')) return;
    const outcome = attempt(
      { behind: this.world.stage.behind(seat), crouched, heat: this.heat() },
      Math.random,
    );
    this.world.sound.make('grab');
    if (outcome.caught) this.pay(seat, outcome.seeds);
    else this.pocket(seat, outcome.seeds);
  }

  /** 把桌上那盤瓜子抓一把走：每個人都看得到 */
  grab(): void {
    if (!this.world.stage.me.perform('reach')) return;
    const { caught, seeds } = attempt(
      { behind: false, crouched: false, heat: this.heat() },
      Math.random,
    );
    this.world.sound.make('grab');
    const witness = someone(Math.random);
    if (caught) {
      this.pay(witness, seeds);
      return;
    }
    const share = Math.ceil(seeds / 2);
    for (const seat of FAMILY) this.world.settle({ from: seat, to: ME, seeds: share });
    this.world.brawl.commit('steal');
    showNote(`搶了就跑！抓到 ${share * FAMILY.length} 顆瓜子`);
    this.world.family.tell([speak(witness, 'robbed', Math.random)]);
  }

  /** 跳舞、揮手這些，家人會有反應 */
  perform(gesture: Gesture): void {
    if (!this.world.stage.me.perform(gesture)) return;
    if (gesture === 'wave') this.greet();
    if (gesture !== 'drink')
      this.world.family.chat([speak(someone(Math.random), 'show', Math.random)]);
  }

  /** 跟附近的人揮手，他會揮回來 */
  private greet(): void {
    const { me, scuffle } = this.world.stage;
    if (!this.world.stage.outing.out) return;
    for (const folk of scuffle.folk) {
      if (Math.hypot(folk.at.x - me.at.x, folk.at.z - me.at.z) > HAIL.near) continue;
      window.setTimeout(() => {
        folk.attend(HAIL.wait);
        folk.gesture('wave');
      }, HAIL.delay);
    }
  }

  private heat(): number {
    const now = performance.now();
    this.attempts = this.attempts.filter((at) => now - at < COOL_DOWN);
    this.attempts.push(now);
    return this.attempts.length - 1;
  }

  private pay(seat: Seat, seeds: number): void {
    this.world.settle({ from: ME, to: seat, seeds });
    this.world.brawl.commit('steal');
    showNote(`被${nameOf(seat)}抓到，賠 ${seeds} 顆瓜子`);
    this.world.stage.feel(seat, 'worry');
    this.world.family.tell([speak(seat, 'caught', Math.random)]);
  }

  private pocket(seat: Seat, seeds: number): void {
    this.world.settle({ from: seat, to: ME, seeds });
    showNote(`偷到${nameOf(seat)} ${seeds} 顆瓜子，沒人發現`);
    window.setTimeout(() => {
      this.world.family.chat([speak(seat, 'robbed', Math.random)]);
    }, NOTICE);
  }
}
