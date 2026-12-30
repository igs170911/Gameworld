import * as THREE from 'three';
import { FLOOR } from './ground';
import type { Lights } from './lamps';
import { LANTERNS } from './lamps';
import type { Weather } from './surface';
import type { Vehicle } from './vehicle';

const vertexShader = `
attribute vec3 shine;
varying vec2 vPlace;
varying vec3 vShine;
void main() {
  vPlace = position.xy * 2.0;
  vShine = shine;
  float size = length(instanceMatrix[0].xyz);
  vec4 at = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  at.xy += position.xy * size;
  // 往前拉一點，才不會被燈罩切一半
  at.z += min(size, 4.0);
  gl_Position = projectionMatrix * at;
}`;

const fragmentShader = `
varying vec2 vPlace;
varying vec3 vShine;
void main() {
  float near = clamp(1.0 - length(vPlace), 0.0, 1.0);
  float bulb = smoothstep(0.9, 0.98, near) * 5.0;
  gl_FragColor = vec4(vShine * (pow(near, 4.0) * 0.55 + bulb), 1.0);
  #include <colorspace_fragment>
}`;

const STREET = [1, 0.62, 0.28] as const;
const FRONT = [0.95, 0.92, 0.8] as const;
const BACK = [0.9, 0.05, 0.03] as const;
const PAPER = [0.8, 0.12, 0.05] as const;
/** 門口、棚子下的小燈泡掛得低，光暈也小 */
const LOW = FLOOR + 30;
/** 一台車四顆燈，最多幾台一起亮 */
const CARS = 12;
/** 最多幾盞路燈的光暈 */
const POSTS = 200;
const ROOM = POSTS + LANTERNS.length + CARS * 4;

/** 雨裡的燈有一圈光暈：路燈，和開著的車的頭燈、尾燈 */
export class Glow {
  readonly mesh: THREE.InstancedMesh;
  private readonly shine = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 3), 3);
  private count = 0;

  constructor(
    private readonly weather: Weather,
    private readonly lights: Lights,
  ) {
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const geometry = new THREE.PlaneGeometry();
    geometry.setAttribute('shine', this.shine);
    this.mesh = new THREE.InstancedMesh(geometry, material, ROOM);
    this.mesh.frustumCulled = false;
  }

  /** 開著的車才亮燈；離你最近的那台會照亮路面 */
  update(vehicles: readonly Vehicle[]): void {
    this.count = 0;
    for (const bulb of this.lights.bulbs.slice(0, POSTS))
      this.put(bulb, bulb.y < LOW ? 13 : 46, STREET);
    for (const lantern of LANTERNS) this.put(lantern, 15, PAPER);
    const mine = ({ ridden }: Vehicle): number => Number(ridden);
    const running = vehicles
      .filter((vehicle) => vehicle.running)
      .sort((a, b) => mine(b) - mine(a))
      .slice(0, CARS);
    for (const vehicle of running) {
      for (const lamp of vehicle.lamps(1)) this.put(lamp, 13, FRONT);
      for (const lamp of vehicle.lamps(-1)) this.put(lamp, 7, BACK);
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = this.shine.needsUpdate = true;
    this.beam(running[0]);
  }

  private beam(vehicle: Vehicle | undefined): void {
    const { beamAt, beamTo } = this.weather;
    if (!vehicle) {
      beamTo.value.set(0, 0, 0);
      return;
    }
    const [left, right] = vehicle.lamps(1);
    if (left) beamAt.value.copy(left).lerp(right ?? left, 0.5);
    const { heading } = vehicle;
    beamTo.value.set(Math.sin(heading), -0.09, Math.cos(heading)).normalize();
  }

  private put(at: THREE.Vector3, size: number, [r, g, b]: readonly [number, number, number]): void {
    this.mesh.setMatrixAt(
      this.count,
      new THREE.Matrix4().makeScale(size, size, size).setPosition(at),
    );
    this.shine.setXYZ(this.count, r, g, b);
    this.count++;
  }
}
