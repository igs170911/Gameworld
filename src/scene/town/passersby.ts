import type * as THREE from 'three';
import type { Nature } from '../../street/temper';
import type { Seat } from '../../rules/types';
import type { Stranger } from '../cast';
import { Actor } from '../cast';
import { Figure } from '../people/figure';
import { FLOOR } from './ground';
import { besideRoad } from './road';
import { Driver } from './driver';
import { vendorPost } from './stall';
import { Stroller } from './stroller';
import { Vendor } from './vendor';
import { Ways } from './wide/ways';

/** 頭多高 */
const HEAD = 8.6;
/** 路線上每隔幾公尺一個點 */
const STEP = 5;

interface Passerby {
  readonly who: Stranger;
  readonly seat: Seat;
  readonly nature: Nature;
  /** 沿著路從哪裡走到哪裡、離路中線幾公尺、一開始在哪 */
  readonly from: number;
  readonly to: number;
  readonly aside: number;
  readonly start: number;
}

/** 街上的人。座位號碼接在家人後面，名牌和台詞用同一套 */
const PEOPLE: readonly Passerby[] = [
  { who: 'farmer', seat: 4, nature: 'brave', from: 12, to: 110, aside: -4, start: 24 },
  { who: 'auntie', seat: 5, nature: 'timid', from: -26, to: 70, aside: 4.35, start: 13 },
  { who: 'student', seat: 6, nature: 'brave', from: 60, to: 250, aside: -4, start: 70 },
  // 開車的人，被拉下車以後就在路邊走
  { who: 'driver', seat: 7, nature: 'brave', from: -20, to: 240, aside: 4.35, start: 30 },
];

/** 路上散步的人；paths 是鎮上其他的路 */
export function strollers(
  paths: readonly (readonly number[])[],
  random: () => number,
): readonly Stroller[] {
  const ways = new Ways(paths, random);
  const walkers = PEOPLE.map(({ who, seat, nature, from, to, aside, start }) => {
    const count = Math.floor((to - from) / STEP);
    const route = Array.from({ length: count + 1 }, (_, i) => besideRoad(from + i * STEP, aside));
    const { x, z, along } = besideRoad(start, aside);
    const actor = new Actor(who, seat, { x, y: FLOOR + HEAD, z, heading: along });
    const Kind = who === 'driver' ? Driver : Stroller;
    const one = new Kind(actor, nature, route, random);
    one.wander = (near) => ways.near(near);
    return one;
  });
  return [...walkers, vendor(random)];
}

/** 香腸攤老闆，哪裡都不去 */
function vendor(random: () => number): Vendor {
  const { x, z, heading } = vendorPost();
  const actor = new Actor('vendor', 8, { x, y: FLOOR + HEAD, z, heading });
  return new Vendor(actor, 'brave', [{ x, z }], random);
}

const isStranger = (name: string): name is Stranger =>
  name === 'vendor' || PEOPLE.some(({ who }) => who === name);

/** 下載這個路人的身體 */
export async function meet(name: string, light: THREE.Texture): Promise<Figure> {
  const [{ loadFigure }, { STRANGERS }] = await Promise.all([
    import('../people/model'),
    import('../people/strangers'),
  ]);
  if (!isStranger(name)) throw new Error(`街上沒有 ${name} 這個人`);
  return new Figure(await loadFigure(STRANGERS[name], light));
}
