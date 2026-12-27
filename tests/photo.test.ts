import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Actor } from '../src/scene/cast';
import type { Portrait } from '../src/scene/people/photo';
import { blend, placeOf } from '../src/scene/people/photo';
import { EYE } from '../src/scene/view';

const portrait: Portrait = {
  ...{ body: '', light: '', faces: '', aspect: 0.5, face: [0.25, 0.1, 0.4, 0.24] },
  ...{ head: 0.33, neck: [0.5, 0.4], hands: [0.4, 0.9] },
};
const home = { x: -5.5, y: 4.4, z: -4.4, heading: 0.9 };

describe('牌桌邊的照片', () => {
  it('手就在他的牌後面，不會浮在別的地方', () => {
    const eye = new THREE.Vector3(...EYE);
    const { at, size } = placeOf(portrait, home, eye);
    const picture = new THREE.Object3D();
    picture.position.copy(at);
    picture.lookAt(eye);
    picture.updateMatrixWorld();
    const [u, v] = portrait.hands;
    const hands = picture.localToWorld(
      new THREE.Vector3((u - 0.5) * size[0], (0.5 - v) * size[1], 0),
    );
    const toward = hands.sub(eye).normalize();
    const radius = Math.hypot(home.x, home.z);
    const grip = new THREE.Vector3((home.x / radius) * 3.98, 0.62, (home.z / radius) * 3.98);
    expect(toward.angleTo(grip.sub(eye))).toBeLessThan(0.06);
    expect(size[0] / size[1]).toBeCloseTo(portrait.aspect);
  });

  it('平常是平靜的臉；講話動嘴巴，生氣用擔心的臉', () => {
    const actor = new Actor('cousin', 3, home);
    expect(Object.values(blend(actor)).every((amount) => amount === 0)).toBe(true);
    Object.assign(actor.shapes, { angry: 1, aa: 0.6, oh: 0.7, blink: 0.4 });
    const { worry, wide, talk, blink, laugh } = blend(actor);
    expect([worry, blink, laugh]).toEqual([1, 0.4, 0]);
    expect(wide).toBeCloseTo(0.9);
    expect(wide + talk).toBeLessThanOrEqual(1);
  });
});
