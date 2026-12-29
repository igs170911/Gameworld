import type { Seat } from '../rules/types';
import type { Fracas } from '../scene/fracas';
import type { Stage } from '../scene/stage';
import { Agenda } from '../street/agenda';
import type { Crime } from '../street/wanted';
import { MOST_STARS, Wanted } from '../street/wanted';
import { Vitals } from '../street/vitals';
import { showNote } from '../ui/note';
import type { Noise, Sound } from '../ui/sound';
import { renderStreet, showVerdict } from '../ui/street';
import { someone, speak } from './chatter';
import { passerby } from './strangers';
import type { Family } from './family';
import type { Topic } from './lines';
import type { Move } from './mischief';
import { LANDING, STREET } from './noises';
import { ME } from './table';
import { whoSteps } from './backup';

const PRICE = { floored: 10, busted: 8 } as const;
const TIMES = { verdict: 3.4, corner: 1, sprawl: 2.8 } as const;
/** 被車撞掉幾顆心 */
const TRAFFIC = 3;
const NEAR = 8.5;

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
    world.stage.onFracas = (what) => {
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

  /** 對這個人（或面前的人）動手；沒說怎麼打就是揮拳 */
  attack(seat?: Seat, how: 'attack' | 'push' | 'takeDown' = 'attack'): void {
    if (this.busy) return;
    const { me, scuffle } = this.world.stage;
    const spot = seat === undefined ? null : scuffle.person(seat)?.actor.whereabouts;
    if (spot) me.turnTo(spot);
    scuffle.combat[how]();
  }

  /** 按住擋、放開收手；走著按是閃開 */
  guard(on: boolean): void {
    if (!this.busy) this.world.stage.scuffle.combat.guard.hold(on);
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
    this.world.family.tell([speak(this.witness(), 'bust', Math.random)]);
  }

  /** 做了壞事：加星星，夠多就有人站起來追 */
  commit(crime: Crime): void {
    this.wanted.commit(crime);
    if (this.world.stage.scuffle.over) return;
    for (const seat of whoSteps(this.wanted.stars, this.outside)) {
      const folk = this.world.stage.scuffle.person(seat);
      if (folk?.ready) folk.temper.provoke();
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
    const { stage } = this.world;
    this.busy = true;
    this.cornered = 0;
    stage.scuffle.over = true;
    stage.scuffle.drop();
    showVerdict(title, `${why === 'busted' ? '抱頭蹲好，' : ''}${this.pay(PRICE[why])}`);
    this.agenda.after(TIMES.verdict, () => {
      showVerdict(null);
      if (why === 'floored') stage.me.recover();
      else stage.me.pose('stand');
      this.busy = false;
      this.begin(true);
    });
  }

  /** 在家賠瓜子；路人不收瓜子，道歉就好 */
  private pay(seeds: number): string {
    if (this.outside) return '跟大家說對不起';
    this.world.settle({ from: ME, to: someone(Math.random), seeds });
    return `賠 ${seeds} 顆瓜子`;
  }

  private get outside(): boolean {
    return this.world.stage.outing.out;
  }

  /** 旁邊隨便一個人 */
  private witness(): Seat {
    return this.outside ? passerby(Math.random) : someone(Math.random);
  }

  private hear(what: Fracas): void {
    const { sound } = this.world;
    if (what.kind === 'landed') sound.make(LANDING[what.stuff]);
    else if (what.kind === 'struck') this.struck(what.seat, what.by);
    else if (what.kind === 'temper') this.outburst(what.seat, what.what);
    else if (what.kind === 'hurt') this.hurt();
    else if (what.kind === 'rammed') this.rammed(what.heading);
    else if ('seat' in what) this.manhandle(what);
    else if (what.kind === 'bang') this.uproar('bang', 'crackers');
    else if (what.kind === 'broke') this.uproar('smash', 'smash');
    else sound.make(STREET[what.kind]);
  }

  /** 打破東西、放鞭炮：全家都聽到了 */
  private uproar(topic: 'bang' | 'smash', noise: Noise): void {
    const { sound, family } = this.world;
    sound.make(noise);
    family.chat([speak(this.witness(), topic, Math.random)]);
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

  /** 被推、被勒住、被噴得一身濕：會叫，也算動手 */
  private manhandle({
    kind,
    seat,
  }: Extract<Fracas, { kind: 'shoved' | 'grabbed' | 'drenched' }>): void {
    const { sound, family } = this.world;
    sound.make(kind === 'grabbed' ? 'grab' : 'thud');
    family.chat([speak(seat, kind === 'grabbed' ? 'mugged' : 'hurt', Math.random)]);
    this.commit(kind === 'drenched' ? 'throw' : 'hit');
  }

  /** 被車撞飛：很痛，沒被打趴就自己爬起來 */
  private rammed(heading: number): void {
    const { stage, sound } = this.world;
    if (this.busy) return;
    sound.make('dent');
    stage.scuffle.drop();
    stage.me.fling(heading);
    if (this.vitals.hurt(TRAFFIC)) {
      this.punish('你被車撞了', 'floored');
      return;
    }
    this.busy = true;
    this.agenda.after(TIMES.sprawl, () => {
      stage.me.recover();
      this.busy = false;
    });
  }

  private hurt(): void {
    const { stage, sound } = this.world;
    if (this.busy) return;
    sound.make('smack');
    stage.me.flinch();
    if (!this.vitals.hurt()) return;
    sound.make('fall');
    stage.outing.ride(null);
    this.punish('你被打趴了', 'floored');
    stage.me.collapse();
  }
}
