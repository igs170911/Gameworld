import type { Aim } from '../scene/presence';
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
import { someone, speak } from './chatter';
import type { Family } from './family';
import { nameOf } from './narration';
import type { Options } from './options';
import type { Journey } from './journey';
import type { Talk } from './talk';
import { reactTo, VERBS } from './touches';

const LOOK_EVERY = 12;
const CHAT_CHANCE = 0.35;

interface World {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly talk: Talk;
  readonly brawl: Brawl;
  readonly options: Options;
  readonly family: Family;
  readonly journey: Journey;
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
  private frame = 0;
  private near: string | null = null;
  /** 正要走過去用的東西 */
  private errand: string | null = null;

  constructor({ stage, sound, talk, brawl, options, family, journey }: World) {
    this.stage = stage;
    this.sound = sound;
    this.talk = talk;
    this.brawl = brawl;
    this.options = options;
    this.family = family;
    this.journey = journey;
    find('poke').addEventListener('click', () => {
      if (this.near) this.use(this.near);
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
    if (this.walking && Math.random() < CHAT_CHANCE)
      this.family.chat([speak(someone(Math.random), 'wandering', Math.random)]);
  }

  /** x 和 y 是 0 到 1 */
  tap(x: number, y: number): void {
    if (this.brawl.busy) return;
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
    if (this.errand && this.stage.me.arrived) this.use(this.errand);
    this.near = this.stage.inReach();
    const label = this.near === null ? null : this.verbFor(this.near);
    const poke = find('poke');
    poke.hidden = label === null || !find('talk').hidden;
    if (label) poke.textContent = label;
    find('moves').hidden = !find('talk').hidden;
    const empty = this.stage.scuffle.hands.held === null;
    find('throw').hidden = find('drop').hidden = empty;
    find('jump').textContent = this.stage.me.posture === 'crouch' ? '翻滾' : '跳';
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
    if (thing) return VERBS[thing];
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
