import * as THREE from 'three';
import type { Seat } from '../rules/types';
import type { Agenda } from '../street/agenda';
import type { Outburst } from '../street/temper';
import { forward, personAhead, thingAhead, underfoot } from './fists';
import type { Actor } from './cast';
import type { Folk } from './folk';
import type { Hands } from './hands';
import { ME } from './hands';
import type { Figure } from './people/figure';
import type { Gesture } from './people/performer';
import type { Presence } from './presence';
import type { Stuff } from './props/catalog';
import type { Mishap, Props, Target } from './props/props';
import type { Stock } from './stock';
import type { Spot } from './terrain';

/** 打架時發生的事；聲音、台詞、扣血都由外面決定 */
export type Fracas =
  | { readonly kind: 'broke' | 'whoosh' | 'bang' | 'alarm' | 'honk' | 'crash' | 'pass' | 'hurt' }
  | { readonly kind: 'landed'; readonly stuff: Stuff; readonly loud: number }
  | { readonly kind: 'struck'; readonly seat: Seat; readonly by: 'fist' | 'thing' }
  | { readonly kind: 'temper'; readonly seat: Seat; readonly what: Outburst };

/** 一台正在開的車：多快、往哪、壓到哪裡 */
interface Plough {
  readonly heading: number;
  readonly speed: number;
  readonly covers: (spot: Spot) => boolean;
}

const COMBO: readonly { readonly gesture: Gesture; readonly at: number; readonly power: number }[] =
  [
    { gesture: 'punch', at: 0.35, power: 1 },
    { gesture: 'hook', at: 0.4, power: 1 },
    { gesture: 'kick', at: 0.4, power: 1.6 },
  ];
/** 丟的動作做到第幾秒放手；揮東西打到的那一刻也是 */
const RELEASE = 0.7;
const FIST_FORCE = 30;
const THROW = { ahead: 42, up: 12 } as const;
const STRETCH = 4.4;
/** 跑過去踢到東西多大力、隔多久才再踢 */
const SHOVE = { force: 1.1, rest: 0.4 } as const;

/** 一個地方的人和東西 */
interface Crew {
  readonly me: Presence;
  readonly folk: readonly Folk[];
  readonly props: Props;
  readonly hands: Hands;
  readonly agenda: Agenda;
  readonly stock: Stock;
  /** 下載這個人的身體 */
  readonly recruit: (who: Folk) => Promise<Figure>;
}

/** 打打鬧鬧：拿、丟、打，還有別人怎麼還手。客廳和街上各有一個 */
export class Scuffle {
  /** 發生事情就通知 */
  onFracas: (what: Fracas) => void = () => undefined;
  /** 你坐回位子或倒下了，家人就不追 */
  over = true;
  readonly group = new THREE.Group();
  readonly folk: readonly Folk[];
  readonly actors: readonly Actor[];
  readonly hands: Hands;
  readonly stock: Stock;
  private readonly me: Presence;
  private readonly props: Props;
  private readonly agenda: Agenda;
  private readonly recruit: Crew['recruit'];
  private combo = 0;
  private kicked = 0;

  constructor({ me, folk, props, hands, agenda, stock, recruit }: Crew) {
    this.me = me;
    this.folk = folk;
    this.actors = folk.map(({ actor }) => actor);
    this.props = props;
    this.hands = hands;
    this.agenda = agenda;
    this.stock = stock;
    this.recruit = recruit;
    stock.onNoise = (what) => {
      this.onFracas({ kind: what });
    };
    this.group.add(props.shards.mesh);
  }

  /** 大家的身體下載好、站到自己的位置 */
  async gather(): Promise<void> {
    await Promise.all(
      this.folk.map(async (folk) => {
        const figure = await this.recruit(folk);
        this.group.add(figure.group);
        folk.join(figure);
      }),
    );
  }

  person(seat: Seat): Folk | null {
    return this.folk.find(({ actor }) => actor.seat === seat) ?? null;
  }

  /** 輕輕放下 */
  drop(): void {
    this.hands.letGo(forward(this.me, 0).multiplyScalar(6));
  }

  /** 往鏡頭看的方向丟；說了要丟誰就瞄準他 */
  throw(seat?: Seat): boolean {
    if (this.hands.held === null || !this.me.perform('throw')) return false;
    const toward = this.aimAt(seat);
    this.me.turnTo({ x: this.me.at.x + toward.x, z: this.me.at.z + toward.z });
    this.agenda.after(RELEASE, () => {
      if (this.stock.lit) this.stock.light?.();
      const speed = toward.clone().setY(0).normalize().multiplyScalar(THROW.ahead);
      this.hands.letGo(speed.setY(THROW.up + toward.y * THROW.ahead));
      this.onFracas({ kind: 'whoosh' });
    });
    return true;
  }

