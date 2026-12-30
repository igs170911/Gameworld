import type * as THREE from 'three';
import type { Fighter } from '../fists';
import type { Presence } from '../presence';
import type { Scuffle } from '../scuffle';
import type { Stock } from '../stock';
import type { Spot } from '../terrain';
import type { Touch } from '../things';
import { thingOf } from '../things';
import type { Clutter } from './clutter';
import type { Driver } from './driver';
import type { Garage } from './garage';
import { Hijack } from './hijack';
import type { Traffic } from './traffic';
import type { Vehicle } from './vehicle';
import { HARD } from './vehicle';

/** 多遠還聽得到喇叭 */
const EARSHOT = 600;
/** 被車撞到有多痛：一下就倒 */
const RAM = 9;

type Outside = 'scooter' | 'car' | 'bicycle' | 'altar' | 'stall';
const OUTSIDE: ReadonlySet<string> = new Set<Outside>([
  'scooter',
  'car',
  'bicycle',
  'altar',
  'stall',
]);
const isOutside = (thing: string): thing is Outside => OUTSIDE.has(thing);

interface World {
  readonly me: Presence;
  readonly garage: Garage;
  readonly clutter: Clutter;
  readonly traffic: Traffic;
  readonly driver: Driver | null;
}
/** 撞到人以後，車子剩多快 */
const THUMP = 0.45;
/** 車頭離人多近就算撞到 */
const BUMPER = 2.4;

/** 路邊能動的東西：雜物、停著的車、開過去的車 */
export class Roadside implements Stock {
  onNoise: Stock['onNoise'] = () => undefined;
  /** 東西掉進埤塘 */
  plunk: NonNullable<Stock['plunk']> = () => undefined;
  /** 你正在騎哪一台 */
  private riding: Vehicle | null = null;

  private readonly robbery: Hijack | null;

  constructor(private readonly world: World) {
    const { me, traffic, driver } = world;
    this.robbery = driver && new Hijack({ me, traffic, driver });
    world.traffic.onHonk = (at) => {
      if (this.hears(at)) this.onNoise('honk');
    };
    world.traffic.onPass = () => {
      this.onNoise('pass');
    };
  }

  loose(): THREE.Mesh[] {
    return this.world.clutter.loose();
  }

  /** 踢車子：晃一下，汽車還會叫 */
  bump(me: Fighter): 'metal' | null {
    const vehicle = this.world.garage.ahead(me);
    if (!vehicle) return null;
    if (vehicle.spec.alarm && !vehicle.alarmed) this.onNoise('alarm');
    vehicle.knock();
    return 'metal';
  }

  occupied(): boolean {
    return false;
  }

  /** 按喇叭、拜土地公 */
  touch(part: string): Touch | null {
    const thing = thingOf(part);
    return thing !== null && isOutside(thing) ? { thing } : null;
  }

  /** 借你騎；null 是下車 */
  lend(part: string | null): Vehicle | null {
    this.riding?.occupy(false);
    this.riding = part === null ? null : this.world.garage.find(part);
    const { riding, world } = this;
    if (!riding) return null;
    world.traffic.release(riding);
    riding.occupy(true);
    riding.onCrash = () => {
      this.onNoise('crash');
    };
    return riding;
  }

  /** 車上有人在開，就先把他拉下來，坐好了再通知；沒有人就回 false */
  hijack(part: string, scuffle: Scuffle, done: () => void): boolean {
    const car = this.world.garage.find(part);
    return car !== null && (this.robbery?.start(car, scuffle, done) ?? false);
  }

  update(dt: number, scuffle: Scuffle): void {
    this.robbery?.update(dt);
    const { me, garage, clutter, traffic } = this.world;
    traffic.update(dt, [me.at, ...scuffle.folk.map(({ at }) => at)]);
    garage.update(dt);
    clutter.update(dt);
    this.dash(scuffle);
    const { riding } = this;
    if (!riding || Math.abs(riding.speed) < HARD) return;
    const { heading, speed } = riding;
    for (const folk of scuffle.folk)
      if (folk.temper.awake && riding.covers(folk.at, 1.5)) {
        folk.launch(speed < 0 ? heading + Math.PI : heading);
        scuffle.combat.hurt(folk, RAM, 'thing');
        riding.speed *= THUMP;
      }
    scuffle.plough({ heading, speed, covers: (spot) => riding.covers(spot, 1) });
  }

  /** 衝到馬路上，被開過來的車撞到 */
  private dash(scuffle: Scuffle): void {
    const { me, garage } = this.world;
    if (me.riding || me.posture === 'lying' || scuffle.over) return;
    const car = garage.vehicles.find((one) => one.speed > HARD && one.covers(me.at, BUMPER));
    if (!car) return;
    scuffle.onFracas({ kind: 'rammed', heading: car.heading });
    car.speed = 0;
  }

  private hears({ x, z }: Spot): boolean {
    const { at } = this.world.me;
    return Math.hypot(x - at.x, z - at.z) < EARSHOT;
  }
}
