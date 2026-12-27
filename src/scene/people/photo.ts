import * as THREE from 'three';
import type { Actor, Spot3 } from '../cast';

/** 表情圖由左到右、由上到下的順序；前面幾個是心情，後面兩個是講話的嘴型 */
type Look = 'laugh' | 'surprise' | 'worry' | 'blink' | 'talk' | 'wide';

/** 一張寫實的半身照：從坐著的你看過去的樣子，位置都是整張圖的 0 到 1，左上角是原點 */
export interface Portrait {
  readonly body: string;
  /** 同一張，只是脫掉外套 */
  readonly light: string;
  /** 只有臉的表情圖，三欄兩列 */
  readonly faces: string;
  /** 寬除以高 */
  readonly aspect: number;
  /** 臉在哪：左、上、寬、高 */
  readonly face: readonly [number, number, number, number];
  /** 下巴到頭頂多高 */
  readonly head: number;
  /** 脖子，頭從這裡輕輕晃 */
  readonly neck: readonly [number, number];
  /** 兩手中間 */
  readonly hands: readonly [number, number];
}

/** 頭有多高 */
const HEAD = 2.3;
/** 兩手握著牌的地方：離桌子中心多遠、多高。比牌再後面一點點，牌才會蓋在手上 */
const GRIP = { radius: 3.98, height: 0.62 } as const;
/** 左右兩家往外坐一點，三個人才不會擠在一起 */
const ELBOW_ROOM = 0.55;
/** 圖跟 3D 的人交換要多快 */
const FADE = 7;

const vertexShader = `
varying vec2 vPlace;
void main() {
  vPlace = vec2(uv.x, 1.0 - uv.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = `
varying vec2 vPlace;
uniform sampler2D body;
uniform sampler2D light;
uniform float bare;
uniform sampler2D faces;
uniform vec4 face;
uniform vec2 neck;
uniform float aspect;
uniform float sway;
uniform float breath;
uniform float shown;
uniform float lamp;
uniform vec3 moods;
uniform vec3 mouths;

vec3 look(float i, vec2 at) {
  vec2 cell = vec2(mod(i, 3.0), 1.0 - floor(i / 3.0));
  return texture2D(faces, (cell + vec2(at.x, 1.0 - at.y)) / vec2(3.0, 2.0)).rgb;
}

