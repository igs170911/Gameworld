import type { Seat } from '../rules/types';
import type { Aim } from '../scene/presence';
import type { Stage, Tap } from '../scene/stage';
import type { Touch } from '../scene/things';
import { thingOf } from '../scene/things';
import { find } from '../ui/dom';
import type { Sound } from '../ui/sound';
import type { TalkChoice } from '../ui/talkMenu';
import { closeTalk, showTalk } from '../ui/talkMenu';
import { someone, speak } from './chatter';
import type { Deeds } from './deeds';
import { nameOf } from './narration';
import type { Talk } from './talk';
import { reactTo, VERBS } from './touches';

const LOOK_EVERY = 12;
const CHAT_CHANCE = 0.35;

/** 站起來走動、坐回位子，還有摸家裡的東西 */
export class Roam {
  walking = false;
  private frame = 0;
  private near: string | null = null;
  /** 正要走過去用的東西 */
  private errand: string | null = null;

  constructor(
    private readonly stage: Stage,
    private readonly sound: Sound,
    private readonly talk: Talk,
    private readonly deeds: Deeds,
  ) {
    find('poke').addEventListener('click', () => {
      if (this.near) this.use(this.near);
    });
    talk.extras = (seat) => (this.walking ? this.extras(seat) : []);
  }

  toggle(): void {
    this.walking = !this.walking;
    this.errand = null;
    this.talk.close();
    this.sound.make('scrape');
    document.body.classList.toggle('roaming', this.walking);
    find('look').textContent = this.walking ? '坐回位子' : '站起來';
    this.stage.me.pose('stand');
    this.stage.me.putBack();
    this.stage.setMode(this.walking ? 'walk' : 'seat');
    this.stage.setHandVisible(!this.walking);
    find('poke').hidden = true;
    if (this.walking && Math.random() < CHAT_CHANCE)
      this.deeds.family.chat([speak(someone(Math.random), 'wandering', Math.random)]);
  }

  /** x 和 y 是 0 到 1 */
  tap(x: number, y: number): void {
    if (!this.walking) {
      this.respond(this.stage.tap(x, y));
      return;
    }
    const aim = this.stage.aim(x, y);
    if (aim) this.head(aim);
  }

  /** 每格畫面叫一次：家人看著你，走到了就動手，旁邊有東西就亮出按鈕 */
  tick(): void {
    this.stage.watch(this.walking);
    this.frame++;
    if (!this.walking || this.frame % LOOK_EVERY !== 0) return;
    if (this.errand && this.stage.me.arrived) this.use(this.errand);
    this.near = this.stage.inReach();
    const label = this.near === null ? null : this.verbFor(this.near);
    const poke = find('poke');
    poke.hidden = label === null || !find('talk').hidden;
    if (label) poke.textContent = label;
    find('moves').hidden = !find('talk').hidden;
    find('throw').hidden = !this.stage.me.holding;
  }

  /** 遠的東西先走過去 */
  private head(aim: Aim): void {
    const useful = thingOf(aim.part) !== null || this.stage.seatOf(aim.part) !== null;
    this.errand = null;
    if (this.stage.me.approach(aim)) this.errand = useful ? aim.part : null;
    else if (useful) this.use(aim.part);
  }

  private use(part: string): void {
    this.errand = null;
    const thing = thingOf(part);
    const choices = thing && this.choicesFor(thing, part);
    if (choices) {
      find('poke').hidden = true;
      showTalk('要做什麼？', choices, { close: closeTalk });
      return;
    }
    if (thing && thing !== 'seat' && thing !== 'sofa') this.stage.me.perform('reach');
    this.respond(this.stage.reach(part));
  }

  /** 走動的時候，對人不只能說話 */
  private extras(seat: Seat): readonly TalkChoice[] {
    const steal = this.option('偷拿瓜子', () => {
      this.deeds.steal(seat);
    });
    if (!this.stage.me.holding) return [steal];
    const toss = this.option('丟橘子', () => {
      this.deeds.toss(seat);
    });
    return [toss, steal];
  }

  /** 有些東西不只一種用法 */
  private choicesFor(thing: Touch['thing'], part: string): readonly TalkChoice[] | null {
    const plain = (label: string): TalkChoice =>
      this.option(label, () => {
        this.stage.me.perform(thing === 'packet' ? 'reach' : 'drink');
        this.respond(this.stage.reach(part));
      });
    if (thing === 'orange')
      return [
        plain('吃一顆'),
        this.option('拿在手上', () => {
          if (this.stage.me.take()) this.deeds.show('拿好了，按「丟」就會丟出去');
        }),
      ];
    if (thing === 'seeds')
      return [
        plain('嗑一顆'),
        this.option('抓一把就跑', () => {
          this.deeds.grab();
        }),
      ];
    if (thing === 'packet')
      return [
        plain('看一看'),
        this.option('偷偷拿走', () => {
          this.deeds.steal(2);
        }),
      ];
    return null;
  }

  private option(label: string, choose: () => void): TalkChoice {
    return {
      label,
      choose: () => {
        closeTalk();
        choose();
      },
    };
  }

  private verbFor(part: string): string | null {
    const seat = this.stage.seatOf(part);
    if (seat !== null) return `找${nameOf(seat)}`;
    const thing = thingOf(part);
    return thing && VERBS[thing];
  }

  private respond(tap: Tap | null): void {
    if (!tap) return;
    this.sound.unlock();
    if (tap.thing === 'person') {
      this.talk.open(tap.seat);
      find('poke').hidden = true;
      if (this.walking) this.stage.face(tap.seat);
    } else if (tap.thing === 'peek') {
      this.deeds.family.tell([speak(someone(Math.random), 'peeking', Math.random)]);
    } else if (tap.thing === 'seat') {
      if (this.walking) this.toggle();
    } else this.react(tap);
  }

  private react(tap: Touch): void {
    this.talk.close();
    const { note, noise } = reactTo(tap, Math.random);
    this.sound.make(noise);
    this.deeds.show(note);
    if (tap.thing !== 'door') return;
    this.sound.hearOutside(tap.on);
    if (tap.on) this.deeds.family.tell([speak(someone(Math.random), 'doorway', Math.random)]);
  }
}
