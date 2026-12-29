import * as THREE from 'three';
import { Agenda } from '../../street/agenda';
import { Hands } from '../hands';
import type { Outdoors } from '../outing';
import type { Presence } from '../presence';
import { Props } from '../props/props';
import { Scuffle } from '../scuffle';
import { GATE } from '../sight';
import { Bathing } from './bathing';
import { Clutter } from './clutter';
import { daylight } from './daylight';
import { Driver } from './driver';
import { Evening, HAZE } from './evening';
import { Garage } from './garage';
import { POND, FLOOR, OUTLOOK, SOLIDS, STREET_GROUND } from './ground';
import { meet, strollers } from './passersby';
import { loadPictures } from './pictures';
import { Roadside } from './roadside';
import { atShrine, SHRINE, shrineTarget } from './shrine';
import { openSky } from './sky';
import { layStreet } from './street';
import type { Stroller } from './stroller';
import { Traffic } from './traffic';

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
  const fixed = [...stands(), shrineTarget(), ...(gate ? [gate] : [])];
  return (ray) => {
    const moving = [...folk, ...garage.vehicles].map(({ target }) => target);
    return ray.intersectObjects([...fixed, ...moving, ...roadside.loose()], false)[0] ?? null;
  };
}

/** 街景、天空、太陽和天氣：不會自己走動的都在這裡 */
async function setting() {
  const pictures = await loadPictures();
  const street = await layStreet(pictures, HAZE.fine);
  const { group: lamps, ...light } = daylight(street.weather);
  const sky = openSky(pictures.sky, street.weather);
  const evening = new Evening(street.weather);
  const group = new THREE.Group().add(street.group, sky.dome, lamps, evening.group);
  return { street, ...light, sky, evening, group };
}

type Setting = Awaited<ReturnType<typeof setting>>;

/** 街上的人、車和雜物 */
async function crowd(me: Presence, { group, street, shadeAt, sky }: Setting) {
  const place = { group, weather: street.weather, shadeAt };
  const garage = new Garage(place);
  await garage.open();
  const [props, agenda] = [new Props(), new Agenda()];
  const hands = new Hands(props, me);
  const clutter = new Clutter({ ...place, props, hands });
  const folk = strollers(Math.random);
  const driver = folk.find((one): one is Driver => one instanceof Driver) ?? null;
  const traffic = new Traffic(garage, Math.random);
  const roadside = new Roadside({ me, garage, clutter, traffic, driver });
  const scuffle = new Scuffle({
    ...{ me, folk, props, hands, agenda, stock: roadside },
    recruit: ({ actor }) => meet(actor.name, sky.reflection),
  });
  await scuffle.gather();
  const bathing = new Bathing(me, POND, street.weather);
  bathing.onNoise = (kind) => {
    scuffle.onFracas({ kind });
  };
  roadside.plunk = (at, size) => {
    bathing.plunk(at, size);
  };
  group.add(bathing.group, scuffle.group, ...folk.map(({ target }) => target));
  return { garage, roadside, folk, scuffle, bathing };
}

/** 家門外的馬路：從家門口往前走兩百多公尺。人和車都在這裡放上去 */
export async function openTown(me: Presence): Promise<Outdoors> {
  const place = await setting();
  const { street, sky, evening, group, sun, follow } = place;
  const { garage, roadside, folk, scuffle, bathing } = await crowd(me, place);
  return {
    ...{ group, sun, scuffle },
    hit: eyes({ street: street.group, folk, garage, roadside }),
    ground: {
      ...STREET_GROUND,
      blocks: [...SOLIDS, ...garage.vehicles.map(({ block }) => block)],
    },
    doorstep: OUTLOOK,
    haze: evening.fog,
    surroundings: sky.reflection,
    rain: (rainy) => {
      evening.set(rainy);
    },
    draw: (...frame) => evening.draw(...frame),
    beside: (at) => garage.nearest(at, BESIDE)?.name ?? (atShrine(at) ? SHRINE : null),
    touch: (part) => roadside.touch(part),
    ride: (part) => roadside.lend(part),
    hijack: (part, done) => roadside.hijack(part, scuffle, done),
    update: (time, dt) => {
      street.breathe(time);
      sky.dome.position.set(me.at.x, FLOOR, me.at.z);
      follow(me.at);
      roadside.update(dt, scuffle);
      bathing.update(dt);
      evening.update(garage.vehicles);
    },
  };
}
