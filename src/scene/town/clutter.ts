import * as THREE from 'three';
import type { Hands } from '../hands';
import type { Litter } from '../props/catalog';
import type { Props } from '../props/props';
import type { Spot } from '../terrain';
import { FLOOR } from './ground';
import { shapeOf } from './litter';
import { paint } from './paint';
import { besideRoad } from './road';
import type { Weather } from './surface';

/** 路邊擺了什麼：[是什麼, 沿路幾公尺, 離路中線幾公尺] */
const PLACES: readonly (readonly [Litter, number, number])[] = [
  ['cone', -2.7, -4.3],
  ['cone', 1.7, 4.55],
  ['cone', -6.7, 5],
  ['cone', 11.6, 5],
  ['cone', 17.6, 4.95],
  ['cone', 57.6, -7.1],
  ['cone', 66, -6.6],
  ['cone', 67.7, 5],
  ['cone', 74.6, 4.9],
  ['cone', 259.3, -6.2],
  ['stool', 23.6, 18],
  ['stool', 24.3, 18.5],
  ['stool', 28.1, 6.6],
  ['stool', 31.3, 6.9],
  ['stool', 260.4, 7.4],
  ['stool', 253.4, -8.2],
  ['bottle', 23.9, 17.6],
  ['bottle', 24.5, 17.9],
  ['bottle', 24.2, 18.2],
  ['bottle', 253.9, -8],
  ['crate', 25.4, 18.2],
  ['crate', 254.2, -8.6],
  ['carton', 26.4, 18.4],
  ['carton', 64.8, -10.6],
  ['tyre', 58.3, -7.3],
  ['tyre', 65.2, -6.8],
];
/** 隔幾秒看一次腳下有沒有太陽 */
const DIM_EVERY = 0.2;

/** 路邊的三角錐、塑膠椅、飲料籃：跟客廳的東西一樣能拿、能丟、能踢 */
export class Clutter {
  private readonly meshes: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private wait = 0;

  constructor(
    private readonly world: {
      readonly group: THREE.Group;
      readonly props: Props;
      readonly hands: Hands;
      readonly weather: Weather;
      readonly shadeAt: (at: Spot) => number;
    },
  ) {
    const shapes = new Map<Litter, ReturnType<typeof shapeOf>>();
    PLACES.forEach(([kind, ahead, aside], i) => {
      const shape = shapes.get(kind) ?? shapeOf(kind);
      shapes.set(kind, shape);
      this.put(`${kind}${i + 1}`, shape, besideRoad(ahead, aside));
    });
  }

  /** 沒人拿著的 */
  loose(): THREE.Mesh[] {
    const { props, hands } = this.world;
    return props.whole().filter(({ name }) => name !== hands.held);
  }

  /** 滾到哪裡，就照那裡的太陽 */
  update(dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = DIM_EVERY;
    for (const { material, position } of this.meshes)
      material.uniforms['shade'] = { value: this.world.shadeAt(position) };
  }

  private put(name: string, { geometry, high }: ReturnType<typeof shapeOf>, at: Spot): void {
    const { group, props, weather } = this.world;
    const mesh = new THREE.Mesh(geometry, paint(weather));
    mesh.name = name;
    mesh.position.set(at.x, FLOOR + high, at.z);
    // 隨手擺的，不會排得整整齊齊；用位置算，每次來都一樣
    mesh.rotation.y = (at.x * 7 + at.z * 3) % (Math.PI * 2);
    mesh.castShadow = true;
    group.add(mesh);
    props.add(mesh);
    this.meshes.push(mesh);
  }
}
