import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { openModel } from '../src/scene/people/open';
import { yieldTo } from '../src/scene/people/yield';

function garment(): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
  const bones = ['hips', 'footL'].map((name) => {
    const bone = new THREE.Bone();
    bone.name = name;
    return bone;
  });
  mesh.bind(new THREE.Skeleton(bones));
  return mesh;
}

describe('衣服', () => {
  it('褲子和鞋子讓外面那層，上衣不用讓', () => {
    expect(yieldTo(garment(), 'bottom').value).toBeGreaterThan(0);
    expect(yieldTo(garment(), 'shoes').value).toBeGreaterThan(0);
    expect(yieldTo(garment(), 'top').value).toBe(0);
  });
});

const degrees = ([x = 0, y = 0, z = 0, w = 1]: ArrayLike<number> & Iterable<number>): number =>
  THREE.MathUtils.radToDeg(
    2 * Math.acos(Math.min(1, Math.abs(new THREE.Quaternion(x, y, z, w).normalize().w))),
  );

describe('動作', () => {
  it('腳踝和腳趾都不會折過頭，腳掌不會整個翻過去', async () => {
    const file = readFileSync('src/scene/people/assets/moves.glb').toString('base64');
    const { animations } = await openModel(`data:,${file}`);
    const feet = animations.flatMap((clip) =>
      clip.tracks
        .filter(({ name }) => /^(foot|toe)[LR]\.quaternion$/u.test(name))
        .map(({ name, values }) => ({ where: `${clip.name} ${name}`, values })),
    );
    expect(feet.length).toBeGreaterThan(animations.length);
    for (const { where, values } of feet)
      for (let i = 0; i < values.length; i += 4)
        expect(degrees(values.subarray(i, i + 4)), where).toBeLessThan(80);
  });
});
