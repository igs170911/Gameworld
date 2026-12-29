import * as THREE from 'three';
import { DUSK_UNIFORMS, WET_UNIFORMS } from './dusk';
import type { Weather } from './surface';
import { FINISH } from './surface';

/** 同時最多幾圈漣漪 */
const RINGS = 10;

const vertexShader = `
varying vec3 vWorld;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const fragmentShader = `
varying vec3 vWorld;
uniform vec3 haze;
uniform sampler2D sky;
/** 漣漪：在哪、什麼時候開始、多大力 */
uniform vec4 rings[${RINGS}];
${DUSK_UNIFORMS}
${WET_UNIFORMS}
float swell(vec2 p) {
  return grainy(p * 0.09 + time * vec2(0.32, 0.21)) + 0.5 * grainy(p * 0.27 - time * vec2(0.5, 0.34));
}
vec2 waves(vec2 p) {
  float here = swell(p);
  vec2 slope = vec2(swell(p + vec2(1.0, 0.0)) - here, swell(p + vec2(0.0, 1.0)) - here) * 0.5;
  for (int i = 0; i < ${RINGS}; i++) {
    vec2 off = p - rings[i].xy;
    float far = length(off);
    float age = time - rings[i].z;
    float front = far - age * 20.0;
    slope += off / max(far, 0.1) * sin(front * 0.8) * exp(-abs(front) * 0.22 - age * 1.3) * rings[i].w;
  }
  return slope + ring(p * 0.23, 0.0) * dusk * 0.12;
}
void main() {
  // 遠的浪太細，看起來會變成雜點，慢慢抹平
  vec2 slope = waves(vWorld.xz) / (1.0 + pow(distance(cameraPosition, vWorld) / 420.0, 2.0));
  vec3 upward = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 seer = normalize(cameraPosition - vWorld);
  float slant = 0.03 + 0.97 * pow(1.0 - clamp(dot(upward, seer), 0.0, 1.0), 4.0);
  vec3 bounce = reflect(-seer, upward);
  vec2 up = vec2(atan(bounce.z, bounce.x) / 6.2832 + 0.5, 1.0 - acos(abs(bounce.y)) / 1.5708 * 0.8);
  vec3 seen = textureLod(sky, up, 2.0).rgb;
  if (dusk > 0.5) {
    vec4 spot = mirrorMatrix * vec4(vWorld, 1.0);
    seen = mirrored > 0.5
      ? mirroredAt(spot.xy / spot.w + slope * 0.06, 0.9)
      : GLOOM * 0.8 + streaks(vWorld, bounce);
  }
  // 埤塘的水是混濁的綠色
  vec3 murky = vec3(0.075, 0.105, 0.058);
  murky = mix(murky, murky * (GLOOM * 1.6 + lampsOn(vWorld, upward)), dusk);
  float foam = smoothstep(0.3, 0.75, length(slope)) * mix(0.35, 0.09, dusk);
  vec4 color = vec4(mix(murky, seen, slant) + foam, mix(0.76, 1.0, slant));
  ${FINISH}
  gl_FragColor = color;
  #include <colorspace_fragment>
}`;

/** 一片水：岸線一點一點繞一圈，水面多高 */
export interface Pool {
  readonly shore: readonly { readonly x: number; readonly z: number }[];
  readonly level: number;
}

/** 所有水塘的水面 */
export class Water {
  readonly group = new THREE.Group();
  private readonly rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0));
  private next = 0;

  constructor(
    pools: readonly Pool[],
    private readonly weather: Weather,
  ) {
    const material = new THREE.ShaderMaterial({
      ...{ vertexShader, fragmentShader },
      uniforms: { ...weather, rings: { value: this.rings } },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      // 田裡的水只有薄薄一層，往前拉一點才不會閃
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    for (const { shore, level } of pools) {
      const outline = new THREE.Shape(shore.map(({ x, z }) => new THREE.Vector2(x, -z)));
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2), material);
      mesh.position.y = level;
      mesh.renderOrder = 1;
      this.group.add(mesh);
    }
  }

  /** 從這裡散開一圈 */
  ripple({ x, z }: { readonly x: number; readonly z: number }, strength: number): void {
    this.rings[this.next]?.set(x, z, this.weather.time.value, strength);
    this.next = (this.next + 1) % RINGS;
  }
}
