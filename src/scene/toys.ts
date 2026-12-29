import * as THREE from 'three';
import { Fireworks } from './celebration';
import type { Home } from './home';
import type { Motion, Movable } from './motions';
import { MOTIONS, swell } from './motions';
import { Television } from './television';
import type { Touch } from './things';
import { thingOf } from './things';

interface Playing {
  readonly mesh: THREE.Mesh;
  readonly seconds: number;
  readonly motion: Motion;
  readonly home: THREE.Matrix4;
  time: number;
}

const FAN_AXIS = new THREE.Vector3(-0.581, 0, -0.814);
const UP = new THREE.Vector3(0, 1, 0);
/** 門的絞鍊離門中心多遠、開多大；以後要通到別的地方就從這扇門接 */
const DOOR = { hinge: 4.3, angle: -1.45 } as const;
/** 有好幾個的東西，動被點到的那個；其他整組一起動 */
const EACH: ReadonlySet<Movable> = new Set([
  'lantern',
  'couplet',
  'plant',
  'frames',
  'pillow',
  'altar',
]);

const isMovable = (thing: Touch['thing']): thing is Movable => thing in MOTIONS;

/** 客廳裡每樣能摸的東西 */
export class Toys {
  readonly fireworks = new Fireworks();
  private readonly tv: Television;
  private readonly playing = new Map<THREE.Mesh, Playing>();
  private fanOn = true;
  private fanSpeed = 0;
  private doorOpen = false;
  private readonly doorHome: THREE.Vector3;
  private doorAngle = 0;
  private eaten = 0;

  constructor(private readonly home: Home) {
    this.tv = new Television(home.thing('screen'), home.picture('show'));
    this.doorHome = home.thing('door').position.clone();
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
    if (thing === 'door') {
      this.doorOpen = !this.doorOpen;
      return { thing, on: this.doorOpen };
    }
    if (thing === 'house') return null;
    if (thing === 'orange') this.eatOrange(eye);
    else if (thing === 'window') this.fireworks.start();
    else if (isMovable(thing)) this.wiggle(thing, part);
    return { thing };
  }

  update(time: number, dt: number): void {
    this.tv.update(time, dt);
    this.fireworks.update(dt);
    this.fanSpeed += ((this.fanOn ? 16 : 0) - this.fanSpeed) * (1 - Math.exp(-dt * 0.9));
    this.home.thing('blades').rotateOnAxis(FAN_AXIS, this.fanSpeed * dt);
    this.swingDoor(dt);
    for (const [mesh, play] of this.playing) {
      play.time += dt;
      const progress = Math.min(1, play.time / play.seconds);
      play.home.decompose(mesh.position, mesh.quaternion, mesh.scale);
      if (progress < 1) play.motion(progress, mesh);
      else this.playing.delete(mesh);
    }
  }

  private swingDoor(dt: number): void {
    const goal = this.doorOpen ? DOOR.angle : 0;
    this.doorAngle += (goal - this.doorAngle) * (1 - Math.exp(-dt * 2.6));
    const door = this.home.thing('door');
    const { hinge } = DOOR;
    door.rotation.y = this.doorAngle;
    door.position.copy(this.doorHome);
    door.position.x += hinge * (1 - Math.cos(this.doorAngle));
    door.position.z += hinge * Math.sin(this.doorAngle);
  }

  private wiggle(thing: Movable, part: string): void {
    const { seconds, motion } = MOTIONS[thing];
    this.play(EACH.has(thing) ? part : thing, seconds, motion);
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
