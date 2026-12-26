import type { Stage, Tap } from '../scene/stage';
import { find } from '../ui/dom';
import type { Sound } from '../ui/sound';
import { someone, speak } from './chatter';
import type { Family } from './family';
import type { Talk } from './talk';
import { reactTo, VERBS } from './touches';
import { nameOf } from './narration';
import { thingOf } from '../scene/things';

const NOTE_TIME = 2200;
const LOOK_EVERY = 12;
const CHAT_CHANCE = 0.35;

/** 站起來走動、坐回位子，還有摸家裡的東西 */
export class Roam {
  walking = false;
  private noteTimer = 0;
  private frame = 0;
  private near: string | null = null;

  constructor(
    private readonly stage: Stage,
    private readonly sound: Sound,
    private readonly family: Family,
    private readonly talk: Talk,
  ) {
    find('poke').addEventListener('click', () => {
      if (this.near) this.respond(this.stage.reach(this.near));
    });
  }

  toggle(): void {
    this.walking = !this.walking;
    this.talk.close();
    this.sound.make('scrape');
    document.body.classList.toggle('roaming', this.walking);
    find('look').textContent = this.walking ? '坐回位子' : '站起來';
    this.stage.setMode(this.walking ? 'walk' : 'seat');
    this.stage.setHandVisible(!this.walking);
    find('poke').hidden = true;
    if (this.walking && Math.random() < CHAT_CHANCE)
      this.family.chat([speak(someone(Math.random), 'wandering', Math.random)]);
  }

  /** x 和 y 是 0 到 1 */
  tap(x: number, y: number): void {
    this.respond(this.stage.tap(x, y, this.walking));
  }

  /** 每格畫面叫一次：家人看著你，正前方有東西就亮出按鈕 */
  tick(): void {
    this.stage.watch(this.walking);
    this.frame++;
    if (!this.walking || this.frame % LOOK_EVERY !== 0) return;
    this.near = this.stage.inReach();
    const label = this.near === null ? null : this.verbFor(this.near);
    const poke = find('poke');
    poke.hidden = label === null || !find('talk').hidden;
    if (label) poke.textContent = label;
  }

  private verbFor(part: string): string | null {
    const seat = this.stage.seatOf(part);
    if (seat !== null) return `跟${nameOf(seat)}說話`;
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
      this.family.tell([speak(someone(Math.random), 'peeking', Math.random)]);
    } else if (tap.thing === 'seat') {
      if (this.walking) this.toggle();
    } else {
      this.talk.close();
      const { note, noise } = reactTo(tap, Math.random);
      this.sound.make(noise);
      this.show(note);
      if (tap.thing === 'door') this.sound.hearOutside(tap.on);
      if (tap.thing === 'door' && tap.on)
        this.family.tell([speak(someone(Math.random), 'doorway', Math.random)]);
    }
  }

  private show(text: string): void {
    const note = find('note');
    note.textContent = text;
    note.hidden = false;
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => {
      note.hidden = true;
    }, NOTE_TIME);
  }
}
