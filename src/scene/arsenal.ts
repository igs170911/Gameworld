import * as THREE from 'three';
import type { Agenda } from '../street/agenda';
import type { Kin, Who } from './cast';
import { forward } from './fists';
import type { Folk } from './folk';
import type { Hands } from './hands';
import { gripOf } from './grip';
import { ME } from './hands';
import type { Home } from './home';
import { PROPS } from './props/catalog';
import { crackers, slipper } from './props/extras';
import type { Props } from './props/props';
import { GRAVITY } from './props/tumble';
import type { Stock } from './stock';

const SLIPPERS = ['slipper1', 'slipper2', 'slipper3', 'slipper4'] as const;
const SLIPPER_SPEED = 34;
const TABLE = { name: 'cloth', reach: 7, force: 34, toss: 9 } as const;
const STOOLS: Readonly<Record<Kin, string>> = {
  uncle: 'stools3',
  grandma: 'stools1',
  cousin: 'stools2',
};
const isKin = (who: Who): who is Kin => who in STOOLS;
const CRACKERS = 'crackers';
const FUSE = { wait: 1.6, bangs: 7, gap: 0.16, reach: 9, force: 30 } as const;

interface World {
  readonly home: Home;
  readonly props: Props;
  readonly hands: Hands;
  readonly agenda: Agenda;
}

/** 屋裡能飛的東西：家具擺設、阿嬤的藍白拖、鞭炮，還有整張桌子 */
export class Arsenal implements Stock {
  onNoise: Stock['onNoise'] = () => undefined;
  private readonly props: Props;
  private readonly hands: Hands;
  private readonly agenda: Agenda;
  private slippers = 0;
  /** 有人坐著的椅子，搬不走 */
  private readonly taken = new Set<string>(Object.values(STOOLS));

  constructor({ home, props, hands, agenda }: World) {
    this.props = props;
    this.hands = hands;
    this.agenda = agenda;
    for (const [name, { parts = [] }] of Object.entries(PROPS)) {
      const mesh = home.thing(name);
      mesh.updateMatrixWorld();
      for (const part of parts) mesh.attach(home.thing(part));
      this.adopt(mesh);
    }
    const table = home.thing(TABLE.name);
    table.updateMatrixWorld();
    table.attach(home.thing('leg'));
    this.adopt(table);
    for (const mesh of [...SLIPPERS.map(slipper), crackers(CRACKERS)]) {
      mesh.visible = false;
      mesh.userData['spare'] = true;
      home.group.add(mesh);
      this.adopt(mesh);
    }
  }

  /** 手上拿的是鞭炮，丟出去之前要點火 */
  get lit(): boolean {
    return this.hands.held === CRACKERS;
  }

  /** 變出一串鞭炮拿在手上 */
  takeCrackers(): boolean {
    if (this.hands.held !== null) return false;
    this.props.putBack(CRACKERS);
    if (!this.hands.take(CRACKERS)) return false;
    this.reveal(CRACKERS);
    return true;
  }

  /** 往四面八方炸開：鞭炮、掀桌 */
  blast(center: THREE.Vector3, reach: number, force: number): void {
    for (const { name, position } of this.loose()) {
      const away = position.clone().sub(center);
      const distance = away.length();
      if (distance > reach || name === CRACKERS) continue;
      away.y = Math.abs(away.y) + 2;
      const push = force * (1.2 - distance / reach);
      this.props.push(name, away.normalize().multiplyScalar(push), ME);
    }
  }

  /** 桌子翻過去，上面的東西全部飛出去 */
  flip(heading: number): void {
    this.blast(new THREE.Vector3(0, -0.5, 0), TABLE.reach, TABLE.force);
    this.props.push(TABLE.name, forward({ heading }, 1.3).multiplyScalar(TABLE.toss), ME);
  }

  /** 藍白拖飛過來；蹲下或翻滾就躲得掉 */
  hurl({ hand, actor }: Folk, head: THREE.Vector3): void {
    const name = SLIPPERS[this.slippers++ % SLIPPERS.length] ?? SLIPPERS[0];
    if (!hand || this.hands.held === name) return;
    this.props.putBack(name);
    const mesh = this.reveal(name);
    if (!mesh) return;
    mesh.position.copy(gripOf(hand));
    const speed = head.clone().sub(mesh.position);
    const time = speed.length() / SLIPPER_SPEED;
    speed.divideScalar(time);
    // 補上飛行途中會往下掉的高度
    speed.y += (GRAVITY * time) / 2;
    this.props.release(name, speed, actor.name);
    this.onNoise('whoosh');
  }

  /** 點火：丟出去以後過一下才炸 */
  light(): void {
    for (let i = 0; i < FUSE.bangs; i++)
      this.agenda.after(FUSE.wait + i * FUSE.gap, () => {
        this.pop(i);
      });
  }

  private pop(turn: number): void {
    const mesh = this.props.mesh(CRACKERS);
    if (!mesh) return;
    this.props.shards.burst(mesh.position, { color: '#ff8a3c', count: 8, force: 20 });
    if (turn === 0) {
      this.blast(mesh.position, FUSE.reach, FUSE.force);
      this.onNoise('bang');
    }
    if (turn < FUSE.bangs - 1) return;
    if (this.hands.held === CRACKERS) this.hands.empty();
    this.props.putBack(CRACKERS);
  }

  /** 沒人拿著、推得動的東西；桌子只有掀桌才會動 */
  loose(): THREE.Mesh[] {
    return this.props.whole().filter(({ name }) => {
      return name !== this.hands.held && name !== TABLE.name && !this.taken.has(name);
    });
  }

  /** 坐下前把椅子擺回來；站起來以後別人就能搬 */
  reserve(who: Who, sitting: boolean): void {
    const stool = isKin(who) ? STOOLS[who] : undefined;
    if (stool === undefined || sitting === this.taken.has(stool)) return;
    if (!sitting) {
      this.taken.delete(stool);
      return;
    }
    if (this.hands.held === stool) this.hands.empty();
    this.props.putBack(stool);
    this.taken.add(stool);
  }

  /** 客廳裡搬不動的東西，踢了也不會怎樣 */
  bump(): null {
    return null;
  }

  occupied(name: string): boolean {
    return this.taken.has(name);
  }

  private adopt(mesh: THREE.Mesh): void {
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.computeBoundingBox();
    this.props.add(mesh);
  }

  private reveal(name: string): THREE.Mesh | null {
    const mesh = this.props.mesh(name) ?? null;
    if (mesh) mesh.visible = true;
    return mesh;
  }
}
