import type { Spot } from '../terrain';
import type { Garage } from './garage';
import { alongRoad, besideRoad, ROAD } from './road';
import type { Vehicle } from './vehicle';

/** 離你多遠開進來、開多遠就消失（沿路公尺） */
const SPAN = 260;
/** 靠右走，離路中線幾公尺 */
const LANE = 1.8;
const SPEED = 92;
const PULL = { go: 30, stop: 110 } as const;
/** 前面多少公尺內有人就煞車；左右幾公尺算在路上 */
const CAREFUL = { ahead: 13, aside: 1.9 } as const;
/** 下一台隔幾秒來 */
const GAP = { least: 6, more: 14 } as const;
/** 等多久按一次喇叭 */
const PATIENCE = { first: 1.2, again: 4 } as const;

/** 開到你前面幾公尺開始有聲音 */
const COMING = 16;

interface Trip {
  readonly car: Vehicle;
  ahead: number;
  way: 1 | -1;
  waiting: number;
  resting: number;
}

/** 路上開過去的車：看到人會停、等不耐煩會按喇叭 */
export class Traffic {
  onHonk: (at: Spot) => void = () => undefined;
  /** 快要從第一個人（你）旁邊開過去了 */
  onPass: () => void = () => undefined;
  private readonly trips: Trip[];
  /** 你在沿路幾公尺的地方 */
  private middle = 130;

  constructor(
    garage: Garage,
    private readonly random: () => number,
  ) {
    const cars = [
      garage.build('sedan', { tint: '#e8e6e0' }),
      garage.build('pickup', { tint: '#a9c1d6' }),
    ];
    this.trips = cars.map((car, i) => ({
      car,
      ahead: 0,
      way: i % 2 === 0 ? 1 : -1,
      waiting: 0,
      resting: 4 + i * 12,
    }));
    for (const trip of this.trips) this.start(trip);
  }

  /** 路上的人和你騎的車在哪 */
  update(dt: number, people: readonly Spot[]): void {
    const spots = people.map((spot) => alongRoad(spot));
    this.middle = Math.min(ROAD.to, Math.max(ROAD.from, spots[0]?.ahead ?? this.middle));
    for (const trip of this.trips) {
      if (trip.resting > 0) {
        trip.resting -= dt;
        // 還沒輪到它出來，停在路的盡頭；時間到才一口氣開過來
        trip.car.speed = trip.resting > 0 ? 0 : SPEED;
        continue;
      }
      this.go(trip, dt, spots);
    }
  }

  /** 被你開走了，就不再自己跑；本來就沒人開的回 false */
  release(car: Vehicle): boolean {
    const i = this.trips.findIndex((trip) => trip.car === car);
    if (i >= 0) this.trips.splice(i, 1);
    return i >= 0;
  }

  private go(trip: Trip, dt: number, people: readonly { ahead: number; aside: number }[]): void {
    const { car, way } = trip;
    const [front] = car.spec.half;
    const stuck = people.some(({ ahead, aside }) => {
      const gap = (ahead - trip.ahead) * way - front / 10;
      return gap > -1 && gap < CAREFUL.ahead && Math.abs(aside - LANE * way) < CAREFUL.aside;
    });
    const change = stuck ? -PULL.stop * dt : PULL.go * dt;
    car.speed = Math.min(SPEED, Math.max(0, car.speed + change));
    if (stuck && car.speed === 0) this.honk(trip, dt);
    else trip.waiting = PATIENCE.first;
    this.pass(trip, people[0]?.ahead ?? Infinity, (car.speed * dt) / 10);
    trip.ahead += (car.speed * dt * way) / 10;
    if (Math.abs(trip.ahead - this.middle) > SPAN + 5) {
      trip.way = way === 1 ? -1 : 1;
      trip.resting = GAP.least + GAP.more * this.random();
      this.start(trip);
    } else this.put(trip);
  }

  /** 這一步剛好開到你前面十幾公尺 */
  private pass({ ahead, way }: Trip, you: number, step: number): void {
    const gap = (you - ahead) * way - COMING;
    if (gap >= 0 && gap < step) this.onPass();
  }

  private honk(trip: Trip, dt: number): void {
    trip.waiting -= dt;
    if (trip.waiting > 0) return;
    trip.waiting = PATIENCE.again;
    this.onHonk(trip.car.at);
  }

  private start(trip: Trip): void {
    trip.ahead = this.middle - SPAN * trip.way;
    trip.car.speed = SPEED;
    this.put(trip);
  }

  private put({ car, ahead, way }: Trip): void {
    const { x, z, along } = besideRoad(ahead, LANE * way);
    car.park({ x, z, heading: way === 1 ? along : along + Math.PI });
  }
}
