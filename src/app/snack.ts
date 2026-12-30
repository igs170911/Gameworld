import { Agenda } from '../street/agenda';
import { showNote } from '../ui/note';
import type { TalkChoice } from '../ui/talkMenu';
import { choice } from '../ui/talkMenu';
import type { Brawl, World } from './brawl';
import type { Remark } from './chatter';
import { pickFresh } from './fresh';
import { Gamble } from './gamble';
import script from './stall.json';
import { VENDOR } from './strangers';

/** 吃下去幾秒才咬到 */
const BITE = 0.9;

interface Shop extends World {
  readonly brawl: Brawl;
}

/** 香腸攤：買香腸、跟老闆擲骰子、吃掉，或搶了就跑 */
export class Snack {
  /** 身上有幾根 */
  private count = 0;
  private frying = false;
  private readonly agenda = new Agenda();

  private readonly gamble: Gamble;

  constructor(private readonly world: Shop) {
    this.gamble = new Gamble(world, (count) => {
      this.count += count;
      return this.bites();
    });
  }

  /** 在攤子前面能做的事 */
  offers(): readonly TalkChoice[] {
    return [
      choice('跟老闆擲骰子', () => {
        this.serve(() => {
          this.gamble.start();
        });
      }),
      choice('買一根香腸', () => {
        this.serve(() => {
          this.buy();
        });
      }),
      ...this.bites(),
      choice('搶一根就跑', () => {
        this.snatch();
      }),
    ];
  }

  /** 身上有香腸才能吃 */
  bites(): readonly TalkChoice[] {
    if (this.count === 0) return [];
    return [
      choice(`吃香腸（${this.count} 根）`, () => {
        this.eat();
      }),
    ];
  }

  update(dt: number): void {
    this.agenda.update(dt);
    const { stage, sound, brawl } = this.world;
    const near = stage.outing.stall?.near(stage.me.at) ?? false;
    if (near !== this.frying) sound.fry((this.frying = near));
    // 走開、打起來，這把就不算了
    const { gamble } = this;
    gamble.update(dt);
    if (gamble.playing && (stage.me.speed > 1 || brawl.busy || !this.open)) gamble.leave();
  }

  /** 老闆站在攤子後面，沒有在追人 */
  private get open(): boolean {
    const vendor = this.world.stage.scuffle.person(VENDOR);
    return vendor !== null && vendor.ready && vendor.temper.seated;
  }

  private serve(sell: () => void): void {
    if (this.open) sell();
    else showNote('老闆不在攤子上，等他回來');
  }

  private say(what: 'sold' | 'stolen', mood: Remark['mood']): void {
    const text = pickFresh(script[what], Math.random);
    this.world.family.tell([{ seat: VENDOR, text, mood }]);
  }

  private buy(): void {
    const { stage, sound } = this.world;
    if (!stage.me.perform('reach')) return;
    stage.scuffle.person(VENDOR)?.gesture('reach');
    sound.make('grab');
    this.count++;
    this.say('sold', 'laugh');
    showNote('付錢買了一根香腸，按「動作」吃');
  }

  private eat(): void {
    this.gamble.leave();
    if (!this.world.stage.me.perform('snack')) return;
    this.count--;
    this.agenda.after(BITE, () => {
      this.world.sound.make('crunch');
      showNote(this.count > 0 ? `好香！還有 ${this.count} 根` : '好香！配一口蒜頭最對味');
    });
  }

  private snatch(): void {
    const { stage, sound, brawl } = this.world;
    if (!stage.me.perform('reach')) return;
    sound.make('grab');
    this.count++;
    showNote('搶到一根香腸，快跑！');
    this.say('stolen', 'surprise');
    brawl.commit('steal');
    if (this.open) stage.scuffle.person(VENDOR)?.temper.provoke();
  }
}
