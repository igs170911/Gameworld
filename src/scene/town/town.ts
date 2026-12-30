import * as THREE from 'three';
import { Agenda } from '../../street/agenda';
import { Hands } from '../hands';
import type { Outdoors } from '../outing';
import { ringed } from '../pond';
import type { Presence } from '../presence';
import { Props } from '../props/props';
import { Scuffle } from '../scuffle';
import { GATE } from '../sight';
import type { Terrain } from '../terrain';
import type { Touch } from '../things';
import { Bathing } from './bathing';
import { Clutter } from './clutter';
import { daylight } from './daylight';
import { Driver } from './driver';
import { Evening, HAZE } from './evening';
import { Garage } from './garage';
import { BASIN, FLOOR, OUTLOOK, POND, POND_SHORE, STREET_GROUND, WATER_LEVEL } from './ground';
import { meet, strollers } from './passersby';
import { Lights } from './lamps';
import { loadPictures } from './pictures';
import { alongRoad } from './road';
import { Roadside } from './roadside';
import { atShrine, SHRINE, shrineTarget } from './shrine';
import { openSky } from './sky';
import { atStall, STALL, Stall, stallPlace } from './stall';
import { layStreet } from './street';
import type { Stroller } from './stroller';
import { Traffic } from './traffic';
import type { Pool } from './water';
import type { Survey } from './wide/survey';
import { readSurvey, spotsOf } from './wide/survey';
import { Wide } from './wide/wide';

/** 離車身多近算在旁邊 */
const BESIDE = 4;
/** 田裡的水比路面高一點點 */
const PADDY = 0.1;
/** 離手工那條街這麼遠就不畫它 */
const HIDDEN = 750;

interface Seen {
  readonly street: THREE.Group;
  readonly folk: readonly Stroller[];
  readonly garage: Garage;
  readonly roadside: Roadside;
  readonly wide: Wide;
  readonly stall: Stall;
}

/** 眼睛先看到什麼：牆、路、門口、人、車、雜物 */
function eyes({ street, folk, garage, roadside, wide, stall }: Seen): Outdoors['hit'] {
  const gate = street.children.find(({ name }) => name === GATE);
  const fixed = [shrineTarget(), stall.target, ...(gate ? [gate] : [])];
  return (ray) => {
    const moving = [...folk, ...garage.vehicles].map(({ target }) => target);
    return (
      ray.intersectObjects(
        [...fixed, ...wide.bounds.stands(), ...moving, ...roadside.loose()],
        false,
      )[0] ?? null
    );
  };
}

/** 街景、天空、太陽和天氣：不會自己走動的都在這裡 */
async function setting() {
  const pictures = await loadPictures();
  const street = await layStreet(pictures, HAZE.fine);
  const { group: lamps, ...light } = daylight(street.weather);
  const sky = openSky(pictures.sky, street.weather);
  const survey = await readSurvey();
  const lights = new Lights(survey.lamps);
  const wide = await Wide.open(survey, lights, { pictures, weather: street.weather });
  const evening = new Evening(street.weather, lights);
  const stall = await Stall.open(street.weather);
  const group = new THREE.Group().add(street.group, wide.group, sky.dome, lamps, stall.group);
  group.add(evening.group);
  return { street, ...light, sky, evening, group, survey, wide, stall };
}

type Setting = Awaited<ReturnType<typeof setting>>;

/** 埤塘的水面，和灌了水的田 */
const poolsOf = ({ ponds, flood }: Survey): Pool[] => {
  const water = [POND_SHORE, ...ponds.map(spotsOf)];
  const fields = flood.map(spotsOf);
  return [
    ...water.map((shore) => ({ shore, level: FLOOR + WATER_LEVEL })),
    ...fields.map((shore) => ({ shore, level: FLOOR + PADDY })),
  ];
};

