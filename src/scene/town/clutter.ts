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
  ['cone', -7.6, -5.9],
  ['cone', 3.6, 6.2],
  ['cone', -3.4, 6.3],
  ['cone', 14.6, 6.2],
  ['cone', 32, -6.4],
  ['cone', 71.2, 6.3],
  ['cone', 251, -6.4],
  ['cone', 262, -6.6],
  ['stool', 13.4, 8.4],
  ['stool', 14.1, 8.9],
  ['stool', 232, 7],
  ['stool', 253, -7.2],
  ['bottle', 13.8, 8.1],
  ['bottle', 14.3, 8.3],
  ['bottle', 14, 8.6],
  ['bottle', 253.5, -7],
  ['crate', 15.4, 8.8],
  ['crate', 254.4, -7.4],
  ['carton', 16.4, 9.2],
  ['carton', 62, -8.8],
  ['tyre', 57.2, -7.6],
  ['tyre', 66.6, -7.5],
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
