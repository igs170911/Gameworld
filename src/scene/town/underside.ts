import * as THREE from 'three';

/** 車子、攤子底下的影子：貼著地、邊緣糊糊的 */
export function underside(long: number, wide: number): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
    vertexShader: `
varying vec2 vPlace;
void main() {
  vPlace = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
varying vec2 vPlace;
void main() {
  vec2 edge = smoothstep(vec2(1.0), vec2(0.45), abs(vPlace));
  gl_FragColor = vec4(0.01, 0.012, 0.016, edge.x * edge.y * 0.72);
}`,
  });
  const size = [wide * 2.7, long * 2.3] as const;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2), material);
  // 騎樓比馬路高一點，影子放高一些才不會被切掉
  mesh.position.y = 0.3;
  return mesh;
}
