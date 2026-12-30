import * as THREE from 'three';
import type { Fighter } from '../fists';
import type { Spot } from '../terrain';
import type { Model } from './model';
import { fetchModel } from './model';
import { underside } from './underside';
import type { Coat } from './paint';
import { paint } from './paint';
import type { RideKind } from './rides';
import { PARKED } from './rides';
import { besideRoad } from './road';
import type { Weather } from './surface';
import { Vehicle } from './vehicle';

/** 模型和貼圖，檔名就是車子的種類 */
const MODELS = import.meta.glob<string>('./assets/rides/*.glb', {
  eager: true,
  import: 'default',
  query: '?inline',
});
const SKINS = import.meta.glob<string>('./assets/rides/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});
/** 腳踢得到多遠 */
const KICK = 6;

async function fetchRide(kind: RideKind): Promise<Model> {
  const [file, skin] = [MODELS[`./assets/rides/${kind}.glb`], SKINS[`./assets/rides/${kind}.webp`]];
  if (file === undefined || skin === undefined) throw new Error(`沒有 ${kind} 的模型`);
  return fetchModel(file, skin);
}

interface World {
  readonly group: THREE.Group;
  readonly weather: Weather;
  readonly shadeAt: (at: Spot) => number;
}

/** 街上所有的車 */
export class Garage {
  readonly vehicles: Vehicle[] = [];
  private readonly models = new Map<RideKind, Model>();
  private readonly paints = new Map<Vehicle, THREE.ShaderMaterial>();

  constructor(private readonly world: World) {}

  /** 模型都載好，照位置停好 */
  async open(): Promise<void> {
    const kinds = [...new Set(PARKED.map(({ kind }) => kind))];
    await Promise.all(
      kinds.map(async (kind) => {
        this.models.set(kind, await fetchRide(kind));
      }),
    );
    for (const { kind, ahead, aside, turn, ...coat } of PARKED) {
      const { x, z, along } = besideRoad(ahead, aside);
      this.build(kind, coat).park({ x, z, heading: along + turn });
    }
  }

  build(kind: RideKind, coat: Coat): Vehicle {
    const model = this.models.get(kind);
    if (!model) throw new Error(`${kind} 還沒載好`);
    const material = paint(this.world.weather, model.picture, coat);
    const mesh = new THREE.Mesh(model.geometry, material);
    mesh.castShadow = true;
    const body = new THREE.Group();
    const count = this.vehicles.filter((other) => other.kind === kind).length;
    const vehicle = new Vehicle(`${kind}${count + 1}`, kind, body);
    body.add(mesh, underside(...vehicle.spec.half));
    this.world.group.add(body, vehicle.target);
    this.vehicles.push(vehicle);
    this.paints.set(vehicle, material);
    return vehicle;
  }

  find(name: string): Vehicle | null {
    return this.vehicles.find((vehicle) => vehicle.name === name) ?? null;
  }

  /** 面前踢得到的那台 */
  ahead({ at, heading }: Fighter): Vehicle | null {
    const toe = { x: at.x + Math.sin(heading) * KICK, z: at.z + Math.cos(heading) * KICK };
    return this.vehicles.find((vehicle) => vehicle.covers(toe, 1)) ?? null;
  }

  /** 離這裡最近的一台；太遠就沒有 */
  nearest(at: Spot, reach: number): Vehicle | null {
    return this.vehicles.find((vehicle) => vehicle.covers(at, reach)) ?? null;
  }

  update(dt: number): void {
    for (const vehicle of this.vehicles) {
      vehicle.update(dt);
      const shade = this.paints.get(vehicle)?.uniforms['shade'];
      if (!shade) continue;
      const goal = this.world.shadeAt(vehicle.at);
      const now = typeof shade.value === 'number' ? shade.value : goal;
      shade.value = now + (goal - now) * Math.min(1, dt * 6);
    }
  }
}
