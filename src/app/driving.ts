import type { Stage } from '../scene/stage';
import type { Touch } from '../scene/things';
import { thingOf } from '../scene/things';
import type { Motor } from '../ui/engine';
import { showNote } from '../ui/note';
import type { Sound } from '../ui/sound';
import type { TalkChoice } from '../ui/talkMenu';
import { choice } from '../ui/talkMenu';
import type { Brawl } from './brawl';
import { reactTo } from './touches';

type Ride = 'scooter' | 'bicycle' | 'car';

/** 自己家的車，騎走不算偷 */
const OURS: ReadonlySet<string> = new Set(['scooter1', 'scooter2']);
const BOARD: Readonly<Record<Ride, string>> = {
  scooter: '騎機車',
  bicycle: '騎腳踏車',
  car: '開車',
};
const MOTORS: Readonly<Record<Ride, Motor | null>> = {
  scooter: 'scooter',
  bicycle: null,
  car: 'car',
};
/** 搖桿推超過這個才算油門，轉彎時才不會誤踩煞車 */
const DEAD = 0.35;
/** 鍵盤同時按兩個方向會變小，補回來 */
const STEERING = 1.4;

interface World {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly brawl: Brawl;
}

const isRide = (thing: Touch['thing'] | null): thing is Ride => thing !== null && thing in BOARD;

/** 油門踩多少：有踩踏板聽踏板的，沒有就看搖桿 */
export function throttle(pedal: number, stick: number): number {
  if (pedal !== 0) return pedal;
  return Math.abs(stick) > DEAD ? Math.sign(stick) : 0;
}

/** 騎車、開車：上下車、油門、龍頭、喇叭 */
export class Driving {
  private part: string | null = null;
  private pedal = 0;
  private stick = { ahead: 0, aside: 0 };

  constructor(private readonly world: World) {}

  get on(): boolean {
    return this.world.stage.me.riding;
  }

  /** 走近一台車能做什麼；不是車就是空的 */
  choices(part: string): readonly TalkChoice[] {
    const thing = thingOf(part);
    if (!isRide(thing)) return [];
    return [
      choice(BOARD[thing], () => {
        this.approach(part, thing);
      }),
      choice('踢一腳', () => {
        this.world.brawl.attack();
      }),
    ];
  }

  /** 走近時按鈕上的字 */
  verb(part: string): string | null {
    const thing = thingOf(part);
    return isRide(thing) ? BOARD[thing] : null;
  }

  leave(): void {
    this.world.stage.outing.ride(null);
    this.sync();
  }

  honk(): void {
    const touch = this.part === null ? null : this.world.stage.outing.touch(this.part);
    if (touch) this.world.sound.make(reactTo(touch, Math.random).noise);
  }

  steer(ahead: number, aside: number): void {
    this.stick = { ahead, aside };
    this.push();
  }

  press(pedal: number): void {
    this.pedal = pedal;
    this.push();
  }

  /** 每格叫一次：被撞倒、進屋也會下車，畫面和引擎聲要跟著 */
  update(): void {
    this.sync();
    if (this.on) this.world.sound.rev(this.world.stage.me.effort);
  }

  /** 車上有人在開，就先把他拉下來 */
  private approach(part: string, thing: Ride): void {
    const { stage } = this.world;
    if (stage.scuffle.hands.held !== null) stage.scuffle.drop();
    const robbing = stage.outing.hijack(part, () => {
      this.board(part, thing);
    });
    if (!robbing) this.board(part, thing);
  }

  private board(part: string, thing: Ride): void {
    const { stage, sound, brawl } = this.world;
    stage.outing.ride(part);
    if (!this.on) return;
    this.part = part;
    sound.drive(MOTORS[thing]);
    this.sync();
    if (OURS.has(part)) showNote('騎阿嬤家的車出去繞繞');
    else {
      showNote('這是別人的車耶');
      brawl.commit('steal');
    }
  }

  private push(): void {
    const { ahead, aside } = this.stick;
    if (!this.on) this.world.stage.steer(ahead, aside);
    else {
      const turn = Math.max(-1, Math.min(1, aside * STEERING));
      this.world.stage.steer(throttle(this.pedal, ahead), turn);
    }
  }

  private sync(): void {
    if (document.body.classList.contains('riding') === this.on) return;
    document.body.classList.toggle('riding', this.on);
    if (!this.on) {
      this.part = null;
      this.pedal = 0;
      this.world.sound.drive(null);
    }
    this.push();
  }
}
