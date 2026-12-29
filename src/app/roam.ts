import type { Aim } from '../scene/afoot';
import type { Stage, Tap } from '../scene/stage';
import { propOf } from '../scene/props/catalog';
import { GATE } from '../scene/sight';
import type { Touch } from '../scene/things';
import { thingOf } from '../scene/things';
import { find } from '../ui/dom';
import { showNote } from '../ui/note';
import type { Sound } from '../ui/sound';
import { choice, closeTalk, showTalk } from '../ui/talkMenu';
import type { Brawl } from './brawl';
import type { Driving } from './driving';
import { someone, speak } from './chatter';
import type { Family } from './family';
import { nameOf } from './narration';
import type { Options } from './options';
import type { Journey } from './journey';
import type { Marksman } from './marksman';
import type { Talk } from './talk';
import { reactTo, VERBS } from './touches';

const LOOK_EVERY = 12;
const LEAPS = { vault: '翻過', climb: '爬上' } as const;
const CHAT_CHANCE = 0.35;

interface World {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly talk: Talk;
  readonly brawl: Brawl;
  readonly options: Options;
  readonly family: Family;
  readonly journey: Journey;
  readonly driving: Driving;
  readonly marksman: Marksman;
}

/** 站起來走動、坐回位子，還有摸家裡的東西 */
export class Roam {
  walking = false;
  private readonly stage: Stage;
  private readonly sound: Sound;
  private readonly talk: Talk;
  private readonly brawl: Brawl;
  private readonly options: Options;
  private readonly family: Family;
  private readonly journey: Journey;
  private readonly driving: Driving;
  private readonly marksman: Marksman;
  private frame = 0;
  private near: string | null = null;
  /** 正要走過去用的東西 */
  private errand: string | null = null;

  constructor({ stage, sound, talk, brawl, options, family, journey, driving, marksman }: World) {
    this.stage = stage;
    this.sound = sound;
    this.talk = talk;
    this.brawl = brawl;
    this.options = options;
    this.family = family;
    this.journey = journey;
    this.driving = driving;
    this.marksman = marksman;
    find('poke').addEventListener('click', () => {
      if (this.driving.on) this.driving.leave();
      else if (this.near) this.use(this.near);
    });
    talk.extras = (seat) => (this.walking ? this.options.forPerson(seat) : []);
  }

  toggle(): void {
    if (this.brawl.busy || this.journey.moving) return;
    this.journey.hurryHome();
    this.walking = !this.walking;
    this.errand = null;
    this.talk.close();
    this.sound.make('scrape');
    document.body.classList.toggle('roaming', this.walking);
    find('look').textContent = this.walking ? '坐回位子' : '站起來';
    this.stage.me.pose('stand');
    this.brawl.begin(this.walking);
    this.stage.setMode(this.walking ? 'walk' : 'seat');
    this.stage.setHandVisible(!this.walking);
    find('poke').hidden = true;
    this.marksman.label();
    if (this.walking && Math.random() < CHAT_CHANCE)
      this.family.chat([speak(someone(Math.random), 'wandering', Math.random)]);
  }

  /** x 和 y 是 0 到 1 */
  tap(x: number, y: number): void {
    if (this.brawl.busy || this.driving.on) return;
    // 瞄準的時候，點畫面就是發射
    if (this.marksman.fire(true)) {
      this.marksman.fire(false);
      return;
    }
    if (!this.walking) {
      this.respond(this.stage.tap(x, y));
      return;
    }
    const aim = this.stage.sight.aim(x, y);
    if (aim) this.head(aim);
  }

  /** 每格畫面叫一次：家人看著你，走到了就動手，旁邊有東西就亮出按鈕 */
  tick(): void {
    this.stage.watch(this.walking);
    this.frame++;
    if (!this.walking || this.frame % LOOK_EVERY !== 0) return;
    if (this.driving.on) {
      this.near = null;
      this.show('下車');
      return;
    }
    if (this.errand && this.stage.me.arrived) this.use(this.errand);
    this.near = this.stage.inReach();
    this.show(this.near === null ? null : this.verbFor(this.near));
    const empty = this.stage.scuffle.hands.held === null;
    find('throw').hidden = find('drop').hidden = empty;
    this.hint();
    this.marksman.label();
  }

  /** 跳的按鈕現在會做什麼、還有多少力氣可以衝 */
  private hint(): void {
    const { me } = this.stage;
    const { obstacle } = me;
    const leap = obstacle === null ? '跳' : LEAPS[obstacle];
    find('jump').textContent = me.posture === 'crouch' ? '翻滾' : leap;
    const dive = me.swim.under ? '浮上' : '潛水';
    find('crouch').textContent = me.swim.on ? dive : '蹲';
    find('hit').textContent = this.stage.scuffle.combat.unaware ? '制伏' : '打';
    find('block').textContent = me.speed > 0 ? '閃' : '擋';
    const dash = find('dash');
    if (me.arrived && me.speed === 0) me.breath.sprinting = false;
    dash.classList.toggle('on', me.breath.sprinting);
    dash.style.setProperty('--breath', `${Math.round(me.breath.left * 100)}%`);
  }

  /** 按鈕上寫什麼；選單開著就先收起來 */
  private show(label: string | null): void {
    const poke = find('poke');
    const menu = !find('talk').hidden;
    poke.hidden = label === null || menu;
    if (label !== null) poke.textContent = label;
    find('moves').hidden = menu;
  }

  /** 遠的東西先走過去 */
  private head(aim: Aim): void {
    const useful = this.stage.sight.useful(aim.part);
    this.errand = null;
    if (this.stage.me.approach(aim)) this.errand = useful ? aim.part : null;
    else if (useful) this.use(aim.part);
  }

  private use(part: string): void {
    this.errand = null;
    if (part === GATE) {
      this.journey.goHome();
      return;
    }
    const thing = thingOf(part);
    const choices = [
      ...this.options.forThing(part, () => {
        this.respond(this.stage.reach(part));
      }),
    ];
    if (thing === 'door')
      choices.unshift(
        choice('出門走走', () => {
          this.journey.goOut();
        }),
      );
    if (choices.length > 1) {
      find('poke').hidden = true;
      showTalk('要做什麼？', choices, { close: closeTalk });
      return;
    }
    if (thing && thing !== 'sofa') this.stage.me.perform('reach');
    this.respond(this.stage.reach(part));
  }

  private verbFor(part: string): string | null {
    if (part === GATE) return '回家';
    const seat = this.stage.sight.seatOf(part);
    if (seat !== null) return `找${nameOf(seat)}`;
    const thing = thingOf(part);
    if (thing) return this.driving.verb(part) ?? VERBS[thing];
    return propOf(part) === null ? null : '拿起來';
  }

  private respond(tap: Tap | null): void {
    if (!tap) return;
    this.sound.unlock();
    if (tap.thing === 'person') {
      this.talk.open(tap.seat);
      find('poke').hidden = true;
      if (this.walking) this.stage.face(tap.seat);
    } else if (tap.thing === 'peek') {
      this.family.tell([speak(someone(Math.random), 'peeking', Math.random)]);
    } else if (tap.thing === 'seat') {
      if (this.walking) this.toggle();
    } else this.react(tap);
  }

  private react(tap: Touch): void {
    this.talk.close();
    const { note, noise } = reactTo(tap, Math.random);
    this.sound.make(noise);
    showNote(note);
    if (tap.thing !== 'door') return;
    this.sound.hearOutside(tap.on);
    if (tap.on) this.family.tell([speak(someone(Math.random), 'doorway', Math.random)]);
  }
}
