import * as THREE from 'three';

interface Halo {
  readonly at: readonly [number, number, number];
  readonly size: number;
  readonly color: string;
  readonly strength: number;
  /** 燭火會跳動 */
  readonly flicker: number;
}

const HALOS: readonly Halo[] = [
  { at: [0, 11.1, -0.2], size: 11, color: '#ffb060', strength: 0.5, flicker: 0.015 },
  { at: [14.1, 4.5, -4.7], size: 4.6, color: '#ff3a18', strength: 0.55, flicker: 0.16 },
  { at: [14.1, 4.5, 3.7], size: 4.6, color: '#ff3a18', strength: 0.55, flicker: 0.16 },
  { at: [-12.5, 14.5, -12], size: 6, color: '#ff2a14', strength: 0.3, flicker: 0.02 },
  { at: [13, 14.5, -12], size: 6, color: '#ff2a14', strength: 0.3, flicker: 0.02 },
];
const DUST = 110;
const BEAM = { top: 11.2, bottom: 0.2, narrow: 2.1, wide: 7.4 } as const;

/** 中間亮、往外淡掉的圓 */
function softDot(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  if (pen) {
    const fade = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(0.18, 'rgb(255 255 255 / 45%)');
    fade.addColorStop(0.5, 'rgb(255 255 255 / 10%)');
    fade.addColorStop(1, 'rgb(255 255 255 / 0%)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

/** 吊燈照下來的光柱：邊緣和下面慢慢淡掉 */
function beam(): THREE.Mesh {
  const height = BEAM.top - BEAM.bottom;
  const shape = new THREE.CylinderGeometry(BEAM.narrow, BEAM.wide, height, 48, 1, true);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
varying float vHeight;
varying vec3 vFacing;
varying vec3 vToEye;
void main() {
  vHeight = uv.y;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vFacing = normal;
  vToEye = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
    fragmentShader: `
varying float vHeight;
varying vec3 vFacing;
varying vec3 vToEye;
void main() {
  float rim = abs(dot(normalize(vFacing), normalize(vToEye)));
  gl_FragColor = vec4(vec3(1.0, 0.66, 0.36) * pow(rim, 2.5) * vHeight * vHeight * 0.11, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(shape, material);
  mesh.position.set(0, BEAM.bottom + height / 2, -0.2);
  return mesh;
}

/** 光線裡的空氣感：燈暈、光柱、飄著的灰塵 */
export class Atmosphere {
  readonly group = new THREE.Group();
  private readonly halos: THREE.Sprite[];
  private readonly dust: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly seeds = Float32Array.from({ length: DUST * 4 }, () => Math.random());

  constructor() {
    const map = softDot();
    const shared = {
      map,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    };
    this.halos = HALOS.map(({ at, size, color, strength }) => {
      const material = new THREE.SpriteMaterial({ ...shared, color, opacity: strength });
      const halo = new THREE.Sprite(material);
      halo.position.set(...at);
      halo.scale.setScalar(size);
      return halo;
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
    this.dust = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ ...shared, color: '#ffcf96', size: 0.12, opacity: 0.5 }),
    );
    this.dust.frustumCulled = false;
    this.group.add(beam(), this.dust, ...this.halos);
  }

  update(time: number): void {
    HALOS.forEach(({ strength, flicker }, i) => {
      const jump = Math.sin(time * 9 + i * 4) * 0.6 + Math.sin(time * 23 + i) * 0.4;
      const halo = this.halos[i];
      if (halo) halo.material.opacity = strength * (1 + jump * flicker);
    });
    const position = this.dust.geometry.getAttribute('position');
    for (let i = 0; i < DUST; i++) {
      const [a = 0, b = 0, c = 0, d = 0] = this.seeds.subarray(i * 4, i * 4 + 4);
      const angle = a * 6.28 + time * 0.05 * (d - 0.5);
      const height = (b + time * 0.006 * (0.5 + d)) % 1;
      const reach = Math.sqrt(c) * (BEAM.wide - (BEAM.wide - BEAM.narrow) * height);
      position.setXYZ(i, Math.cos(angle) * reach, height * BEAM.top, Math.sin(angle) * reach);
    }
    position.needsUpdate = true;
  }
}
