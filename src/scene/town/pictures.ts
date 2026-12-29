import * as THREE from 'three';

/** 每種材料一張圖，檔名就是材料的名字 */
const FILES = import.meta.glob<string>('./assets/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});

export type Pictures = ReadonlyMap<string, THREE.Texture> & {
  readonly light: THREE.Texture;
  readonly sky: THREE.Texture;
};

const nameOf = (path: string): string => path.replace(/^.*\/|\.webp$/gu, '');

/** 光影圖存的是開根號後的亮度，照原樣讀 */
const RAW = new Set(['light']);
/** 圖集不能重複鋪 */
const SINGLE = new Set(['light', 'sky', 'fit', 'leaf', 'sign', 'grove']);

/** 街上用到的圖一次下載 */
export async function loadPictures(): Promise<Pictures> {
  const loader = new THREE.TextureLoader();
  const loaded = await Promise.all(
    Object.entries(FILES).map(async ([path, url]) => {
      const name = nameOf(path);
      const texture = await loader.loadAsync(url);
      texture.colorSpace = RAW.has(name) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      if (!SINGLE.has(name)) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      return [name, texture] as const;
    }),
  );
  const pictures = new Map(loaded);
  const need = (name: string): THREE.Texture => {
    const texture = pictures.get(name);
    if (!texture) throw new Error(`街上少了 ${name} 的圖`);
    return texture;
  };
  return Object.assign(pictures, { light: need('light'), sky: need('sky') });
}