/** 街上的人、車和雜物 */
async function crowd(me: Presence, { group, street, shadeAt, sky, survey }: Setting) {
  const place = { group, weather: street.weather, shadeAt };
  const garage = new Garage(place);
  await garage.open();
  const [props, agenda] = [new Props(), new Agenda()];
  const hands = new Hands(props, me);
  const clutter = new Clutter({ ...place, props, hands });
  const folk = strollers(survey.paths, Math.random);
  const driver = folk.find((one): one is Driver => one instanceof Driver) ?? null;
  const traffic = new Traffic(garage, Math.random);
  const roadside = new Roadside({ me, garage, clutter, traffic, driver });
  const scuffle = new Scuffle({
    ...{ me, folk, props, hands, agenda, stock: roadside },
    recruit: ({ actor }) => meet(actor.name, sky.reflection),
  });
  await scuffle.gather();
  const bathing = new Bathing(me, poolsOf(survey), street.weather);
  bathing.onNoise = (kind) => {
    scuffle.onFracas({ kind });
  };
  roadside.plunk = (at, size) => {
    bathing.plunk(at, size);
  };
  group.add(bathing.group, scuffle.group, ...folk.map(({ target }) => target));
  return { garage, roadside, folk, scuffle, bathing };
}

/** 走路和碰撞用的地形：牆和樹只有你身邊的 */
function terrain({ survey, wide: { bounds }, stall }: Setting, garage: Garage): Terrain {
  const ponds = [POND, ...survey.ponds.map((shore) => ringed(spotsOf(shore), BASIN))];
  return {
    ...STREET_GROUND,
    ponds,
    get blocks() {
      return [...bounds.walls, stall.block, ...garage.vehicles.map(({ block }) => block)];
    },
    get rounds() {
      return bounds.rounds;
    },
  };
}

/** 摸到的是哪一間 */
function houseOf(part: string, { doors }: Survey): Touch | null {
  const number = /^house(\d+)$/u.exec(part)?.[1];
  if (number === undefined) return null;
  const door = doors.find((one) => one.number === Number(number));
  return { thing: 'house', number: Number(number), game: door?.game ?? -1 };
}

/** 家門外的整個小鎮：阿嬤家那條街，和周圍一公里。人和車都在這裡放上去 */
export async function openTown(me: Presence): Promise<Outdoors> {
  const place = await setting();
  const { street, sky, evening, group, sun, follow, survey, wide, stall } = place;
  const { garage, roadside, folk, scuffle, bathing } = await crowd(me, place);
  await wide.chunks.ready(OUTLOOK);
  wide.update(OUTLOOK);
  return {
    ...{ group, sun, scuffle, stall },
    hit: eyes({ street: street.group, folk, garage, roadside, wide, stall }),
    ground: terrain(place, garage),
    doorstep: OUTLOOK,
    chart: { ...survey, places: [stallPlace(), ...survey.places] },
    ready: (at) => wide.chunks.ready(at),
    haze: evening.fog,
    surroundings: sky.reflection,
    rain: (rainy) => {
      evening.set(rainy);
    },
    draw: (...frame) => evening.draw(...frame),
    beside: (at) =>
      garage.nearest(at, BESIDE)?.name ??
      (atShrine(at) ? SHRINE : null) ??
      (atStall(at) ? STALL : null) ??
      wide.doorAt(at),
    touch: (part) => houseOf(part, survey) ?? roadside.touch(part),
    ride: (part) => roadside.lend(part),
    hijack: (part, done) => roadside.hijack(part, scuffle, done),
    update: (time, dt) => {
      street.breathe(time);
      street.group.visible = stall.group.visible = Math.abs(alongRoad(me.at).aside) < HIDDEN;
      wide.update(me.at);
      sky.dome.position.set(me.at.x, FLOOR, me.at.z);
      follow(me.at);
      roadside.update(dt, scuffle);
      bathing.update(dt);
      stall.update(dt);
      evening.update(garage.vehicles);
    },
  };
}
