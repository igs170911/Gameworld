import type { CardId, Game } from '../rules/types';
import { layoutHand } from '../scene/handLayout';
import type { CardTable } from '../scene/cardTable';
import type { Stage } from '../scene/stage';
import { find } from '../ui/dom';
import { placeTags, renderBar, renderHand, renderTag } from '../ui/hud';
import { showResult } from '../ui/sheets';
import type { Sound } from '../ui/sound';
import { remarkOnScores, remarksOn, whileWaiting } from './chatter';
import type { Family } from './family';
import type { Move } from './mischief';
import type { ActionId, Happening } from './narration';
import { describeWaits, handOrder, nameOf, narrate, whatHappened, zodiacOf } from './narration';
import { viewResult } from './resultView';
import { save } from './storage';
import type { Table } from './table';
import { ME } from './table';

const PACE = { slow: 1500, normal: 950, fast: 450 } as const;
const DEAL_TIME = 1300;
const RESULT_WAIT = 4200;
const PATIENCE = 14_000;

interface Parts {
  readonly table: Table;
  readonly cards: CardTable;
  readonly stage: Stage;
  readonly sound: Sound;
  readonly family: Family;
}

/** 把牌局、3D 畫面、按鈕和聲音接起來，並控制節奏 */
export class Controller {
  playing = false;
  /** 桌子被掀了，等重新發牌 */
  private halted = false;
  private timer = 0;

  private readonly table: Table;
  private readonly cards: CardTable;
  private readonly stage: Stage;
  private readonly sound: Sound;
  private readonly family: Family;

  constructor({ table, cards, stage, sound, family }: Parts) {
    this.table = table;
    this.cards = cards;
    this.stage = stage;
    this.sound = sound;
    this.family = family;
  }

  /** 開始或接著玩 */
  start(): void {
    this.playing = true;
    this.resize();
    this.cards.sync(this.table.game, true);
    this.refresh();
    this.schedule(DEAL_TIME);
    this.sound.deal();
    const remark = remarkOnScores(this.table.scores, Math.random);
    if (remark) this.family.chat([remark]);
  }

  resize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    const area = layoutHand(width, height, 14);
    find('hand').style.height = `${area.height}px`;
    const bottom = height - find('bar').getBoundingClientRect().top;
    this.stage.resize(width, height, {
      top: height < 480 ? 0 : find('top').offsetHeight + 26,
      bottom,
    });
    document.documentElement.style.setProperty('--bar', `${bottom}px`);
    if (this.playing) this.renderCards();
  }

  placeTags(): void {
    const spots = this.stage.scuffle.actors.map(({ seat }) => {
      const { x, y, behind } = this.stage.sight.tagPoint(seat);
      return { seat, x: x * window.innerWidth, y: y * window.innerHeight, behind };
    });
    placeTags(spots);
  }

  readonly onAction = (action: ActionId): void => {
    this.step(() => {
      this.table.act(action);
    });
  };

  readonly onPick = (card: CardId): void => {
    this.step(() => {
      this.table.pick(card);
    });
  };

  /** 牌局以外的瓜子進出 */
  settle(move: Move): void {
    this.table.move(move);
    this.refresh();
    save(this.table.snapshot());
  }

  /** 桌子被掀了：牌局先停 */
  halt(): void {
    this.halted = true;
    window.clearTimeout(this.timer);
  }

  /** 這局不算，同一個莊家重新發牌 */
  redeal(): void {
    this.halted = false;
    this.table.redeal();
    save(this.table.snapshot());
    this.start();
  }

  private step(change: () => void): void {
    this.sound.unlock();
    if (this.halted) return;
    const before = this.table.game;
    change();
    if (this.table.game !== before) this.react(before);
    else this.refresh();
  }

  private react(before: Game): void {
    const { game } = this.table;
    const { what, seat } = whatHappened(before, game);
    this.playSound(what, seat);
    const remarks = remarksOn(game, what, seat, Math.random);
    if (what === 'discard' || what === 'draw') this.family.chat(remarks);
    else this.family.tell(remarks);
    if (what === 'discard') this.stage.play(seat);
    if (what === 'win') this.stage.celebrate();
    this.cards.sync(game, false);
    this.refresh();
    save(this.table.snapshot());
    this.schedule(PACE[this.table.settings.pace]);
  }

  private playSound(what: Happening, seat: number): void {
    if (what === 'win') this.sound[seat === ME ? 'win' : 'lose']();
    else if (what === 'discard') this.sound.slap();
    else if (what === 'draw') this.sound.draw();
    else if (what === 'drawn-game') this.sound.lose();
    else this.sound.claim();
  }

  private schedule(delay: number): void {
    window.clearTimeout(this.timer);
    if (this.table.game.phase.name === 'over') {
      this.timer = window.setTimeout(this.showResult, RESULT_WAIT);
    } else if (!this.table.waiting) {
      this.timer = window.setTimeout(this.advance, delay);
    } else this.timer = window.setTimeout(this.nag, PATIENCE);
  }

  private readonly advance = (): void => {
    // 有人離開位子就等他回來
    if (this.stage.someoneUp) {
      this.schedule(PACE.fast);
      return;
    }
    const before = this.table.game;
    this.table.advance();
    this.react(before);
  };

  /** 你想太久，家人會催 */
  private readonly nag = (): void => {
    this.family.chat(whileWaiting(Math.random));
    this.timer = window.setTimeout(this.nag, PATIENCE * 2);
  };

  private readonly showResult = (): void => {
    const { game, scores } = this.table;
    if (game.phase.name !== 'over') return;
    showResult(viewResult(game, game.phase.result, scores), () => {
      this.table.nextRound();
      save(this.table.snapshot());
      this.start();
    });
  };

  private refresh(): void {
    const { game, prompt, selected, scores } = this.table;
    game.players.forEach((player, seat) => {
      renderTag(seat, {
        name: nameOf(seat),
        dealer: seat === game.dealer,
        active: game.phase.name === 'act' && game.turn === seat,
        cards: player.hand.length,
        seeds: scores[seat] ?? 0,
      });
    });
    const { message, actions } = narrate(game, ME, prompt.choices, selected);
    renderBar(message, actions, this.onAction);
    find('wall').textContent = `牌堆 ${game.wall.length} 張`;
    find('waits').textContent = describeWaits(game, ME, selected);
    document.body.classList.toggle('my-turn', this.table.waiting);
    this.renderCards();
  }

  private renderCards(): void {
    const { game, selected } = this.table;
    const cards = game.phase.name === 'over' ? [] : handOrder(game, ME);
    const drawn = game.phase.name === 'act' && game.turn === ME ? game.phase.drawn : null;
    const area = layoutHand(window.innerWidth, window.innerHeight, cards.length);
    const top = find('hand').getBoundingClientRect().top;
    this.cards.setHand(cards, area, top, selected);
    const buttons = cards.flatMap((card, i) => {
      const slot = area.slots[i];
      const state = {
        card,
        label: zodiacOf(card),
        selected: card === selected,
        drawn: card === drawn,
      };
      return slot ? [{ ...state, ...slot }] : [];
    });
    renderHand(buttons, this.onPick);
  }
}
