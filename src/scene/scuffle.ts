import * as THREE from 'three';
import type { Seat } from '../rules/types';
import { Agenda } from '../street/agenda';
import type { Outburst } from '../street/temper';
import { Arsenal } from './arsenal';
import { forward, personAhead, thingAhead } from './fists';
import { Folk } from './folk';
import { Hands, ME } from './hands';
import type { Home } from './home';
import { Figure } from './people/figure';
import type { Gesture } from './people/performer';
import type { Presence } from './presence';
import type { Stuff } from './props/catalog';
import type { Mishap, Target } from './props/props';
import { Props } from './props/props';

/** 打架時發生的事；聲音、台詞、扣血都由外面決定 */
export type Fracas =
  | { readonly kind: 'broke' | 'whoosh' | 'bang' | 'hurt' }
  | { readonly kind: 'landed'; readonly stuff: Stuff; readonly loud: number }
  | { readonly kind: 'struck'; readonly seat: Seat; readonly by: 'fist' | 'thing' }
  | { readonly kind: 'temper'; readonly seat: Seat; readonly what: Outburst };

const NATURES = { uncle: 'brave', grandma: 'thrower', cousin: 'timid' } as const;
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

/** 家人的檔案；客廳還在載的時候就先下載，不要一個等一個 */
export async function fetchTeam(): Promise<void> {
  await Promise.all([import('./people/model'), import('./people/crowd'), import('./people/moves')]);
}

/** 屋裡的打打鬧鬧：拿、丟、打、放鞭炮，還有家人怎麼還手 */
export class Scuffle {
  /** 發生事情就通知 */
  onFracas: (what: Fracas) => void = () => undefined;
  /** 你坐回位子或倒下了，家人就不追 */
  over = true;
  readonly group = new THREE.Group();
  readonly folk: readonly Folk[];
  readonly hands: Hands;
  private readonly props = new Props();
  private readonly agenda = new Agenda();
  readonly arsenal: Arsenal;
  private readonly light: THREE.Texture;
  private combo = 0;

  constructor(
    home: Home,
    private readonly me: Presence,
  ) {
    this.folk = home.actors.map((actor) => new Folk(actor, NATURES[actor.name]));
    this.light = home.surroundings;
    this.hands = new Hands(this.props, me);
    this.arsenal = new Arsenal({ home, props: this.props, hands: this.hands, agenda: this.agenda });
    this.arsenal.onBang = (what) => {
      this.onFracas({ kind: what });
    };
    this.group.add(this.props.shards.mesh);
    for (const { target } of this.folk) home.group.add(target);
  }

  /** 三個家人進來坐好 */
  async gather(): Promise<void> {
    const [{ loadFigure }, { CROWD }] = await Promise.all([
      import('./people/model'),
      import('./people/crowd'),
    ]);
    await Promise.all(
      this.folk.map(async (folk) => {
        const figure = new Figure(await loadFigure(CROWD[folk.actor.name], this.light));
        this.group.add(figure.group);
        folk.join(figure);
      }),
    );
  }

  /** 有人離開位子，牌局要等他 */
  get someoneUp(): boolean {
    return this.folk.some(({ temper }) => !temper.seated);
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
      if (this.arsenal.lit) this.arsenal.light();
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

  /** 屋裡全部收回原位，坐下來打牌的時候 */
  tidy(): void {
    this.hands.empty();
    this.props.tidy();
  }

  /** 掀桌：往你面對的方向翻過去 */
  flip(): void {
    this.arsenal.flip(forward(this.me, 1.3));
  }

  update(dt: number, time: number): void {
    this.agenda.update(dt);
    this.hands.update();
    for (const mishap of this.props.update(dt, this.targets())) this.report(mishap);
    for (const folk of this.folk) {
      const what = folk.update(dt, time, { at: this.me.at, over: this.over });
      const { phase } = folk.temper;
      this.arsenal.reserve(folk.actor.name, phase === 'seated' || phase === 'sitting');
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
    const things = this.arsenal.loose();
    const thing = thingAhead(me, things);
    if (!thing) return;
    this.props.push(thing.name, forward(me).multiplyScalar(FIST_FORCE * power), ME);
    this.onFracas({ kind: 'landed', stuff: this.props.specOf(thing.name).stuff, loud: 0.8 });
  }

  private hurt(folk: Folk, power: number, by: 'fist' | 'thing'): void {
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
    if (what === 'throw') this.arsenal.hurl(folk, me.head);
    else if (what === 'strike') {
      const near = Math.hypot(me.at.x - folk.at.x, me.at.z - folk.at.z) < STRETCH;
      this.onFracas({ kind: near && me.doing !== 'roll' && !this.over ? 'hurt' : 'whoosh' });
    }
    this.onFracas({ kind: 'temper', seat: folk.actor.seat, what });
  }
}
