import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Carry } from '../src/scene/player/carry';

const FRAME = 1 / 60;

function orange(): THREE.Mesh {
  const mesh = new THREE.Mesh();
  mesh.position.set(1, 0.6, 1);
  return mesh;
}

describe('拿橘子、丟橘子', () => {
  it('拿在手上會跟著手，一次只能拿一個', () => {
    const carry = new Carry();
    const mesh = orange();
    const hand = new THREE.Object3D();
    hand.position.set(5, 3, 5);
    hand.updateMatrixWorld();
    expect(carry.take(mesh)).toBe(true);
    expect(carry.take(orange())).toBe(false);
    carry.update(hand, [], FRAME);
    expect(mesh.position.distanceTo(hand.position)).toBeLessThan(1.5);
    carry.putBack();
    expect(mesh.position.x).toBeCloseTo(1);
    expect(carry.holding).toBe(false);
  });

  it('丟到人只算一次，不會穿牆穿地板，最後回到原位', () => {
    const carry = new Carry();
    const mesh = orange();
    carry.throw(new THREE.Vector3(0, 0, -1));
    carry.take(mesh);
    mesh.position.set(0, 3, 6);
    carry.throw(new THREE.Vector3(0, 0, -1));
    const targets = [{ name: '阿嬤', head: { x: 0, y: 3, z: -7 } }];
    const hits: string[] = [];
    for (let i = 0; i < 420; i++) {
      const hit = carry.update(undefined, targets, FRAME);
      if (hit) hits.push(hit);
      expect(mesh.position.y).toBeGreaterThan(-7.2);
      expect(Math.abs(mesh.position.z)).toBeLessThan(22);
    }
    expect(hits).toEqual(['阿嬤']);
    expect(mesh.position.toArray()).toEqual([1, 0.6, 1]);
  });

  it('往旁邊丟會被牆彈回來', () => {
    const carry = new Carry();
    const mesh = orange();
    carry.take(mesh);
    carry.throw(new THREE.Vector3(1, 0, 0));
    for (let i = 0; i < 200; i++) carry.update(undefined, [], FRAME);
    expect(mesh.position.x).toBeLessThan(16.9);
  });
});
