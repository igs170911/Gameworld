import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Mishap } from '../src/scene/props/props';
import { Props } from '../src/scene/props/props';
import { arrive } from '../src/scene/terrain';
import { FLOOR, POND, STREET_GROUND } from '../src/scene/town/ground';

/** 把東西丟進埤塘，過幾秒 */
function drop(name: string, seconds = 6): { mesh: THREE.Mesh; mishaps: Mishap[] } {
  const props = new Props();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  mesh.name = name;
  mesh.position.set(POND.x, FLOOR + 14, POND.z);
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
  props.add(mesh);
  props.release(name, new THREE.Vector3(0, 0, 0), 'me');
  const mishaps: Mishap[] = [];
  for (let t = 0; t < seconds; t += 0.02) mishaps.push(...props.update(0.02, []));
  return { mesh, mishaps };
}

beforeEach(() => {
  arrive(STREET_GROUND);
});

describe('東西掉進埤塘', () => {
  it('撲通一聲；三角錐浮在水面上', () => {
    const { mesh, mishaps } = drop('cone1');
    expect(mishaps.filter(({ kind }) => kind === 'sank')).toHaveLength(1);
    expect(mesh.position.y).toBeGreaterThan(FLOOR + POND.water - 2.6);
    expect(mesh.position.y).toBeLessThan(FLOOR + POND.water + 0.6);
  });

  it('玻璃瓶沉到底，慢慢沉所以不會破', () => {
    const { mesh, mishaps } = drop('bottle1');
    expect(mishaps.map(({ kind }) => kind)).not.toContain('broke');
    expect(mesh.position.y).toBeCloseTo(FLOOR - POND.deep + 0.5, 0);
  });
});
