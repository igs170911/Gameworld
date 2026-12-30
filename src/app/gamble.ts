import type { Dice, Outcome } from '../street/dice';
import { compare, nameOfPoints, pointsOf, rollDice } from '../street/dice';
import { Agenda } from '../street/agenda';
import type { TalkChoice } from '../ui/talkMenu';
import { choice, closeTalk, showTalk } from '../ui/talkMenu';
import type { World } from './brawl';
import type { Remark } from './chatter';
import { pickFresh } from './fresh';
import script from './stall.json';
import { VENDOR } from './strangers';

/** 老闆的台詞在 stall.json，每句都有錄音 */
type Saying = keyof typeof script;
/** 特別的點數，老闆會喊出來 */
const SHOUTS: Readonly<Record<string, Saying>> = { 十八啦: 'best', 一色: 'alike', 逼機: 'worst' };
/** 看完這把再繼續，要等幾秒 */
const PAUSE = { count: 1.7, again: 1.3 } as const;
/** 贏了拿兩根，輸了還是有一根 */
const PRIZE: Record<Exclude<Outcome, 'tie'>, number> = { win: 2, lose: 1 };

/** 跟老闆比「十八啦」：四顆骰子丟進碗公，點數大的贏 */
export class Gamble {
  playing = false;
  private agenda = new Agenda();
  /** 第幾次坐下來；走開以後，上一把的事就不算了 */
  private round = 0;

  constructor(
    private readonly world: World,
    /** 拿到幾根；回傳接下來能做的事 */
    private readonly award: (count: number) => readonly TalkChoice[],
  ) {}

  update(dt: number): void {
    this.agenda.update(dt);
  }

  /** 站到碗公前面，彎下去看 */
  start(): void {
    const { me, outing } = this.world.stage;
    const { stall } = outing;
    if (!stall) return;
    this.playing = true;
    this.round++;
    this.agenda = new Agenda();
    me.standAt(stall.counter.stand, stall.counter.bowl);
    me.lean.view = stall.view;
    this.say('invite');
    this.ask('四顆骰子，兩顆一樣才算點');
  }

  /** 換你擲 */
  private ask(title: string): void {
    this.show(title, [
      choice('擲骰子', () => {
        this.show('骰子在轉…');
        this.world.stage.me.perform('reach');
        this.roll((points) => {
          this.tally(points);
        });
      }),
    ]);
  }

  private tally(points: number | null): void {
    if (points === null) {
      this.say('none');
      this.ask('你：沒點，再擲一次');
      return;
    }
    const mine = `你：${nameOfPoints(points)}`;
    this.shout(points);
    this.show(mine);
    this.agenda.after(PAUSE.count, () => {
      this.say('mine');
      this.answer(points);
    });
  }

  /** 老闆擲到有點為止 */
  private answer(mine: number): void {
    const you = `你：${nameOfPoints(mine)}`;
    this.show(`${you}，老闆擲…`);
    this.world.stage.scuffle.person(VENDOR)?.gesture('reach');
    this.roll((his) => {
      this.show(`${you}，老闆：${nameOfPoints(his)}`);
      this.shout(his);
      this.agenda.after(PAUSE.again, () => {
        if (his === null) this.answer(mine);
        else this.settle(compare(mine, his), `${you}，老闆：${nameOfPoints(his)}`);
      });
    });
  }

  private settle(outcome: Outcome, score: string): void {
    this.say(outcome, outcome === 'win' ? 'surprise' : 'laugh');
    if (outcome === 'tie') {
      this.ask(`${score}，平手`);
      return;
    }
    const won = outcome === 'win';
    if (won) this.world.stage.me.perform('cheer');
    this.world.sound.make(won ? 'ring' : 'grab');
    this.show(`${score}，${won ? '你贏了，拿兩根' : '老闆贏，拿一根'}`, [
      choice('再比一把', () => {
        this.say('invite');
        this.ask('再來一把，你先擲');
      }),
      ...this.award(PRIZE[outcome]),
    ]);
  }

  private shout(points: number | null): void {
    const saying = SHOUTS[nameOfPoints(points)];
    if (saying) this.say(saying, 'surprise');
  }

  private roll(done: (points: number | null) => void): void {
    const dice: Dice = rollDice(Math.random);
    const { round } = this;
    this.world.sound.make('dice');
    this.world.stage.outing.stall?.roll(dice, () => {
      if (this.playing && this.round === round) done(pointsOf(dice));
    });
  }

  private show(title: string, choices: readonly TalkChoice[] = []): void {
    showTalk(title, choices, {
      close: () => {
        this.leave();
      },
    });
  }

  leave(): void {
    this.playing = false;
    this.agenda = new Agenda();
    this.world.stage.me.lean.view = null;
    closeTalk();
  }

  private say(what: Saying, mood: Remark['mood'] = 'laugh'): void {
    const text = pickFresh(script[what], Math.random);
    this.world.family.tell([{ seat: VENDOR, text, mood }]);
  }
}
