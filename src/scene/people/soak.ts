import * as THREE from 'three';

/** 濕透的布顏色深多少、多亮 */
const DARK = 0.5;
const SHINY = 0.42;

interface Dry {
  readonly color: THREE.Color;
  readonly roughness: number;
}
const dry = new WeakMap<THREE.MeshStandardMaterial, Dry>();

/** 衣服濕了：顏色變深、有點反光；wet 是 0 到 1 */
export function soak(material: THREE.Material | THREE.Material[], wet: number): void {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  const was = dry.get(material) ?? {
    color: material.color.clone(),
    roughness: material.roughness,
  };
  dry.set(material, was);
  material.color.copy(was.color).multiplyScalar(1 - DARK * wet);
  material.roughness = was.roughness + (SHINY - was.roughness) * wet;
}