void main() {
  vec2 at = vPlace;
  // 胸口跟著呼吸起伏，手放在桌上不動
  float chest = smoothstep(1.0, 0.55, at.y);
  at.y += breath * chest;
  // 頭繞著脖子輕輕晃，越上面動越多
  float up = smoothstep(0.02, -0.12, at.y - neck.y);
  vec2 from = (at - neck) * vec2(aspect, 1.0);
  float turn = sway * up;
  from = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * from;
  at = neck + from / vec2(aspect, 1.0);

  vec2 flipped = vec2(at.x, 1.0 - at.y);
  vec4 coat = texture2D(body, flipped);
  vec4 thin = texture2D(light, flipped);
  vec4 color = mix(coat, thin, bare);
  if (color.a * shown < 0.004) discard;
  vec2 inside = (at - face.xy) / face.zw;
  if (all(greaterThan(inside, vec2(0.0))) && all(lessThan(inside, vec2(1.0)))) {
    vec2 rim = smoothstep(vec2(0.0), vec2(0.12), inside) * smoothstep(vec2(1.0), vec2(0.88), inside);
    // 表情圖都穿著外套拍，脫掉以後領子那一塊不要用
    float collar = bare * smoothstep(0.012, 0.05, distance(coat.rgb, thin.rgb)) * smoothstep(0.7, 0.8, inside.y);
    float edge = rim.x * rim.y * (1.0 - collar);
    float calm = max(0.0, 1.0 - moods.x - moods.y - moods.z);
    vec3 mood = color.rgb * calm + look(0.0, inside) * moods.x
      + look(1.0, inside) * moods.y + look(2.0, inside) * moods.z;
    // 上半臉管眼睛，下半臉管嘴巴
    float low = smoothstep(0.5, 0.62, inside.y);
    vec3 eyes = mix(mood, look(3.0, inside), mouths.x);
    vec3 speech = mood * max(0.0, 1.0 - mouths.y - mouths.z)
      + look(4.0, inside) * mouths.y + look(5.0, inside) * mouths.z;
    color.rgb = mix(color.rgb, mix(eyes, speech, low), edge);
  }
  // 照片是在白光下拍的，換成客廳吊燈的黃光：靠近燈的那一邊亮，身體下面暗
  float near = mix(0.78, 1.08, clamp(lamp * (at.x - 0.5) + 0.5, 0.0, 1.0));
  float fall = mix(1.04, 0.8, smoothstep(0.25, 0.8, at.y));
  color.rgb = pow(color.rgb, vec3(1.12)) * vec3(1.04, 0.8, 0.56) * near * fall;
  gl_FragColor = vec4(color.rgb, color.a * shown);
  #include <colorspace_fragment>
}`;

async function load(url: string): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** 把心情換成每張表情圖用多少 */
export function blend({ shapes }: Pick<Actor, 'shapes'>): Record<Look, number> {
  const { laugh, surprise, worry, angry, blink, aa, oh, ee } = shapes;
  const wide = Math.min(1, aa * 1.5);
  return {
    ...{ laugh, surprise, blink, wide },
    worry: Math.min(1, worry + angry),
    talk: Math.min(1 - wide, oh + ee),
  };
}

/** 手對準他的牌，頭跟 3D 的人一樣大。眼睛的位置固定，所以圖正對著眼睛就好 */
export function placeOf(
  { aspect, hands, head }: Portrait,
  home: Spot3,
  eye: THREE.Vector3,
): { at: THREE.Vector3; size: readonly [number, number] } {
  const { x, y, z } = home;
  const reach = GRIP.radius / Math.hypot(x, z);
  const grip = new THREE.Vector3(x * reach, GRIP.height, z * reach);
  const toward = grip.clone().sub(eye);
  const high = ((HEAD / head) * toward.length()) / eye.distanceTo(new THREE.Vector3(x, y, z));
  const across = new THREE.Vector3().crossVectors(toward, THREE.Object3D.DEFAULT_UP).normalize();
  const above = new THREE.Vector3().crossVectors(across, toward).normalize();
  const at = grip
    .addScaledVector(across, (0.5 - hands[0]) * high * aspect + Math.sign(x) * ELBOW_ROOM)
    .addScaledVector(above, (hands[1] - 0.5) * high);
  return { at, size: [high * aspect, high] };
}

interface Wanted {
  /** 要不要換成照片 */
  readonly shown: boolean;
  readonly coated: boolean;
}

/** 坐在牌桌邊的寫實照片。你坐著的時候眼睛不會移動，看起來就是真人；站起來就換回 3D 的人 */
export class Photo {
  private readonly material: THREE.ShaderMaterial;
  private shown = 0;
  private bare = 0;

  private constructor(
    readonly mesh: THREE.Mesh,
    material: THREE.ShaderMaterial,
    private readonly beat: number,
    private readonly centre: THREE.Vector3,
  ) {
    this.material = material;
  }

  static async open(portrait: Portrait, { home, seat }: Actor, eye: THREE.Vector3): Promise<Photo> {
    const urls = [portrait.body, portrait.light, portrait.faces];
    const [body, light, faces] = await Promise.all(urls.map(load));
    const { aspect, face, neck } = portrait;
    const material = new THREE.ShaderMaterial({
      ...{ vertexShader, fragmentShader, transparent: true, toneMapped: false },
      uniforms: {
        ...{ body: { value: body }, light: { value: light }, bare: { value: 0 } },
        ...{ faces: { value: faces }, aspect: { value: aspect } },
        face: { value: new THREE.Vector4(...face) },
        neck: { value: new THREE.Vector2(...neck) },
        ...{ sway: { value: 0 }, breath: { value: 0 }, shown: { value: 0 } },
        lamp: { value: -Math.sign(home.x) * 1.2 },
        ...{ moods: { value: new THREE.Vector3() }, mouths: { value: new THREE.Vector3() } },
      },
    });
    const { at, size } = placeOf(portrait, home, eye);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    mesh.position.copy(at);
    mesh.lookAt(eye);
    mesh.updateMatrixWorld();
    const [left, top, wide, high] = face;
    const middle = new THREE.Vector3(
      (left + wide / 2 - 0.5) * size[0],
      (0.5 - top - high / 2) * size[1],
      0,
    );
    return new Photo(mesh, material, seat, mesh.localToWorld(middle));
  }

  /** 臉在世界的哪裡 */
  get face(): THREE.Vector3 {
    return this.centre;
  }

  /** 完全換成照片了，3D 的人可以不用畫 */
  get covering(): boolean {
    return this.shown > 0.98;
  }

  update(actor: Actor, time: number, dt: number, { shown, coated }: Wanted): void {
    const ease = 1 - Math.exp(-dt * FADE);
    this.shown += ((shown ? 1 : 0) - this.shown) * ease;
    this.bare += ((coated ? 0 : 1) - this.bare) * ease;
    this.mesh.visible = this.shown > 0.01;
    const { laugh, surprise, worry, blink, talk, wide } = blend(actor);
    const beat = time + this.beat * 2.3;
    const busy = Math.max(laugh, talk, wide);
    const set = (name: string, value: number): void => {
      const uniform = this.material.uniforms[name];
      if (uniform) uniform.value = value;
    };
    set('shown', this.shown);
    set('bare', this.bare);
    set('breath', Math.sin(beat * 1.5) * 0.0025);
    set('sway', Math.sin(beat * 0.6) * 0.012 + Math.sin(beat * 2.9) * 0.012 * busy);
    this.mix('moods', laugh, surprise, worry);
    this.mix('mouths', blink, talk, wide);
  }

  private mix(name: string, ...amounts: [number, number, number]): void {
    const value: unknown = this.material.uniforms[name]?.value;
    if (value instanceof THREE.Vector3) value.set(...amounts);
  }
}
