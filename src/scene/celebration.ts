import * as THREE from 'three';
import { MUSTARD, RED } from '../art/palette';
import { ROOM } from './room';
import { Sculpt } from './sculpt';

const COINS = 90;
const SPARKS = 60;
const BURSTS = ['#ffd45e', '#ff7a6b', '#8fe0c0', '#ffb3d9'] as const;

interface Piece {
  readonly position: THREE.Vector3;
  readonly speed: THREE.Vector3;
  spin: number;
}

/** 胡牌時從天上撒金幣和紅包 */
export class Confetti {
  readonly group = new THREE.Group();
  private readonly pieces: Piece[] = [];
  private readonly meshes: THREE.InstancedMesh[];
  private life = 0;

  constructor() {
    const coin = new Sculpt().tube([0.2, 0.2, 0.05], MUSTARD, { at: [0, 0, 0] }).mesh('glossy');
    const packet = new Sculpt()
      .box([0.42, 0.7, 0.03], RED, { at: [0, 0, 0] })
      .box([0.16, 0.16, 0.04], MUSTARD, { at: [0, 0.05, 0], turn: [0, 0, 0.78] })
      .mesh();
    this.meshes = [coin, packet].map(
      (m) => new THREE.InstancedMesh(m.geometry, m.material, COINS / 2),
    );
    for (const mesh of this.meshes) mesh.frustumCulled = false;
    this.group.add(...this.meshes);
    this.group.visible = false;
  }

  start(): void {
    this.life = 4.5;
    this.group.visible = true;
    this.pieces.length = 0;
    for (let i = 0; i < COINS; i++) {
      const x = (Math.random() - 0.5) * 9;
      const z = (Math.random() - 0.5) * 8;
      this.pieces.push({
        position: new THREE.Vector3(x, 6 + Math.random() * 9, z),
        speed: new THREE.Vector3(0, -2 - Math.random() * 2, 0),
        spin: Math.random() * 6,
      });
    }
  }

  update(dt: number): void {
    if (this.life <= 0) return;
    this.life -= dt;
    this.group.visible = this.life > 0;
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    this.pieces.forEach((piece, i) => {
      piece.speed.y -= dt * 3;
      piece.position.addScaledVector(piece.speed, dt);
      piece.spin += dt * 5;
      if (piece.position.y < 0.08) piece.position.y = 0.08;
      else rotation.setFromEuler(new THREE.Euler(piece.spin, piece.spin * 0.7, 0));
      if (piece.position.y === 0.08) rotation.setFromEuler(new THREE.Euler(0, piece.spin, 0));
      matrix.compose(piece.position, rotation, new THREE.Vector3(1, 1, 1));
      this.meshes[i % 2]?.setMatrixAt(Math.floor(i / 2), matrix);
    });
    for (const mesh of this.meshes) mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 窗外的煙火 */
export class Fireworks {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly directions: THREE.Vector2[];
  private age = 0;
  private count = 0;

  constructor() {
    this.directions = Array.from({ length: SPARKS }, (_, i) => {
      const ring = 0.4 + (i % 3) * 0.3;
      return new THREE.Vector2(Math.cos(i * 2.4) * ring, Math.sin(i * 2.4) * ring);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    const material = new THREE.PointsMaterial({ size: 0.13, transparent: true, depthWrite: false });
    this.points = new THREE.Points(geometry, material);
    this.points.position.set(0, 3.9, ROOM.back + 0.26);
    this.points.frustumCulled = false;
  }

  update(dt: number): void {
    this.age += dt;
    if (this.age > 2.2) {
      this.age = 0;
      this.count++;
      this.points.position.x = Math.sin(this.count * 2.1) * 1.4;
      this.points.material.color.set(BURSTS[this.count % BURSTS.length] ?? MUSTARD);
    }
    const spread = 1.15 * (1 - Math.exp(-this.age * 3));
    const position = this.points.geometry.getAttribute('position');
    this.directions.forEach((d, i) => {
      position.setXYZ(i, d.x * spread, d.y * spread - this.age * this.age * 0.12, 0);
    });
    position.needsUpdate = true;
    this.points.material.opacity = Math.max(0, 1 - this.age / 1.7);
  }
}
