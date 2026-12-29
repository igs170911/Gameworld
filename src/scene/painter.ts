import * as THREE from 'three';

/** 畫面用的畫筆：顏色照電影的方式壓亮部 */
export function painter(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.autoClear = false;
  return renderer;
}
