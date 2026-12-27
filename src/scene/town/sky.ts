import * as THREE from 'three';
import type { Weather } from './surface';

/** 天空多遠；要比最遠的樹遠，又不能超出看得到的距離 */
const FAR = 7000;
/** 圖的最上面到哪裡是天頂、到哪裡是地平線（再往下一點點） */
const BELOW = 0.12;

/** 給人的反光用的小圖：上半是天空，下半是被太陽照到的路 */
function reflectionOf(sky: THREE.Texture, ground: string): THREE.Texture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [256, 128];
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, 256, 128);
    pen.drawImage(sky.image as HTMLImageElement, 0, 0, 256, 66);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

/** 頭上的天空，跟著人走，永遠走不到邊 */
export function openSky(
  picture: THREE.Texture,
  { haze, dusk }: Pick<Weather, 'haze' | 'dusk'>,
): { dome: THREE.Mesh; reflection: THREE.Texture } {
  picture.wrapS = THREE.MirroredRepeatWrapping;
  const dome = new THREE.SphereGeometry(FAR, 48, 20, 0, Math.PI * 2, 0, Math.PI * (0.5 + BELOW));
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: { sky: { value: picture }, haze, dusk },
    vertexShader: `
varying vec2 vPicture;
varying float vHigh;
void main() {
  // 一圈放兩次，左右對稱，接得起來
  vPicture = vec2(uv.x * 2.0, uv.y);
  vHigh = normalize(position).y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
varying vec2 vPicture;
varying float vHigh;
uniform sampler2D sky;
uniform vec3 haze;
uniform float dusk;
void main() {
  vec3 color = texture2D(sky, vPicture).rgb;
  // 傍晚的雨雲：亮的地方是雲縫
  float cloud = smoothstep(0.25, 0.95, dot(color, vec3(0.333)));
  color = mix(color, mix(vec3(0.055, 0.075, 0.125), vec3(0.17, 0.2, 0.28), cloud), dusk);
  gl_FragColor = vec4(mix(haze, color, smoothstep(-0.02, 0.16, vHigh)), 1.0);
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(dome, material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { dome: mesh, reflection: reflectionOf(picture, '#7d7468') };
}
