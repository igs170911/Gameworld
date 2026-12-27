import * as THREE from 'three';
import { Agenda } from '../../street/agenda';
import { Hands } from '../hands';
import type { Outdoors } from '../outing';
import type { Presence } from '../presence';
import { Props } from '../props/props';
import { Scuffle } from '../scuffle';
import { GATE } from '../sight';
import { Clutter } from './clutter';
import { daylight } from './daylight';
import { Garage } from './garage';
import { FLOOR, OUTLOOK, SOLIDS, STREET_GROUND } from './ground';
import { meet, strollers } from './passersby';
import { loadPictures } from './pictures';
import { Roadside } from './roadside';
import { openSky } from './sky';
import { layStreet } from './street';
import type { Stroller } from './stroller';
import { Traffic } from './traffic';

/** 遠的地方淡到這個顏色 */
const HAZE = '#d9d6cf';
/** 離車身多近算在旁邊 */
const BESIDE = 4;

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

interface Seen {
  readonly street: THREE.Group;
  readonly folk: readonly Stroller[];
  readonly garage: Garage;
  readonly roadside: Roadside;
}

/** 眼睛先看到什麼：牆、路、門口、人、車、雜物 */
function eyes({ street, folk, garage, roadside }: Seen): Outdoors['hit'] {
  const gate = street.children.find(({ name }) => name === GATE);
  const fixed = [...stands(), ...(gate ? [gate] : [])];
  return (ray) => {
    const moving = [...folk, ...garage.vehicles].map(({ target }) => target);
    return ray.intersectObjects([...fixed, ...moving, ...roadside.loose()], false)[0] ?? null;
  };
}

/** 街景、天空和太陽：不會動的都在這裡 */
async function setting() {
  const pictures = await loadPictures();
  const street = await layStreet(pictures, HAZE);
  const { group: lamps, ...light } = daylight(pictures.light);
  return { street, lamps, ...light, sky: openSky(pictures.sky, HAZE) };
}

/** 家門外的馬路：從家門口往前走兩百多公尺。人和車都在這裡放上去 */
export async function openTown(me: Presence): Promise<Outdoors> {
  const { street, sky, lamps, sun, shadeAt, follow } = await setting();
  const group = new THREE.Group();
  const place = { group, weather: street.weather, shadeAt };
  const garage = new Garage(place);
  await garage.open();
  const [props, agenda] = [new Props(), new Agenda()];
  const hands = new Hands(props, me);
  const roadside = new Roadside({
    me,
    garage,
    clutter: new Clutter({ ...place, props, hands }),
    traffic: new Traffic(garage, Math.random),
  });
  const folk = strollers(Math.random);
  const scuffle = new Scuffle({
    ...{ me, folk, props, hands, agenda, stock: roadside },
    recruit: ({ actor }) => meet(actor.name, sky.reflection),
  });
  await scuffle.gather();
  group.add(street.group, sky.dome, lamps, scuffle.group, ...folk.map(({ target }) => target));
  const blocks = [...SOLIDS, ...garage.vehicles.map(({ block }) => block)];
  const hit = eyes({ street: street.group, folk, garage, roadside });
  return {
    ...{ group, sun, scuffle, hit },
    ground: { ...STREET_GROUND, blocks },
    doorstep: OUTLOOK,
    haze: new THREE.Fog(HAZE, 600, 6000),
    surroundings: sky.reflection,
    beside: (at) => garage.nearest(at, BESIDE)?.name ?? null,
    touch: (part) => roadside.touch(part),
    ride: (part) => roadside.lend(part),
    update: (time, dt) => {
      street.breathe(time);
      sky.dome.position.set(me.at.x, FLOOR, me.at.z);
      follow(me.at);
      roadside.update(dt, scuffle);
    },
  };
}
