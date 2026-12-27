import * as THREE from 'three';
import type { Fighter } from '../fists';
import { openModel } from '../people/open';
import type { Spot } from '../terrain';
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

interface Model {
  readonly geometry: THREE.BufferGeometry;
  readonly picture: THREE.Texture;
}

const isMesh = (node: THREE.Object3D): node is THREE.Mesh => node instanceof THREE.Mesh;

/** 檔案裡的座標是壓縮過的整數，先還原成原本的大小 */
function unpack({ geometry, matrixWorld }: THREE.Mesh): THREE.BufferGeometry {
  for (const name of ['position', 'normal']) {
    const packed = geometry.getAttribute(name);
    const plain = new THREE.Float32BufferAttribute(packed.count * 3, 3);
    for (let i = 0; i < packed.count; i++)
      plain.setXYZ(i, packed.getX(i), packed.getY(i), packed.getZ(i));
    geometry.setAttribute(name, plain);
  }
  return geometry.applyMatrix4(matrixWorld);
}

async function fetchModel(kind: RideKind): Promise<Model> {
  const [file, skin] = [MODELS[`./assets/rides/${kind}.glb`], SKINS[`./assets/rides/${kind}.webp`]];
  if (file === undefined || skin === undefined) throw new Error(`沒有 ${kind} 的模型`);
  const [{ scene }, picture] = await Promise.all([
    openModel(file),
    new THREE.TextureLoader().loadAsync(skin),
  ]);
  picture.flipY = false;
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  // 有些模型的貼圖座標超出 0 到 1，要接著重複
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  const meshes: THREE.Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (isMesh(node)) meshes.push(node);
  });
  const [mesh] = meshes;
  if (!mesh) throw new Error(`${kind} 的模型是空的`);
  return { geometry: unpack(mesh), picture };
}

/** 車底的影子：貼著地、邊緣糊糊的 */
function underside(long: number, wide: number): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
    vertexShader: `
varying vec2 vPlace;
void main() {
  vPlace = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
varying vec2 vPlace;
void main() {
  vec2 edge = smoothstep(vec2(1.0), vec2(0.45), abs(vPlace));
  gl_FragColor = vec4(0.01, 0.012, 0.016, edge.x * edge.y * 0.72);
}`,
  });
  const size = [wide * 2.7, long * 2.3] as const;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2), material);
  // 騎樓比馬路高一點，影子放高一些才不會被切掉
  mesh.position.y = 0.3;
  return mesh;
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
        this.models.set(kind, await fetchModel(kind));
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
