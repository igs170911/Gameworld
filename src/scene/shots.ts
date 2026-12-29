import * as THREE from 'three';
import type { Flight, Hit, Look } from './ballistics';
import { along, trace } from './ballistics';
import { FALL, Splash } from './splash';

/** 石頭：飛多快、往下掉多快 */
const STONE = { pace: 260, gravity: 60 } as const;
/** 水柱：噴多快、隔幾秒算一次、一次幾滴、散多開 */
const JET = { pace: 95, every: 0.045, drops: 14, spread: 1.8 } as const;
/** 畫拋物線用幾個點、隔幾秒一點 */
const DOTS = { count: 26, every: 0.055 } as const;

export type Ammo = 'stone' | 'water';
export interface Impact extends Hit {
  readonly ammo: Ammo;
  /** 打過來的方向 */
  readonly heading: number;
}
interface Pending extends Impact {
  readonly flight: Flight;
  readonly mesh: THREE.Mesh | null;
  age: number;
}

/** 丟出去會走的路：一排點，最後一圈是落點 */
class Arc {
  readonly group = new THREE.Group();
  private readonly dots: readonly THREE.Mesh[];
  private readonly ring: THREE.Mesh;

  constructor() {
    const paint = new THREE.MeshBasicMaterial({
      ...{ color: '#ffd873', transparent: true, opacity: 0.85, depthWrite: false, fog: false },
    });
    const ball = new THREE.SphereGeometry(0.16, 8, 6);
    this.dots = Array.from({ length: DOTS.count }, (_, i) => {
      const dot = new THREE.Mesh(ball, paint);
      // 越遠的點越大，看起來才不會不見
      dot.scale.setScalar(1 + i * 0.09);
      return dot;
    });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 8, 28), paint);
    this.ring.rotation.x = Math.PI / 2;
    this.group.add(...this.dots, this.ring);
    this.group.visible = false;
  }

  show(flight: Flight | null, hit: Hit | null): void {
    this.group.visible = flight !== null;
    if (!flight) return;
    this.dots.forEach((dot, i) => {
      const t = (i + 1.5) * DOTS.every;
      dot.visible = t < (hit?.after ?? Infinity);
      dot.position.copy(along(flight, t));
    });
    this.ring.visible = hit !== null;
    if (hit) {
      this.ring.position.copy(hit.point).y += 0.12;
      this.ring.scale.setScalar(1 + hit.after);
    }
  }
}

/** 飛在空中的石頭和水 */
export class Shots {
  readonly group = new THREE.Group();
  /** 打到了 */
  onHit: (impact: Impact) => void = () => undefined;
  readonly arc = new Arc();
  private readonly clock = { time: { value: 0 }, dusk: { value: 0 } };
  private readonly splash = new Splash(this.clock);
  private readonly flying = new Set<Pending>();
  private readonly pebble = new THREE.IcosahedronGeometry(0.17, 1);
  private readonly grey = new THREE.MeshBasicMaterial({ color: '#8d8a84' });
  private wait = 0;

  constructor(private readonly look: Look) {
    this.group.add(this.splash.mesh, this.arc.group);
  }

  /** 天色暗，水花也暗 */
  dim(dusk: number): void {
    this.clock.dusk.value = dusk;
  }

  stone(from: THREE.Vector3, toward: THREE.Vector3): void {
    const speed = toward.clone().multiplyScalar(STONE.pace);
    const mesh = new THREE.Mesh(this.pebble, this.grey);
    mesh.position.copy(from);
    this.group.add(mesh);
    this.launch({ from, speed, gravity: STONE.gravity }, 'stone', mesh);
  }

  /** 按著就一直噴；回傳這一格有沒有噴出來 */
  spray(from: THREE.Vector3, speed: THREE.Vector3, dt: number): boolean {
    this.wait -= dt;
    if (this.wait > 0) return false;
    this.wait = JET.every;
    const flight = { from, speed, gravity: FALL };
    const after = this.launch(flight, 'water', null);
    for (let i = 0; i < JET.drops; i++) {
      const off = new THREE.Vector3().randomDirection().multiplyScalar(JET.spread);
      const delay = (i / JET.drops) * JET.every;
      this.splash.fly(from, speed.clone().add(off), after * (0.94 + Math.random() * 0.1), delay);
    }
    return true;
  }

  static get jet(): { readonly pace: number; readonly gravity: number } {
    return { pace: JET.pace, gravity: FALL };
  }

  /** 換地圖、坐下來，還在飛的就不算了 */
  clear(): void {
    for (const { mesh } of this.flying) mesh?.removeFromParent();
    this.flying.clear();
    this.arc.show(null, null);
  }

  update(dt: number): void {
    this.clock.time.value += dt;
    for (const shot of this.flying) {
      shot.age += dt;
      shot.mesh?.position.copy(along(shot.flight, Math.min(shot.age, shot.after)));
      if (shot.age < shot.after) continue;
      this.flying.delete(shot);
      shot.mesh?.removeFromParent();
      if (shot.part === '') continue;
      if (shot.ammo === 'water') this.splash.burst(shot.point, 3, 9, 0.4);
      this.onHit(shot);
    }
  }

  /** 先算好會打到什麼；回傳飛幾秒 */
  private launch(flight: Flight, ammo: Ammo, mesh: THREE.Mesh | null): number {
    const { speed } = flight;
    const hit = trace(flight, this.look) ?? { part: '', point: flight.from, after: 1.2 };
    const heading = Math.atan2(speed.x, speed.z);
    this.flying.add({ ...hit, ammo, heading, flight, mesh, age: 0 });
    return hit.after;
  }
}
