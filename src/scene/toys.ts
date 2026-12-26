import * as THREE from 'three';
import { Fireworks } from './celebration';
import type { Home } from './home';
import type { Channel } from './television';
import { Television } from './television';

/** 摸了什麼、變成怎樣；要說什麼、發什麼聲音由外面決定 */
export type Touch =
  | { readonly thing: 'tv'; readonly channel: Channel }
  | { readonly thing: 'fan'; readonly on: boolean }
  | { readonly thing: 'cup'; readonly full: boolean }
  | { readonly thing: PlainThing };
type PlainThing =
  | 'orange'
  | 'pot'
  | 'seeds'
  | 'packet'
  | 'calendar'
  | 'fu'
  | 'couplet'
  | 'window'
  | 'lantern'
  | 'sofa'
  | 'cabinet';

/** 模型零件的名字 → 是哪樣東西 */
const NAMES: Record<string, Touch['thing']> = {
  tv: 'tv',
  screen: 'tv',
  fan: 'fan',
  cage: 'fan',
  blades: 'fan',
  cup1: 'cup',
  cup2: 'cup',
  tea1: 'cup',
  tea2: 'cup',
  orange1: 'orange',
  orange2: 'orange',
  orange3: 'orange',
  orange4: 'orange',
  stalk: 'orange',
  plate: 'orange',
  pot: 'pot',
  seeds: 'seeds',
  dish: 'seeds',
  packet: 'packet',
  calendar: 'calendar',
  fu: 'fu',
  couplet1: 'couplet',
  couplet2: 'couplet',
  window: 'window',
  outside: 'window',
  lantern1: 'lantern',
  lantern2: 'lantern',
  sofa: 'sofa',
  cabinet: 'cabinet',
};
export const thingOf = (part: string): Touch['thing'] | null => NAMES[part] ?? null;

type Motion = (progress: number, mesh: THREE.Mesh) => void;
interface Playing {
  readonly mesh: THREE.Mesh;
  readonly seconds: number;
  readonly motion: Motion;
  readonly home: THREE.Matrix4;
  time: number;
}

const FAN_AXIS = new THREE.Vector3(-0.581, 0, -0.814);
const UP = new THREE.Vector3(0, 1, 0);
const swell = (t: number): number => Math.sin(Math.min(1, t) * Math.PI);
const shake: Motion = (t, mesh) => {
  mesh.position.y += swell(t) * 0.25;
  mesh.rotation.y += Math.sin(t * 26) * 0.12 * (1 - t);
};
const swing: Motion = (t, mesh) => {
  const angle = Math.sin(t * 22) * 0.22 * (1 - t);
  mesh.rotation.z += angle;
  mesh.position.x += Math.sin(angle) * 3;
};
const pour: Motion = (t, mesh) => {
  mesh.position.y += swell(t) * 1.4;
  mesh.position.x += swell(t) * 1.2;
  mesh.rotation.z -= swell(t) * 0.7;
};
const hop: Motion = (t, mesh) => {
  mesh.position.y += swell(t) * 1.2;
  mesh.rotation.y += t * Math.PI * 2;
};
const lift: Motion = (t, mesh) => {
  mesh.rotation.x -= swell(t) * 0.9;
  mesh.position.y += swell(t) * 0.8;
  mesh.position.z += swell(t) * 0.9;
};
const flip: Motion = (t, mesh) => {
  mesh.rotation.z += t * t * (3 - 2 * t) * Math.PI * 2;
};
const rattle: Motion = (t, mesh) => {
  mesh.position.x += Math.sin(t * 60) * 0.05 * (1 - t);
};

type Movable = Exclude<PlainThing, 'orange' | 'window'>;
const MOTIONS: Record<Movable, { readonly seconds: number; readonly motion: Motion }> = {
  pot: { seconds: 1.8, motion: pour },
  seeds: { seconds: 0.5, motion: shake },
  packet: { seconds: 1.1, motion: hop },
  calendar: { seconds: 0.9, motion: lift },
  couplet: { seconds: 0.6, motion: rattle },
  fu: { seconds: 1.2, motion: flip },
  lantern: { seconds: 3, motion: swing },
  cabinet: { seconds: 0.6, motion: rattle },
  sofa: { seconds: 0.4, motion: rattle },
};

