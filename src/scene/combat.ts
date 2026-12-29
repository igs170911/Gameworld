import type { Agenda } from '../street/agenda';
import type { Presence } from './presence';
import type { Folk } from './folk';
import type { Fracas } from './fracas';
import { forward, personAhead, thingAhead } from './fists';
import type { Hands } from './hands';
import { ME } from './hands';
import { Guard } from './guard';
import { isBehind } from './nearby';
import type { Gesture } from './people/performer';
import type { Props } from './props/props';
import type { Stock } from './stock';
import type { Spot } from './terrain';

interface Blow {
  readonly gesture: Gesture;
  /** 做到第幾秒打到 */
  readonly at: number;
  readonly power: number;
}
/** 連續按就一招接一招，最後一腳最重 */
const COMBO: readonly [Blow, ...Blow[]] = [
  { gesture: 'jab', at: 0.2, power: 0.8 },
  { gesture: 'punch', at: 0.35, power: 1 },
  { gesture: 'hook', at: 0.4, power: 1 },
  { gesture: 'kick', at: 0.4, power: 1.4 },
  { gesture: 'highKick', at: 0.36, power: 2.6 },
];
const BLOWS: ReadonlySet<Gesture | null> = new Set(COMBO.map(({ gesture }) => gesture));
/** 停手多久就從第一招重來 */
const PAUSE = 1.4;
/** 揮手上的東西，第幾秒打到 */
const SMASH = 0.7;
const FIST_FORCE = 30;
/** 這麼重的打不可能擋下來 */
const HEAVY = 2;
/** 離多遠會撲上去打、撲到離他多近 */
const LUNGE = { far: 14, near: 7.6 } as const;
/** 推出去的那一刻；推到牆上多痛 */
const PUSH = { at: 0.32, slam: 2 } as const;
/** 勒住以後第幾秒往後拖、拖多遠；站在他背後多近 */
const TAKEDOWN = { drag: 1.45, far: 10.5, close: 2.2 } as const;
interface Ring {
  readonly me: Presence;
  readonly folk: readonly Folk[];
  readonly props: Props;
  readonly hands: Hands;
  readonly agenda: Agenda;
  readonly stock: Stock;
  readonly notify: (what: Fracas) => void;
}

/** 進攻：連擊、推人、從背後制伏 */
export class Combat {
  /** 擋、閃、挨打 */
  readonly guard: Guard;
  private step = 0;
  private idle = 0;
  /** 上一招還沒做完就又按了 */
  private queued = false;

  constructor(private readonly ring: Ring) {
    this.guard = new Guard(ring);
  }

  /** 揮拳、踢；手上有東西就拿來砸。在人家背後就直接制伏 */
  attack(): boolean {
    const { me, hands } = this.ring;
    if (BLOWS.has(me.doing)) return (this.queued = true);
    if (hands.held !== null) return this.smash();
    if (this.unaware) return this.takeDown();
    if (this.guard.open) return this.push();
    const blow = COMBO[this.step % COMBO.length] ?? COMBO[0];
    if (!me.perform(blow.gesture)) return false;
    this.step++;
    this.idle = 0;
    this.lunge();
    this.strike(blow.at, blow.power, false);
    return true;
  }

  /** 雙手把面前的人推開 */
  push(): boolean {
    const { me, agenda, folk, notify } = this.ring;
    if (!me.perform('shove')) return false;
    this.guard.close();
    this.lunge();
    agenda.after(PUSH.at, () => {
      notify({ kind: 'whoosh' });
      const person = personAhead(me, folk);
      if (!person) return;
      const slammed = person.shove(me.at);
      notify({ kind: 'shoved', seat: person.actor.seat });
      if (!slammed) return;
      notify({ kind: 'landed', stuff: 'wood', loud: 1 });
      this.hurt(person, PUSH.slam, 'thing');
    });
    return true;
  }

