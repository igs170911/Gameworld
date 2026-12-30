import type { Seat } from '../rules/types';
import { propOf } from '../scene/props/catalog';
import type { Stage } from '../scene/stage';
import type { Touch } from '../scene/things';
import { thingOf } from '../scene/things';
import { showNote } from '../ui/note';
import type { TalkChoice } from '../ui/talkMenu';
import { choice } from '../ui/talkMenu';
import type { Brawl } from './brawl';
import type { Deeds } from './deeds';
import type { Driving } from './driving';
import type { Pranks } from './pranks';
import type { Snack } from './snack';
import { isStranger, VENDOR } from './strangers';
import { VERBS } from './touches';
import type { Wardrobe } from './wardrobe';

/** 送到嘴邊的 */
const EATEN: ReadonlySet<Touch['thing']> = new Set(['orange', 'seeds', 'cup']);

interface World {
  readonly stage: Stage;
  readonly deeds: Deeds;
  readonly brawl: Brawl;
  readonly pranks: Pranks;
  readonly wardrobe: Wardrobe;
  readonly driving: Driving;
  readonly snack: Snack;
}

/** 對一個人、一樣東西能做的每件事，做成選單 */
export class Options {
  private readonly stage: Stage;
  private readonly deeds: Deeds;
  private readonly brawl: Brawl;
  private readonly pranks: Pranks;
  private readonly wardrobe: Wardrobe;
  private readonly driving: Driving;
  private readonly snack: Snack;

  constructor({ stage, deeds, brawl, pranks, wardrobe, driving, snack }: World) {
    this.stage = stage;
    this.deeds = deeds;
    this.brawl = brawl;
    this.pranks = pranks;
    this.wardrobe = wardrobe;
    this.driving = driving;
    this.snack = snack;
  }

  /** 走動的時候，對人不只能說話 */
  forPerson(seat: Seat): readonly TalkChoice[] {
    const armed = this.stage.scuffle.hands.held !== null;
    const actions = [
      ...(seat === VENDOR ? this.snack.offers() : []),
      choice(armed ? '拿東西砸下去' : '打下去', () => {
        this.brawl.attack(seat);
      }),
      choice('推他一把', () => {
        this.brawl.attack(seat, 'push');
      }),
      ...(this.stage.scuffle.combat.unaware ? [this.ambush(seat)] : []),
      choice('搶劫', () => {
        this.pranks.rob(seat);
      }),
      // 路人身上沒有瓜子，也不會聽你的換衣服
      ...(isStranger(seat) ? [] : this.homely(seat)),
    ];
    if (!armed) return actions;
    const toss = choice('丟過去', () => {
      this.brawl.toss(seat);
    });
    return [toss, ...actions];
  }

  private ambush(seat: Seat): TalkChoice {
    return choice('從背後制伏', () => {
      this.brawl.attack(seat, 'takeDown');
    });
  }

  /** 只有家人才能這樣 */
  private homely(seat: Seat): readonly TalkChoice[] {
    const steal = choice('偷拿瓜子', () => {
      this.deeds.steal(seat);
    });
    return [steal, this.wardrobe.suggest(seat)];
  }

  /** 一樣東西能怎麼用：平常的用法、特別的用法、拿起來、打翻 */
  forThing(part: string, use: () => void): readonly TalkChoice[] {
    const thing = thingOf(part);
    if (thing === 'stall') return this.snack.offers();
    const choices: TalkChoice[] = [...this.driving.choices(part)];
    if (thing === 'cabinet')
      choices.push({
        label: '換衣服',
        choose: () => {
          this.wardrobe.open();
        },
      });
    if (thing)
      choices.push(
        choice(VERBS[thing], () => {
          if (thing !== 'seat') this.stage.me.perform(EATEN.has(thing) ? 'drink' : 'reach');
          use();
        }),
      );
    if (thing === 'seeds')
      choices.push(
        choice('抓一把就跑', () => {
          this.deeds.grab();
        }),
      );
    if (thing === 'packet')
      choices.push(
        choice('偷走紅包', () => {
          this.deeds.steal(2);
        }),
      );
    const prop = propOf(part);
    return prop === null || this.stage.scuffle.stock.occupied(prop)
      ? choices
      : [...choices, ...this.handling(prop)];
  }

  private handling(prop: string): readonly TalkChoice[] {
    const { scuffle } = this.stage;
    const knock = choice('打翻', () => {
      this.brawl.attack();
    });
    if (scuffle.hands.held !== null) return [knock];
    const lift = choice('拿起來', () => {
      if (scuffle.hands.take(prop)) showNote('拿好了，可以丟、可以打人');
    });
    return [lift, knock];
  }
}