/** 客廳裡每樣能摸的東西 */
export class Toys {
  readonly fireworks = new Fireworks();
  private readonly tv: Television;
  private readonly playing = new Map<THREE.Mesh, Playing>();
  private fanOn = true;
  private fanSpeed = 0;
  private eaten = 0;

  constructor(private readonly home: Home) {
    this.tv = new Television(home.thing('screen'));
  }

  /** eye 是玩家眼睛的位置，吃的喝的會飛過來 */
  touch(part: string, eye: THREE.Vector3): Touch | null {
    const thing = thingOf(part);
    if (thing === null) return null;
    if (thing === 'tv') return { thing, channel: this.tv.next() };
    if (thing === 'cup') return { thing, full: this.drink(part, eye) };
    if (thing === 'fan') {
      this.fanOn = !this.fanOn;
      return { thing, on: this.fanOn };
    }
    if (thing === 'orange') this.eatOrange(eye);
    else if (thing === 'window') this.fireworks.start();
    else this.wiggle(thing, part);
    return { thing };
  }

  update(time: number, dt: number): void {
    this.tv.update(time, dt);
    this.fireworks.update(dt);
    this.fanSpeed += ((this.fanOn ? 16 : 0) - this.fanSpeed) * (1 - Math.exp(-dt * 0.9));
    this.home.thing('blades').rotateOnAxis(FAN_AXIS, this.fanSpeed * dt);
    for (const [mesh, play] of this.playing) {
      play.time += dt;
      const progress = Math.min(1, play.time / play.seconds);
      play.home.decompose(mesh.position, mesh.quaternion, mesh.scale);
      if (progress < 1) play.motion(progress, mesh);
      else this.playing.delete(mesh);
    }
  }

  private wiggle(thing: Movable, part: string): void {
    const { seconds, motion } = MOTIONS[thing];
    // 燈籠、春聯有兩個，動被點到的那個；其他整組一起動
    this.play(thing === 'lantern' || thing === 'couplet' ? part : thing, seconds, motion);
    if (thing !== 'pot') return;
    for (const tea of ['tea1', 'tea2']) this.home.thing(tea).visible = true;
  }

  /** 從最上面那顆開始吃，吃完四顆又補滿 */
  private eatOrange(eye: THREE.Vector3): void {
    const names = ['orange4', 'orange3', 'orange2', 'orange1'];
    if (this.eaten === names.length) {
      this.eaten = 0;
      for (const name of [...names, 'stalk']) this.home.thing(name).visible = true;
      return;
    }
    this.home.thing('stalk').visible = false;
    this.fly(names[this.eaten] ?? 'orange1', eye);
    this.eaten++;
  }

  private drink(part: string, eye: THREE.Vector3): boolean {
    const side = part.endsWith('1') ? '1' : '2';
    const tea = this.home.thing(`tea${side}`);
    if (!tea.visible) return false;
    tea.visible = false;
    this.play(`cup${side}`, 1.4, (t, mesh) => {
      mesh.position.lerp(eye.clone().addScaledVector(UP, -1.2), swell(t) * 0.8);
    });
    return true;
  }

  private fly(name: string, eye: THREE.Vector3): void {
    this.play(name, 0.9, (t, mesh) => {
      mesh.position.lerp(eye.clone().addScaledVector(UP, -0.9), t * t * 0.95);
      mesh.position.y += swell(t) * 1.5;
      mesh.rotation.x += t * 5;
      if (t > 0.92) mesh.visible = false;
    });
  }

  private play(name: string, seconds: number, motion: Motion): void {
    const mesh = this.home.thing(name);
    if (this.playing.has(mesh)) return;
    mesh.updateMatrix();
    this.playing.set(mesh, { mesh, seconds, motion, home: mesh.matrix.clone(), time: 0 });
  }
}
