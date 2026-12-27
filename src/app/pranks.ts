import type { Seat } from '../rules/types';
import { Agenda } from '../street/agenda';
import { showNote } from '../ui/note';
import type { Brawl, World } from './brawl';
import { someone, speak } from './chatter';
import { nameOf } from './narration';
import { isStranger, lootOf } from './strangers';
import { ME } from './table';

const FAMILY = [1, 2, 3] as const;
const PRICE = 5;
const LOOT = { least: 8, more: 8 } as const;
const TIMES = { handOver: 1.3, flip: 0.6, cleanUp: 4.5 } as const;
const TABLE_REACH = 11;

interface Mischief extends World {
  readonly brawl: Brawl;
  /** 桌子被掀了：停下牌局、重新發牌 */
  readonly halt: () => void;
  readonly redeal: () => void;
}

/** 大一點的惡作劇：搶劫、放鞭炮、掀桌 */
export class Pranks {
  private readonly agenda = new Agenda();
  private readonly brawl: Brawl;

  constructor(private readonly world: Mischief) {
    this.brawl = world.brawl;
  }

  /** 舉手！瓜子交出來 */
  rob(seat: Seat): void {
    const { stage, sound, family, settle } = this.world;
    if (this.brawl.busy) return;
    stage.scuffle.person(seat)?.temper.threaten();
    stage.me.pose('guard');
    family.tell([speak(seat, 'mugged', Math.random)]);
    this.agenda.after(TIMES.handOver, () => {
      sound.make('grab');
      if (isStranger(seat)) showNote(`搶到${nameOf(seat)}${lootOf(Math.random)}`);
      else {
        const seeds = LOOT.least + Math.floor(Math.random() * LOOT.more);
        settle({ from: seat, to: ME, seeds });
        showNote(`搶到${nameOf(seat)} ${seeds} 顆瓜子`);
      }
      stage.me.pose('stand');
      this.brawl.commit('rob');
    });
  }

  crackers(): void {
    if (this.world.stage.arsenal.takeCrackers()) showNote('拿好鞭炮了，按「丟」點火丟出去');
    else showNote('手上要先空出來');
  }

  /** 掀桌：這局不算，每家賠一點 */
  flip(): void {
    const { stage, sound, family, settle, halt, redeal } = this.world;
    const { me, scuffle } = stage;
    if (this.brawl.busy) return;
    if (Math.hypot(me.at.x, me.at.z) > TABLE_REACH) {
      showNote('走近牌桌才掀得到');
      return;
    }
    me.turnTo({ x: 0, z: 0 });
    if (!me.perform('hook')) return;
    halt();
    this.agenda.after(TIMES.flip, () => {
      stage.flip();
      sound.make('flip');
      showNote(`掀桌！這局不算，賠每家 ${PRICE} 顆瓜子`);
      for (const seat of FAMILY) settle({ from: ME, to: seat, seeds: PRICE });
      family.tell([speak(someone(Math.random), 'flip', Math.random)]);
      this.brawl.commit('flip');
    });
    this.agenda.after(TIMES.flip + TIMES.cleanUp, () => {
      scuffle.tidy();
      redeal();
    });
  }

  update(dt: number): void {
    this.agenda.update(dt);
  }
}
