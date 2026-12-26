import * as THREE from 'three';
import facesUrl from './assets/faces.webp';
import roomUrl from './assets/room.webp';
import type { Faces } from './faces';
import { HEAD_SIZE, HEADS } from './faces';
import { EYE, PANORAMA } from './view';

const vertexShader = `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** 先算出這個像素看向幾度，再去環景圖取色；頭的部分換成解析度較高、會動的臉 */
const fragmentShader = `
varying vec3 vDirection;
uniform sampler2D room;
uniform sampler2D faces;
uniform vec2 heads[3];
uniform vec2 headSize;
uniform vec4 region;
uniform float blink[3];
uniform float smile[3];
uniform float time;

vec3 face(int i, vec2 at, vec2 dx, vec2 dy) {
  vec2 cell = vec2(1.0 / 3.0);
  vec2 calm = (vec2(float(i), 2.0) + at) * cell;
  dx *= cell;
  dy *= cell;
  vec3 color = textureGrad(faces, calm, dx, dy).rgb;
  vec3 happy = textureGrad(faces, calm - vec2(0.0, 2.0 * cell.y), dx, dy).rgb;
  vec3 closed = textureGrad(faces, calm - vec2(0.0, cell.y), dx, dy).rgb;
  return mix(mix(color, happy, smile[i]), closed, blink[i]);
}

void main() {
  vec3 d = normalize(vDirection);
  vec2 look = degrees(vec2(atan(d.x, -d.z), asin(d.y)));
  vec2 dx = dFdx(look);
  vec2 dy = dFdy(look);
  // 呼吸：頭和肩膀附近輕輕起伏，離開人就沒有
  for (int i = 0; i < 3; i++) {
    vec2 away = (look - heads[i]) / 6.0;
    float phase = time * 1.3 + float(i) * 2.1;
    look += exp(-dot(away, away)) * vec2(0.16 * sin(phase * 0.43), 0.13 * sin(phase));
  }
  vec3 color = textureGrad(room, (look - region.xy) / region.zw, dx / region.zw, dy / region.zw).rgb;
  for (int i = 0; i < 3; i++) {
    vec2 at = (look - heads[i]) / headSize + 0.5;
    vec2 edge = smoothstep(vec2(0.0), vec2(0.08), at) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - at);
    float weight = edge.x * edge.y;
    if (weight > 0.0) color = mix(color, face(i, at, dx / headSize, dy / headSize), weight);
  }
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

async function picture(url: string): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export interface Pictures {
  readonly room: THREE.Texture;
  readonly faces: THREE.Texture;
}

export async function loadPictures(): Promise<Pictures> {
  const [room, faces] = await Promise.all([picture(roomUrl), picture(facesUrl)]);
  return { room, faces };
}

/** 整間客廳和三個人：事先算好的環景圖，貼在眼睛周圍的球面上 */
export class Panorama {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly time = { value: 0 };

  constructor(pictures: Pictures, faces: Faces) {
    const { lon, low, high } = PANORAMA;
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        room: { value: pictures.room },
        faces: { value: pictures.faces },
        heads: { value: HEADS.map((head) => new THREE.Vector2(head.lon, head.lat)) },
        headSize: { value: new THREE.Vector2(HEAD_SIZE.width, HEAD_SIZE.height) },
        region: { value: new THREE.Vector4(-lon, low, lon * 2, high - low) },
        blink: { value: faces.blink },
        smile: { value: faces.smile },
        time: this.time,
      },
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24), material);
    this.mesh.position.set(...EYE);
    this.mesh.renderOrder = -2;
    this.mesh.frustumCulled = false;
  }

  update(time: number): void {
    this.time.value = time;
  }
}
