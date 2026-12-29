import * as THREE from 'three';

const vertexShader = `
varying vec2 vPlace;
void main() {
  vPlace = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** 亮的地方挑出來，縮小以後一層一層糊開就是光暈 */
const BRIGHT = `
varying vec2 vPlace;
uniform sampler2D frame;
void main() {
  vec3 color = min(texture2D(frame, vPlace).rgb, vec3(6.0));
  float peak = max(color.r, max(color.g, color.b));
  gl_FragColor = vec4(color * smoothstep(0.45, 1.3, peak), 1.0);
}`;

/** 電影感：光暈、暗部偏青、亮部偏橘、四角暗一點、一點點顆粒 */
const FILM = `
varying vec2 vPlace;
uniform sampler2D frame;
uniform sampler2D glow;
uniform float time;
vec3 film(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec3 color = texture2D(frame, vPlace).rgb;
  vec3 halo = vec3(0.0);
  for (int i = 1; i < 7; i++) halo += textureLod(glow, vPlace, float(i)).rgb;
  color += halo * 0.075;
  color = film(color * 1.35);
  float bright = dot(color, vec3(0.3, 0.59, 0.11));
  color *= mix(vec3(0.86, 1.0, 1.12), vec3(1.06, 1.0, 0.92), smoothstep(0.02, 0.5, bright));
  vec2 corner = vPlace - 0.5;
  color *= 1.0 - dot(corner, corner) * 0.75;
  color += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018 * sqrt(max(bright, 0.0));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

function pass(
  fragmentShader: string,
  uniforms: Record<string, THREE.IUniform>,
): THREE.ShaderMaterial {
  const look = { depthTest: false, depthWrite: false, toneMapped: false };
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...look });
}

/** 先畫到一張很亮也存得下的圖，再沖洗成照片 */
export class Grade {
  private readonly frame = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  private readonly glow = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    depthBuffer: false,
  });
  private readonly bright = pass(BRIGHT, { frame: { value: this.frame.texture } });
  private readonly film = pass(FILM, {
    frame: { value: this.frame.texture },
    glow: { value: this.glow.texture },
    time: { value: 0 },
  });
  private readonly sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bright);
  private readonly eye = new THREE.Camera();
  private readonly size = new THREE.Vector2();

  constructor() {
    this.sheet.frustumCulled = false;
  }

  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    const { x, y } = renderer.getDrawingBufferSize(this.size);
    this.frame.setSize(x, y);
    this.glow.setSize(Math.ceil(x / 3), Math.ceil(y / 3));
    renderer.setRenderTarget(this.frame);
    renderer.clear();
    renderer.render(scene, camera);
    this.wash(renderer, this.bright, this.glow);
    this.film.uniforms['time'] = { value: performance.now() % 1000 };
    this.wash(renderer, this.film, null);
  }

  private wash(
    renderer: THREE.WebGLRenderer,
    material: THREE.ShaderMaterial,
    onto: THREE.WebGLRenderTarget | null,
  ): void {
    this.sheet.material = material;
    renderer.setRenderTarget(onto);
    renderer.render(this.sheet, this.eye);
  }
}
