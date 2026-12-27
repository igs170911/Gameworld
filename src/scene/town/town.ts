import * as THREE from 'three';
import type { Outdoors } from '../outing';
import { GATE } from '../sight';
import type { Spot } from '../terrain';
import { FLOOR, OUTLOOK, SOLIDS, STREET_GROUND } from './ground';
import { daylight } from './daylight';
import { loadPictures } from './pictures';
import { openSky } from './sky';
import { layStreet } from './street';

/** 遠的地方淡到這個顏色 */
const HAZE = '#d9d6cf';

/** 看不見的方塊，只用來知道眼睛看到的是牆還是路 */
function stands(): THREE.Object3D[] {
  const box = new THREE.BoxGeometry(2, 1, 2).translate(0, 0.5, 0);
  const walls = SOLIDS.map(({ x, z, halfX, halfZ, turn, top }) => {
    const mesh = new THREE.Mesh(box);
    mesh.position.set(x, FLOOR, z);
    mesh.rotation.y = -turn;
    mesh.scale.set(halfX, top - FLOOR, halfZ);
    mesh.name = 'wall';
    return mesh;
  });
  const { room } = STREET_GROUND;
  const size = [room.right - room.left, room.front - room.back] as const;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2));
  floor.position.set((room.left + room.right) / 2, FLOOR, (room.back + room.front) / 2);
  floor.name = 'floor';
  for (const mesh of [...walls, floor]) mesh.updateMatrixWorld();
  return [...walls, floor];
}

/** 家門外的馬路：從家門口往前走兩百多公尺 */
export async function openTown(): Promise<Outdoors> {
  const pictures = await loadPictures();
  const street = await layStreet(pictures, HAZE);
  const sky = openSky(pictures.sky, HAZE);
  const sun = daylight(pictures.light);
  const group = new THREE.Group();
  group.add(street.group, sky.dome, sun.group);
  const gate = street.group.children.find(({ name }) => name === GATE);
  const targets = [...stands(), ...(gate ? [gate] : [])];
  return {
    group,
    ground: STREET_GROUND,
    doorstep: OUTLOOK,
    haze: new THREE.Fog(HAZE, 600, 6000),
    surroundings: sky.reflection,
    hit: (ray) => ray.intersectObjects(targets, false)[0] ?? null,
    update: (time: number, at: Spot) => {
      street.breathe(time);
      sky.dome.position.set(at.x, FLOOR, at.z);
      sun.follow(at);
    },
  };
}
