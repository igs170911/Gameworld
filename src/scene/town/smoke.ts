import * as THREE from 'three';
import type { Weather } from './surface';

/** 同時飄著幾團 */
const PUFFS = 20;

const vertexShader = `
attribute float order;
uniform float time;
varying vec2 vPlace;
varying float vFade;
varying float vLuck;
void main() {
  float age = fract(time * 0.22 + order);
  float luck = fract(order * 7.31);
  float size = 2.2 + age * 8.5;
  vec3 from = vec3((luck - 0.5) * 6.0, 0.0, (fract(order * 3.7) - 0.5) * 2.4);
  vec3 drift = vec3(sin(age * 5.0 + order * 40.0) * 0.9 - age * 2.5, age * 17.0, sin(age * 3.0 + order * 20.0) * 0.8 + age * 5.0);
  vec4 at = modelViewMatrix * vec4(from + drift, 1.0);
  float spin = order * 50.0 + age * (luck - 0.5) * 3.0;
  at.xy += mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy * size;
  vPlace = position.xy * 2.0;
  vLuck = order * 60.0;
  vFade = smoothstep(0.0, 0.12, age) * pow(1.0 - age, 1.6);
  gl_Position = projectionMatrix * at;
}`;

const fragmentShader = `
uniform float dusk;
varying vec2 vPlace;
varying float vFade;
varying float vLuck;
void main() {
  float far = length(vPlace);
  float lumps = 0.62 + 0.38 * sin(vPlace.x * 5.0 + vPlace.y * 3.0 + vLuck) * sin(vPlace.y * 6.0 - vPlace.x * 2.0 + vLuck);
  float soft = smoothstep(1.0, 0.0, far);
  float thick = soft * soft * lumps * vFade * mix(0.5, 0.42, dusk);
  gl_FragColor = vec4(mix(vec3(0.86, 0.85, 0.83), vec3(0.62, 0.5, 0.4), dusk), thick);
  #include <colorspace_fragment>
}`;

/** 烤爐上面的白煙，位置都在著色器裡算 */
export class Smoke {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly time = { value: 0 };

  constructor({ dusk }: Weather) {
    const geometry = new THREE.PlaneGeometry();
    const order = Float32Array.from({ length: PUFFS }, (_, i) => i / PUFFS);
    geometry.setAttribute('order', new THREE.InstancedBufferAttribute(order, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: { time: this.time, dusk },
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, PUFFS);
    this.mesh.frustumCulled = false;
  }

  update(dt: number): void {
    this.time.value += dt;
  }
}
