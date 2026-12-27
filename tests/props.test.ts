import * as fc from 'fast-check';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { forward, thingAhead } from '../src/scene/fists';
import { LIVING_ROOM_GROUND } from '../src/scene/livingRoomGround';
import { PROPS, propOf } from '../src/scene/props/catalog';
import { split } from '../src/scene/props/pieces';
import type { Mishap } from '../src/scene/props/props';
import { Props } from '../src/scene/props/props';
import { sizeOf } from '../src/scene/props/tumble';
import { arrive } from '../src/scene/terrain';

arrive(LIVING_ROOM_GROUND);

const FRAME = 1 / 30;
const FLOOR = -7.2;

function box(name: string, at: readonly [number, number, number], size = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size));
  mesh.name = name;
  mesh.position.set(...at);
  mesh.geometry.computeBoundingSphere();
  return mesh;
}

function roomWith(...meshes: THREE.Mesh[]): Props {
  const props = new Props();
  for (const mesh of meshes) props.add(mesh);
  return props;
}

function run(props: Props, seconds: number): Mishap[] {
  const mishaps: Mishap[] = [];
  for (let time = 0; time < seconds; time += FRAME) mishaps.push(...props.update(FRAME, []));
  return mishaps;
}

describe('屋裡的東西', () => {
  it('怎麼丟都不會飛出房間、掉到地板下，最後會停', async () => {
    const push = fc.double({ min: -90, max: 90, noNaN: true });
    await fc.assert(
      fc.property(push, push, push, (x, y, z) => {
        const flask = box('flask', [3, 1, 12]);
        const props = roomWith(flask);
        props.push('flask', new THREE.Vector3(x, Math.abs(y), z));
        run(props, 12);
        const { position } = flask;
        expect(Math.abs(position.x)).toBeLessThan(17.5);
        expect(position.z).toBeGreaterThan(-17.5);
        expect(position.z).toBeLessThan(22);
        expect(position.y).toBeGreaterThan(FLOOR);
        const rested = position.clone();
        run(props, 0.5);
        expect(position.distanceTo(rested)).toBeLessThan(0.01);
      }),
      { numRuns: 40 },
    );
  });

  it('花瓶摔重了會破，抱枕不會；收拾以後都回原位', () => {
    const [vase, pillow] = [box('vases1', [2, 8, 14]), box('pillow1', [6, 8, 14])];
    const props = roomWith(vase, pillow);
    const down = new THREE.Vector3(0, -40, 0);
    props.push('vases1', down);
    props.push('pillow1', down);
    const kinds = run(props, 3).map(({ kind }) => kind);
    expect(kinds).toContain('broke');
    expect(vase.visible).toBe(false);
    expect(pillow.visible).toBe(true);
    expect(props.whole()).toEqual([pillow]);
    props.tidy();
    expect(vase.visible).toBe(true);
    expect(vase.position.y).toBe(8);
    expect(props.messy).toBe(0);
  });

  it('放著沒人理，過一陣子有人會收', () => {
    const flask = box('flask', [3, -6, 12]);
    const props = roomWith(flask);
    props.push('flask', new THREE.Vector3(30, 5, 0));
    run(props, 3);
    expect(flask.position.x).toBeGreaterThan(4);
    run(props, 60);
    expect(flask.position.x).toBe(3);
  });

  it('丟出去打得到別人，打不到自己', () => {
    const props = roomWith(box('flask', [0, 2, 14]));
    const heads = [
      { name: 'me', at: { x: 0, y: 2, z: 13.5 } },
      { name: 'uncle', at: { x: 0, y: 2, z: 9 } },
    ];
    props.lift('flask');
    props.release('flask', new THREE.Vector3(0, 4, -40), 'me');
    const mishaps = Array.from({ length: 12 }, () => props.update(FRAME, heads)).flat();
    expect(mishaps.filter(({ kind }) => kind === 'hit')).toEqual([
      { kind: 'hit', target: 'uncle', mass: PROPS['flask']?.mass, thrower: 'me' },
    ]);
  });

  it('不認識的東西推不動也砸不破，軟的砸不破', () => {
    const props = roomWith(box('pillow1', [0, 1, 0]));
    props.push('nothing', new THREE.Vector3(1, 1, 1));
    expect(props.lift('nothing')).toBeNull();
    expect(props.smash('pillow1')).toBeNull();
    expect(props.specOf('nothing').mass).toBeGreaterThan(0);
  });

  it('零件跟著主人動，櫃子搬不動', () => {
    expect(propOf('screen')).toBe('tv');
    expect(propOf('tv')).toBe('tv');
    expect(propOf('cabinet')).toBeNull();
  });

  it('斜著做的模型，長寬順著它自己的方向量', () => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 1).rotateY(0.5));
    const { half } = sizeOf(plank);
    expect(Math.max(half.x, half.z)).toBeCloseTo(3, 0);
    expect(Math.min(half.x, half.z)).toBeLessThan(0.8);
  });
});

describe('拆模型和出拳', () => {
  it('分開的東西拆成兩件，面數不變；靠在一起算一件', () => {
    const merged = (gap: number): THREE.BufferGeometry => {
      const [a, b] = [new THREE.BoxGeometry(1, 1, 1), new THREE.BoxGeometry(1, 1, 1)];
      b.translate(1 + gap, 0, 0);
      const both = new THREE.BufferGeometry();
      const join = [...a.getAttribute('position').array, ...b.getAttribute('position').array];
      both.setAttribute('position', new THREE.BufferAttribute(new Float32Array(join), 3));
      const order = [...(a.index?.array ?? [])];
      both.setIndex([...order, ...order.map((i) => i + a.getAttribute('position').count)]);
      return both;
    };
    const apart = split(merged(2), 0.3);
    expect(apart.map((part) => part.getIndex()?.count)).toEqual([36, 36]);
    expect(split(merged(0.1), 0.3)).toHaveLength(1);
    const plain = new THREE.BufferGeometry();
    expect(split(plain, 0.3)).toEqual([plain]);
  });

  it('打得到面前的東西，打不到背後和太遠的', () => {
    const me = { at: { x: 0, z: 0 }, heading: 0 };
    const [front, back, far] = [
      box('front', [0.5, 0, 3]),
      box('back', [0, 0, -3]),
      box('far', [0, 0, 12]),
    ];
    expect(thingAhead(me, [back, far, front])).toBe(front);
    expect(thingAhead(me, [back, far])).toBeNull();
    expect(forward(me).z).toBe(1);
  });
});
