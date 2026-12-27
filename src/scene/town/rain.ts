import * as THREE from 'three';
import { DUSK_UNIFORMS } from './dusk';
import type { Weather } from './surface';

/** 你身邊這麼大一塊才下雨，跟著你走 */
const AROUND = 160;
const HIGH = 110;
const DROPS = 2600;

const vertexShader = `
attribute vec2 drop;
varying float vFaint;
varying vec3 vWorld;
uniform float time;
void main() {
  // drop.x 是線的頭還是尾，drop.y 是掉多快
  vec3 at = position;
  at.y -= time * mix(150.0, 210.0, drop.y);
  at.xz += vec2(0.09, 0.05) * at.y;
  vec3 room = vec3(${AROUND}.0, ${HIGH}.0, ${AROUND}.0);
  at = mod(at - cameraPosition, room) - room * 0.5 + cameraPosition;
  at += vec3(0.09, 1.0, 0.05) * drop.x * mix(3.0, 5.0, drop.y);
  vWorld = at;
  float far = distance(at, cameraPosition);
  vFaint = smoothstep(4.0, 16.0, far) * smoothstep(80.0, 40.0, far) * (1.0 - drop.x * 0.8);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

const fragmentShader = `
varying float vFaint;
varying vec3 vWorld;
${DUSK_UNIFORMS}
void main() {
  vec3 color = GLOOM * 0.9 + lampsOn(vWorld, vec3(0.0, 1.0, 0.0)) * 0.5;
  gl_FragColor = vec4(color * vFaint * 0.3, 1.0);
  #include <colorspace_fragment>
}`;

/** 雨絲，靠近路燈的會亮 */
export function openRain({ time, dusk, lamps, beamAt, beamTo }: Weather): THREE.LineSegments {
  const at = new Float32Array(DROPS * 6);
  const drop = new Float32Array(DROPS * 4);
  for (let i = 0; i < DROPS; i++) {
    const place = [Math.random() * AROUND, Math.random() * HIGH, Math.random() * AROUND];
    at.set([...place, ...place], i * 6);
    const speed = Math.random();
    drop.set([0, speed, 1, speed], i * 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setAttribute('drop', new THREE.BufferAttribute(drop, 2));
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { time, dusk, lamps, beamAt, beamTo },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const rain = new THREE.LineSegments(geometry, material);
  rain.frustumCulled = false;
  return rain;
}
