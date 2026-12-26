import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Triple = readonly [number, number, number];

export interface Place {
  readonly at: Triple;
  readonly turn?: Triple;
  readonly stretch?: Triple;
}

const SHARED = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
  glossy: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05 }),
};

/** 把很多簡單形狀捏成一個物件，最後合成一個 mesh，手機才跑得順 */
export class Sculpt {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: string, place: Place): this {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    part.deleteAttribute('uv');
    const rgb = new THREE.Color(color).toArray();
    const count = part.getAttribute('position').count;
    const colors = new Float32Array(count * 3).map((_, i) => rgb[i % 3] ?? 0);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    part.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...place.at),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(place.turn ?? [0, 0, 0]))),
        new THREE.Vector3(...(place.stretch ?? [1, 1, 1])),
      ),
    );
    this.parts.push(part);
    return this;
  }

  box(size: Triple, color: string, place: Place): this {
    const radius = Math.min(0.08, Math.min(...size) * 0.3);
    return this.add(new RoundedBoxGeometry(...size, 2, radius), color, place);
  }

  /** size 是 [上半徑, 下半徑, 高] */
  tube(size: Triple, color: string, place: Place): this {
    return this.add(new THREE.CylinderGeometry(...size, 28), color, place);
  }

  ball(radius: number, color: string, place: Place): this {
    return this.add(new THREE.SphereGeometry(radius, 22, 16), color, place);
  }

  /** size 是 [環半徑, 管半徑, 弧度] */
  ring(size: Triple, color: string, place: Place): this {
    const [radius, tube, arc] = size;
    return this.add(new THREE.TorusGeometry(radius, tube, 8, 28, arc), color, place);
  }

  /** 旋轉成形，例如茶壺和盤子；profile 是 [半徑, 高度] 的列表 */
  lathe(profile: readonly (readonly [number, number])[], color: string, place: Place): this {
    const points = profile.map(([x, y]) => new THREE.Vector2(x, y));
    return this.add(new THREE.LatheGeometry(points, 28), color, place);
  }

  /** 兩點之間的圓棍，做椅腳、手臂、貓尾巴 */
  rod(from: Triple, to: Triple, radius: number, color: string): this {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const geometry = new THREE.CapsuleGeometry(radius, a.distanceTo(b), 5, 10);
    const direction = b.clone().sub(a).normalize();
    const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    geometry.applyQuaternion(spin);
    const middle = a.add(b).multiplyScalar(0.5);
    return this.add(geometry, color, { at: [middle.x, middle.y, middle.z] });
  }

  mesh(finish: keyof typeof SHARED = 'matte'): THREE.Mesh {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), SHARED[finish]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
