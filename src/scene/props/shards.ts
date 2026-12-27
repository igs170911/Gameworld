import * as THREE from 'three';
import { groundAt } from './ground';

const MOST = 160;
const GRAVITY = 60;
const LIFE = 14;

interface Shard {
  readonly at: THREE.Vector3;
  readonly speed: THREE.Vector3;
  readonly turn: THREE.Euler;
  size: number;
  age: number;
}

const around = (): number => Math.random() * 2 - 1;

/** 打破的碎片：一次畫完，舊的會被新的蓋掉 */
export class Shards {
  readonly mesh: THREE.InstancedMesh;
  private readonly shards: Shard[];
  private next = 0;
  private readonly matrix = new THREE.Matrix4();

  constructor() {
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true });
    this.mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.5), material, MOST);
    this.mesh.frustumCulled = false;
    this.shards = Array.from({ length: MOST }, () => ({
      at: new THREE.Vector3(),
      speed: new THREE.Vector3(),
      turn: new THREE.Euler(),
      size: 0,
      age: LIFE,
    }));
    for (let i = 0; i < MOST; i++) this.write(i);
    this.mesh.setColorAt(0, new THREE.Color());
  }

  burst(at: THREE.Vector3, { color, count, force }: Burst): void {
    for (let n = 0; n < count; n++) {
      const shard = this.shards[this.next];
      if (!shard) return;
      shard.at.copy(at);
      shard.speed.set(around(), 0.3 + Math.random(), around()).multiplyScalar(force);
      shard.turn.set(around() * 3, around() * 3, around() * 3);
      shard.size = 0.15 + Math.random() * 0.4;
      shard.age = 0;
      const shade = new THREE.Color(color).multiplyScalar(0.7 + Math.random() * 0.5);
      this.mesh.setColorAt(this.next, shade);
      this.next = (this.next + 1) % MOST;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  clear(): void {
    for (const shard of this.shards) shard.age = Math.max(shard.age, LIFE - 1);
  }

  update(dt: number): void {
    this.shards.forEach((shard, i) => {
      if (shard.age >= LIFE + 1) return;
      shard.age += dt;
      const { at, speed, turn } = shard;
      const moving = speed.lengthSq() > 0;
      if (moving) {
        speed.y -= GRAVITY * dt;
        at.addScaledVector(speed, dt);
        turn.x += speed.z * dt;
        turn.z -= speed.x * dt;
      }
      const ground = groundAt(at, at.y + 0.5) + 0.06;
      if (at.y < ground) {
        at.y = ground;
        if (speed.y < -8) speed.set(speed.x * 0.4, -speed.y * 0.3, speed.z * 0.4);
        else speed.setScalar(0);
      }
      this.write(i);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private write(i: number): void {
    const shard = this.shards[i];
    if (!shard) return;
    const left = Math.min(1, Math.max(0, LIFE + 1 - shard.age));
    const scale = new THREE.Vector3(1, 0.35, 1).multiplyScalar(shard.size * left);
    this.matrix.compose(shard.at, new THREE.Quaternion().setFromEuler(shard.turn), scale);
    this.mesh.setMatrixAt(i, this.matrix);
  }
}

export interface Burst {
  readonly color: string;
  readonly count: number;
  readonly force: number;
}
