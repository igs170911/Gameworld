import type { Stage, Tap } from '../scene/stage';
import { find } from '../ui/dom';
import type { Sound } from '../ui/sound';
import { someone, speak } from './chatter';
import type { Family } from './family';
import { reactTo, VERBS } from './touches';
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
  ) {
    find('poke').addEventListener('click', () => {
      if (this.near) this.respond(this.stage.touch(this.near));
    });
  }

  toggle(): void {
    this.walking = !this.walking;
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
    const thing = this.near === null ? null : thingOf(this.near);
    const poke = find('poke');
    poke.hidden = thing === null;
    if (thing) poke.textContent = VERBS[thing];
  }

  private respond(tap: Tap | null): void {
    if (!tap) return;
    this.sound.unlock();
    if (tap.thing === 'person') {
      this.family.chat([speak(tap.seat, 'poked', Math.random)]);
    } else if (tap.thing === 'peek') {
      this.family.tell([speak(someone(Math.random), 'peeking', Math.random)]);
    } else {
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
