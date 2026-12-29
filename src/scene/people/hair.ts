import * as THREE from 'three';
import strands from './assets/strands.webp';
import { dimmable } from './flesh';
import { unpack } from './open';
import { comb } from './tufts';

/** 多遠就看不出一撮一撮的 */
const FAR = 130;

/** 一個人的頭髮：怎麼長、什麼顏色 */
export interface Hair {
  readonly locks: string;
  readonly color: string;
}

/** 戴帽子時，帽緣以上的頭髮藏起來：[後腦多高, 往前每一步高多少] */
const OPEN = [99, 0] as const;
const BRIMS: Readonly<Record<string, readonly [number, number]>> = {
  cap: [1.17, 0.2],
  straw_hat: [2.02, 0],
};

const VERTEX = `
attribute vec3 along;
varying vec3 vAlong;
varying vec3 vHead;
varying vec3 vRound;`;

/** 每一撮歪來歪去，照著算光會一塊白一塊黑；混一點整顆頭順著長的方向進去 */
const PLACE = `
vec3 round = normalize(position - vec3(0.0, 1.25, 0.0));
vec3 flow = round * round.y - vec3(0.0, 1.0, 0.0);
vAlong = (modelViewMatrix * vec4(mix(along, flow, 0.75), 0.0)).xyz;
vRound = (modelViewMatrix * vec4(round, 0.0)).xyz;
vHead = position;`;

const FRAGMENT = `
varying vec3 vAlong;
varying vec3 vHead;
varying vec3 vRound;
uniform vec2 brim;
vec3 strand;
float grain;
float ridge(vec3 toward, float shift, float tight) {
	float lean = dot(normalize(strand + shift * vec3(0.0, 0.0, 1.0)), toward);
	return pow(max(0.0, 1.0 - lean * lean), tight);
}`;

/** 髮根暗、髮梢亮；遠的時候髮絲太細會不見，補粗一點 */
const COLOR = `
if (vHead.y > brim.x + vHead.z * brim.y) discard;
strand = normalize(vAlong);
grain = texture2D(map, vMapUv).g;
vec2 dense = fwidth(vMapUv) * vec2(1024.0, 256.0);
diffuseColor.rgb *= 0.85 + 0.65 * smoothstep(0.0, 0.55, vMapUv.y);
diffuseColor.a *= 1.0 + 0.22 * clamp(log2(max(dense.x, dense.y)), 0.0, 3.0);`;

/** 頭髮的反光是繞著頭的一圈：一道白的、一道帶髮色的 */
const SHINE = `
	vec3 halfway = normalize(directLight.direction + geometryViewDir);
	float lit = saturate(dot(geometryNormal, directLight.direction) * 0.8 + 0.2);
	float sway = (grain - 0.7) * 0.5;
	float white = ridge(halfway, 0.12 + sway, 50.0) * 0.022;
	vec3 tinted = ridge(halfway, -0.16 + sway, 18.0) * (material.diffuseColor * 0.9 + 0.012);
	reflectedLight.directSpecular += directLight.color * lit * (white + tinted);
	reflectedLight.directDiffuse += directLight.color * lit * BRDF_Lambert(material.diffuseColor);`;

/** 髮絲之間會互相擋光，天空的反光不會整片白白的 */
const DULL = 'radiance *= 0.5;';

/** 頭髮薄薄一片，背面也用正面的方向算光 */
const FACING = `
float faceDirection = 1.0;
vec3 normal = normalize(mix(normalize(vNormal), normalize(vRound), 0.7));
vec3 nonPerturbedNormal = normal;`;

const LIGHTS = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  /void RE_Direct_Physical\(([^)]*)\) \{[\s\S]*?\n\}/u,
  `void RE_Direct_Physical($1) {${SHINE}\n}`,
);

function material(
  color: string,
  light: THREE.Texture,
  brim: THREE.IUniform<THREE.Vector2>,
): THREE.Material {
  const map = new THREE.TextureLoader().load(strands);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const made = new THREE.MeshStandardMaterial({
    map,
    color,
    envMap: light,
    roughness: 0.62,
    alphaTest: 0.35,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
  });
  made.onBeforeCompile = (shader): void => {
    shader.uniforms['brim'] = brim;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLACE}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${COLOR}`)
      .replace('#include <normal_fragment_begin>', FACING)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${DULL}`)
      .replace('#include <lights_physical_pars_fragment>', LIGHTS);
  };
  dimmable(made);
  return made;
}

/** 長在頭上的頭髮，跟著頭骨動 */
export class Wig {
  readonly mesh: THREE.Mesh;
  /** 掛在頭上的；走遠了只剩畫在頭皮上的，手機比較省力 */
  readonly root = new THREE.LOD();
  private readonly brim = { value: new THREE.Vector2(...OPEN) };

  constructor({ locks, color }: Hair, light: THREE.Texture) {
    const tufts = comb(unpack(locks));
    const shape = new THREE.BufferGeometry();
    const put = (name: string, values: Float32Array, size: number): void => {
      shape.setAttribute(name, new THREE.BufferAttribute(values, size));
    };
    put('position', tufts.position, 3);
    put('normal', tufts.normal, 3);
    put('along', tufts.along, 3);
    put('uv', tufts.uv, 2);
    shape.setIndex(new THREE.BufferAttribute(tufts.index, 1));
    this.mesh = new THREE.Mesh(shape, material(color, light, this.brim));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.root.addLevel(this.mesh, 0);
    this.root.addLevel(new THREE.Object3D(), FAR);
  }

  /** 戴上帽子就壓住 */
  tuck(hat: string | null): void {
    this.brim.value.set(...((hat === null ? null : BRIMS[hat]) ?? OPEN));
  }
}
