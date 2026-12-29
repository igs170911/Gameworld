import * as THREE from 'three';
import type { Weather } from './surface';

/** 同時最多幾滴水 */
const DROPS = 260;
const GRAVITY = 90;

const vertexShader = `
attribute vec3 speed;
attribute vec2 born;
uniform float time;
varying float vLeft;
void main() {
  float age = time - born.x;
  vLeft = clamp(1.0 - age / born.y, 0.0, 1.0) * step(0.0, age);
  vec3 at = position + speed * age - vec3(0.0, ${GRAVITY / 2}.0, 0.0) * age * age;
  vec4 seen = viewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * seen;
  gl_PointSize = vLeft > 0.0 ? clamp(170.0 / -seen.z, 1.2, 9.0) * mix(0.5, 1.0, vLeft) : 0.0;
}`;

const fragmentShader = `
varying float vLeft;
uniform float dusk;
void main() {
  float edge = 1.0 - smoothstep(0.2, 0.5, length(gl_PointCoord - 0.5));
  vec3 color = mix(vec3(0.86, 0.92, 0.94), vec3(0.34, 0.42, 0.55), dusk);
  gl_FragColor = vec4(color, edge * vLeft * 0.75);
  #include <colorspace_fragment>
}`;

interface Burst {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** 水花：一滴一滴噴起來再掉下去，全部在顯示卡上算 */
export class Splash {
  readonly mesh: THREE.Points;
  private readonly place = new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3);
  private readonly speed = new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3);
  private readonly born = new THREE.BufferAttribute(new Float32Array(DROPS * 2).fill(-9), 2);
  private next = 0;

  constructor(private readonly weather: Weather) {
    const { time, dusk } = weather;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.place);
    geometry.setAttribute('speed', this.speed);
    geometry.setAttribute('born', this.born);
    const material = new THREE.ShaderMaterial({
      ...{ vertexShader, fragmentShader, uniforms: { time, dusk } },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new THREE.Points(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** 噴幾滴、噴多高、散多開 */
  burst({ x, y, z }: Burst, count: number, high: number, wide = 1.6): void {
    for (let i = 0; i < count; i++) {
      const [turn, far] = [Math.random() * Math.PI * 2, Math.random()];
      const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
      const [up, out] = [high * (0.35 + 0.65 * Math.random()), high * 0.45 * far];
      this.place.setXYZ(this.next, x + ux * far * wide, y, z + uz * far * wide);
      this.speed.setXYZ(this.next, ux * out, up, uz * out);
      this.born.setXY(this.next, this.weather.time.value, (up * 2) / GRAVITY + 0.12);
      this.next = (this.next + 1) % DROPS;
    }
    for (const attribute of [this.place, this.speed, this.born]) attribute.needsUpdate = true;
  }
}
