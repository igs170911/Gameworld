import { Agenda } from '../../street/agenda';
import type { Presence } from '../presence';
import type { Scuffle } from '../scuffle';
import type { Spot } from '../terrain';
import type { Driver } from './driver';
import type { Traffic } from './traffic';
import type { Vehicle } from './vehicle';

/** 動作做到第幾秒司機被拉出來、第幾秒你坐進去 */
const WHEN = { out: 0.62, in: 1.35 } as const;
/** 司機跌在離車門多遠的地方：往外、往車尾 */
const FLUNG = { out: 4.5, back: 4 } as const;
/** 走到車門邊最多等幾秒 */
const PATIENCE = 1.2;
/** 司機還在附近，這台車上就沒有別人了 */
const NEARBY = 200;

interface World {
  readonly me: Presence;
  readonly traffic: Traffic;
  readonly driver: Driver;
}

interface Job {
  readonly car: Vehicle;
  readonly scuffle: Scuffle;
  readonly done: () => void;
  waiting: number;
}

/** 搶車：走到車門邊、把司機拉下來、自己坐進去 */
export class Hijack {
  private readonly agenda = new Agenda();
  private job: Job | null = null;

  constructor(private readonly world: World) {}

  /** 開始搶；車上沒有人就回 false，直接上車就好 */
  start(car: Vehicle, scuffle: Scuffle, done: () => void): boolean {
    const { me, traffic } = this.world;
    if (!traffic.release(car)) return false;
    car.speed = 0;
    this.job = { car, scuffle, done, waiting: PATIENCE };
    me.walkTo(car.doorBeside(me.at));
    return true;
  }

  update(dt: number): void {
    const { job } = this;
    this.agenda.update(dt);
    if (!job) return;
    job.waiting -= dt;
    if (!this.world.me.arrived && job.waiting > 0) return;
    this.job = null;
    this.pull(job);
  }

  private pull({ car, scuffle, done }: Job): void {
    const { me } = this.world;
    const door = car.doorBeside(me.at);
    me.standAt(door, car.at);
    if (!me.perform('yank')) return;
    this.agenda.after(WHEN.out, () => {
      this.fling(car, door, scuffle);
    });
    this.agenda.after(WHEN.in, done);
  }

  /** 司機往車尾那邊跌出去 */
  private fling({ at, heading }: Vehicle, door: Spot, scuffle: Scuffle): void {
    const { me, driver } = this.world;
    if (!driver.driving && Math.hypot(driver.at.x - me.at.x, driver.at.z - me.at.z) < NEARBY)
      return;
    const [ux, uz] = [Math.sin(heading), Math.cos(heading)];
    const side = Math.sign((door.x - at.x) * uz - (door.z - at.z) * ux) * FLUNG.out;
    const spot = {
      x: door.x + uz * side - ux * FLUNG.back,
      z: door.z - ux * side - uz * FLUNG.back,
    };
    driver.tumble(spot, at);
    scuffle.onFracas({ kind: 'temper', seat: driver.actor.seat, what: 'down' });
  }
}
