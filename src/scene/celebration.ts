import * as THREE from 'three';
import { MUSTARD, RED } from '../art/palette';

const COINS = 90;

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
    const shapes = [
      { shape: new THREE.CylinderGeometry(0.16, 0.16, 0.03, 24), color: MUSTARD, roughness: 0.25 },
      { shape: new THREE.BoxGeometry(0.36, 0.6, 0.015), color: RED, roughness: 0.6 },
    ];
    this.meshes = shapes.map(({ shape, color, roughness }) => {
      const material = new THREE.MeshStandardMaterial({ color, roughness });
      return new THREE.InstancedMesh(shape, material, COINS / 2);
    });
    for (const mesh of this.meshes) {
      mesh.frustumCulled = false;
      mesh.castShadow = true;
    }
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