  /** 揮拳、踢；手上有東西就拿來砸 */
  attack(): boolean {
    const swing = COMBO[this.combo % COMBO.length];
    if (!swing) return false;
    const armed = this.hands.held !== null;
    if (!this.me.perform(armed ? 'throw' : swing.gesture)) return false;
    this.combo++;
    this.agenda.after(armed ? RELEASE : swing.at, () => {
      this.onFracas({ kind: 'whoosh' });
      this.land(armed ? 1 + this.hands.mass : swing.power, armed);
    });
    return true;
  }

  /** 全部收回原位：坐下來打牌、換地方的時候 */
  tidy(): void {
    this.hands.empty();
    this.props.tidy();
  }

  update(dt: number, time: number): void {
    this.agenda.update(dt);
    this.hands.update();
    this.shove(dt);
    for (const mishap of this.props.update(dt, this.targets())) this.report(mishap);
    for (const folk of this.folk) {
      const what = folk.update(dt, time, { at: this.me.at, over: this.over });
      const { phase } = folk.temper;
      this.stock.reserve?.(folk.actor.name, phase === 'seated' || phase === 'sitting');
      if (what) this.respond(folk, what);
    }
  }

  private targets(): Target[] {
    const { over, me } = this;
    const people = this.folk.filter(({ temper }) => temper.awake);
    const heads = people.map(({ actor }) => ({ name: actor.name, at: actor.whereabouts }));
    const dodging = me.doing === 'roll' || me.posture === 'crouch';
    return over || dodging ? heads : [...heads, { name: ME, at: me.head }];
  }

  private aimAt(seat?: Seat): THREE.Vector3 {
    const spot = seat === undefined ? null : this.person(seat)?.actor.whereabouts;
    if (!spot) return this.me.gaze;
    return new THREE.Vector3(spot.x - this.me.at.x, 0, spot.z - this.me.at.z).normalize();
  }

  /** 拳頭或手上的東西打出去的那一刻 */
  private land(power: number, armed: boolean): void {
    const { me, hands } = this;
    const person = personAhead(me, this.folk);
    if (person) {
      this.hurt(person, power, armed ? 'thing' : 'fist');
      if (hands.shatter()) this.onFracas({ kind: 'broke' });
      return;
    }
    const thing = thingAhead(me, this.stock.loose());
    if (!thing) {
      const stuff = this.stock.bump(me, power);
      if (stuff) this.onFracas({ kind: 'landed', stuff, loud: 1 });
      return;
    }
    this.props.push(thing.name, forward(me).multiplyScalar(FIST_FORCE * power), ME);
    this.onFracas({ kind: 'landed', stuff: this.props.specOf(thing.name).stuff, loud: 0.8 });
  }

  /** 跑過去撞到三角錐、椅子，會被踢開 */
  private shove(dt: number): void {
    const { me } = this;
    this.kicked -= dt;
    const thing = this.kicked > 0 || me.riding ? null : underfoot(me, this.stock.loose());
    if (!thing) return;
    this.kicked = SHOVE.rest;
    this.props.push(thing.name, forward(me, 0.25).multiplyScalar(me.speed * SHOVE.force), ME);
    this.onFracas({ kind: 'landed', stuff: this.props.specOf(thing.name).stuff, loud: 0.5 });
  }

  /** 車子開過去，壓到的東西都撞飛 */
  plough({ heading, speed, covers }: Plough): void {
    for (const { name, position } of this.stock.loose())
      if (covers(position))
        this.props.push(name, forward({ heading }, 0.5).multiplyScalar(speed), ME);
  }

  hurt(folk: Folk, power: number, by: 'fist' | 'thing'): void {
    const { seat } = folk.actor;
    const floored = folk.ready && folk.temper.hurt(power);
    this.onFracas({ kind: 'struck', seat, by });
    if (floored) this.onFracas({ kind: 'temper', seat, what: 'down' });
  }

  private report(mishap: Mishap): void {
    if (mishap.kind === 'broke') this.onFracas({ kind: 'broke' });
    else if (mishap.kind === 'landed') this.onFracas(mishap);
    else if (mishap.target === ME) this.onFracas({ kind: 'hurt' });
    else {
      const folk = this.folk.find(({ actor }) => actor.name === mishap.target);
      if (folk) this.hurt(folk, mishap.mass, 'thing');
    }
  }

  /** 家人出手了 */
  private respond(folk: Folk, what: Outburst): void {
    const { me } = this;
    if (what === 'throw') this.stock.hurl?.(folk, me.head);
    else if (what === 'strike') {
      const near = Math.hypot(me.at.x - folk.at.x, me.at.z - folk.at.z) < STRETCH;
      this.onFracas({ kind: near && me.doing !== 'roll' && !this.over ? 'hurt' : 'whoosh' });
    }
    this.onFracas({ kind: 'temper', seat: folk.actor.seat, what });
  }
}
