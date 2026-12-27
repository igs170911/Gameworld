import type { Seat } from '../rules/types';
import type { Fracas } from '../scene/scuffle';
import type { Stage } from '../scene/stage';
import { Agenda } from '../street/agenda';
import type { Crime } from '../street/wanted';
import { MOST_STARS, Wanted } from '../street/wanted';
import { Vitals } from '../street/vitals';
import { showNote } from '../ui/note';
import type { Noise, Sound } from '../ui/sound';
import { renderStreet, showVerdict } from '../ui/street';
import { someone, speak } from './chatter';
import type { Family } from './family';
import type { Topic } from './lines';
import type { Move } from './mischief';
import { ME } from './table';

const [UNCLE, GRANDMA, COUSIN] = [1, 2, 3] as const;
/** 幾顆星的時候，誰會站起來 */
const TEMPERS = [
  { stars: 2, seat: UNCLE },
  { stars: 3, seat: GRANDMA },
  { stars: 4, seat: COUSIN },
] as const;
const LANDING: Record<Extract<Fracas, { kind: 'landed' }>['stuff'], Noise> = {
  wood: 'crash',
  metal: 'clang',
  soft: 'thud',
  china: 'thud',
  paper: 'draw',
};
const PRICE = { floored: 10, busted: 8 } as const;
const TIMES = { verdict: 3.4, corner: 1 } as const;
const NEAR = 6;

export interface World {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly family: Family;
  readonly settle: (move: Move) => void;
}

/** 屋裡打起來的規矩：星星、血量、被打趴、被抓到 */
export class Brawl {
  private readonly wanted = new Wanted();
  private readonly vitals = new Vitals();
  private readonly agenda = new Agenda();
  /** 正在演被打趴或被抓到，什麼都不能做 */
  busy = false;
  private cornered = 0;

  constructor(private readonly world: World) {
    world.stage.scuffle.onFracas = (what) => {
      this.hear(what);
    };
  }

  /** 站起來開始亂跑，或坐回去打牌；坐下就既往不咎 */
  begin(walking: boolean): void {
    const { scuffle } = this.world.stage;
    scuffle.over = !walking;
    this.vitals.heal();
    this.wanted.clear();
    if (!walking) scuffle.tidy();
    this.draw();
  }

  attack(seat?: Seat): void {
    if (this.busy) return;
    const { stage } = this.world;
    const spot = seat === undefined ? null : stage.scuffle.person(seat)?.actor.whereabouts;
    if (spot) stage.me.turnTo(spot);
    stage.scuffle.attack();
  }

  toss(seat?: Seat): void {
    if (this.busy || !this.world.stage.scuffle.throw(seat)) return;
    this.commit('throw');
  }

  /** 乖乖抱頭蹲下認錯 */
  surrender(): void {
    if (this.busy) return;
    if (this.wanted.stars === 0) {
      showNote('你又沒做壞事');
      return;
    }
    this.punish('被抓到了', 'busted');
    this.world.stage.me.pose('cower');
    this.world.family.tell([speak(someone(Math.random), 'bust', Math.random)]);
  }

  /** 做了壞事：加星星，夠多就有人站起來追 */
  commit(crime: Crime): void {
    this.wanted.commit(crime);
    if (this.world.stage.scuffle.over) return;
    for (const { stars, seat } of TEMPERS) {
      const folk = this.world.stage.scuffle.person(seat);
      if (this.wanted.stars >= stars && folk?.ready) folk.temper.provoke();
    }
  }

  update(dt: number): void {
    this.agenda.update(dt);
    this.wanted.update(dt);
    this.vitals.update(dt);
    this.corner(dt);
    this.draw();
  }

  /** 蹲著被追上的人堵到，就算投降 */
  private corner(dt: number): void {
    const { me, scuffle } = this.world.stage;
    const caught = scuffle.folk.some(({ temper, at }) => {
      const near = Math.hypot(at.x - me.at.x, at.z - me.at.z) < NEAR;
      return near && (temper.phase === 'chasing' || temper.phase === 'striking');
    });
    this.cornered = caught && me.posture === 'crouch' ? this.cornered + dt : 0;
    if (this.cornered > TIMES.corner) this.surrender();
  }

  private draw(): void {
    renderStreet(this.wanted.stars, this.vitals.hearts, MOST_STARS);
  }

  /** 演一下結果，過幾秒重新開始 */
  private punish(title: string, why: 'floored' | 'busted'): void {
    const { stage, settle } = this.world;
    const seeds = PRICE[why];
    this.busy = true;
    this.cornered = 0;
    stage.scuffle.over = true;
    stage.scuffle.drop();
    settle({ from: ME, to: someone(Math.random), seeds });
    showVerdict(title, `${why === 'busted' ? '抱頭蹲好，' : ''}賠 ${seeds} 顆瓜子`);
    this.agenda.after(TIMES.verdict, () => {
      showVerdict(null);
      if (why === 'floored') stage.me.recover();
      else stage.me.pose('stand');
      this.busy = false;
      this.begin(true);
    });
  }

  private hear(what: Fracas): void {
    const { sound } = this.world;
    if (what.kind === 'landed') sound.make(LANDING[what.stuff]);
    else if (what.kind === 'struck') this.struck(what.seat, what.by);
    else if (what.kind === 'temper') this.outburst(what.seat, what.what);
    else if (what.kind === 'hurt') this.hurt();
    else if (what.kind === 'whoosh') sound.make('whoosh');
    else if (what.kind === 'bang') this.uproar('bang', 'crackers');
    else this.uproar('smash', 'smash');
  }

  /** 打破東西、放鞭炮：全家都聽到了 */
  private uproar(topic: 'bang' | 'smash', noise: Noise): void {
    const { sound, family } = this.world;
    sound.make(noise);
    family.chat([speak(someone(Math.random), topic, Math.random)]);
    this.commit(topic);
  }

  private struck(seat: Seat, by: 'fist' | 'thing'): void {
    this.world.sound.make(by === 'fist' ? 'punch' : 'smack');
    this.world.family.chat([speak(seat, by === 'fist' ? 'hurt' : 'hit', Math.random)]);
    this.commit('hit');
  }

  private outburst(seat: Seat, what: Extract<Fracas, { kind: 'temper' }>['what']): void {
    const { sound, family, stage } = this.world;
    const talk = (topic: Topic): void => {
      family.tell([speak(seat, topic, Math.random)]);
    };
    if (what === 'down') {
      sound.make('fall');
      talk('floored');
      this.commit('floor');
    } else if (what === 'woke') talk('revived');
    else if (what === 'stood' && !stage.scuffle.over) talk('fight');
  }

  private hurt(): void {
    const { stage, sound } = this.world;
    if (this.busy) return;
    sound.make('smack');
    stage.me.flinch();
    if (!this.vitals.hurt()) return;
    sound.make('fall');
    this.punish('你被打趴了', 'floored');
    stage.me.collapse();
  }
}