  /** 面前有個背對你、沒防備的人 */
  get unaware(): Folk | null {
    const { me, folk } = this.ring;
    const calm = folk.filter(({ upright, temper: { seated, phase } }) => {
      return upright && (seated || phase === 'leaving' || phase === 'fleeing');
    });
    const person = personAhead(me, calm);
    return person && isBehind(person.actor, me.at) ? person : null;
  }

  /** 從背後勒住，等他沒力了往後放倒 */
  takeDown(): boolean {
    const { me, agenda, notify } = this.ring;
    const person = this.unaware;
    if (!person || !me.perform('choke')) return false;
    const { at, heading } = person;
    const [ux, uz] = [Math.sin(heading), Math.cos(heading)];
    const back = (far: number): Spot => ({ x: at.x - ux * far, z: at.z - uz * far });
    person.choke();
    me.turnTo(at);
    me.slideTo(back(TAKEDOWN.close));
    notify({ kind: 'grabbed', seat: person.actor.seat });
    agenda.after(TAKEDOWN.drag, () => {
      me.turnTo(at);
      me.slideTo(back(TAKEDOWN.far));
    });
    return true;
  }

  hurt(folk: Folk, power: number, by: 'fist' | 'thing'): void {
    const { notify, me } = this.ring;
    const { seat } = folk.actor;
    const move = by === 'fist' && power < HEAVY ? folk.temper.parry(Math.random()) : null;
    if (move) {
      if (move === 'dodging') folk.evade(me.at);
      notify({ kind: move === 'dodging' ? 'whoosh' : 'blocked' });
      return;
    }
    const floored = folk.ready && folk.temper.hurt(power);
    notify({ kind: 'struck', seat, by });
    if (floored) notify({ kind: 'temper', seat, what: 'down' });
  }

  update(dt: number): void {
    this.guard.update(dt);
    this.idle += dt;
    this.makeWay();
    if (this.idle > PAUSE) this.step = 0;
    if (!this.queued || BLOWS.has(this.ring.me.doing)) return;
    this.queued = false;
    this.attack();
  }

  /** 大家都不要走到別人身體裡；勒住人的時候例外 */
  private makeWay(): void {
    const { me, folk } = this.ring;
    const up = folk.filter(({ upright, temper }) => upright && temper.awake);
    up.forEach((one, i) => {
      if (me.doing !== 'choke') me.keepOff(one.at);
      for (const other of up.slice(i + 1)) other.keepOff(one.at);
    });
  }

  private smash(): boolean {
    if (!this.ring.me.perform('throw')) return false;
    this.lunge();
    this.strike(SMASH, 1 + this.ring.hands.mass, true);
    return true;
  }

  private strike(delay: number, power: number, armed: boolean): void {
    this.ring.agenda.after(delay, () => {
      this.ring.notify({ kind: 'whoosh' });
      this.land(power, armed);
    });
  }

  /** 拳頭或手上的東西打出去的那一刻 */
  private land(power: number, armed: boolean): void {
    const { me, hands, folk, stock, props, notify } = this.ring;
    const person = personAhead(me, folk);
    if (person) {
      this.hurt(person, power, armed ? 'thing' : 'fist');
      if (hands.shatter()) notify({ kind: 'broke' });
      return;
    }
    const thing = thingAhead(me, stock.loose());
    if (!thing) {
      const stuff = stock.bump(me, power);
      if (stuff) notify({ kind: 'landed', stuff, loud: 1 });
      return;
    }
    props.push(thing.name, forward(me).multiplyScalar(FIST_FORCE * power), ME);
    notify({ kind: 'landed', stuff: props.specOf(thing.name).stuff, loud: 0.8 });
  }

  /** 差一步打不到就撲上去 */
  private lunge(): void {
    const { me, folk } = this.ring;
    const person = personAhead(me, folk, LUNGE.far);
    if (!person?.upright) return;
    const { at } = person;
    me.turnTo(at);
    const gap = Math.hypot(at.x - me.at.x, at.z - me.at.z);
    if (gap <= LUNGE.near) return;
    const part = LUNGE.near / gap;
    me.slideTo({ x: at.x + (me.at.x - at.x) * part, z: at.z + (me.at.z - at.z) * part });
  }
}
