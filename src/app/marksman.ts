import type { Toy } from '../scene/aiming';
import type { Stage } from '../scene/stage';
import { find } from '../ui/dom';
import { showNote } from '../ui/note';
import type { Brawl } from './brawl';

interface World {
  readonly stage: Stage;
  readonly brawl: Brawl;
}
const FIRE = { sling: '射', gun: '噴', toss: '丟' } as const;
const SWAP = { sling: '水槍', gun: '彈弓', toss: '動作' } as const;

/** 瞄準時的按鈕：發射、換玩具、躲起來 */
export class Marksman {
  constructor(private readonly world: World) {}

  get on(): boolean {
    return this.world.stage.aiming.on;
  }

  /** 從選單拿玩具出來 */
  draw(toy: Toy): void {
    const { aiming } = this.world.stage;
    if (this.world.brawl.busy) return;
    aiming.start(toy);
    if (aiming.stance === 'toss') showNote('手上拿著東西，先放下');
    this.label();
  }

  toggle(): void {
    const { aiming } = this.world.stage;
    if (this.on) aiming.stop();
    else if (!this.world.brawl.busy) aiming.start();
    this.label();
  }

  /** 按下、放開發射；沒在瞄準就回 false，照平常的打 */
  fire(down: boolean): boolean {
    const { stage, brawl } = this.world;
    if (!this.on || brawl.busy) {
      stage.aiming.trigger(false);
      return false;
    }
    if (stage.aiming.trigger(down)) brawl.commit('throw');
    return true;
  }

  /** 換另一種玩具；手上拿著東西就不能換 */
  swap(): boolean {
    const { aiming } = this.world.stage;
    if (!this.on || aiming.stance === 'toss') return false;
    aiming.swap();
    this.label();
    return true;
  }

  hide(): void {
    if (!this.world.stage.aiming.hiding.toggle()) showNote('旁邊沒有牆或車子可以躲，走近一點');
  }

  /** 按鈕上寫什麼、準心亮不亮 */
  label(): void {
    const { aiming } = this.world.stage;
    const { stance } = aiming;
    const cross = find('cross');
    cross.hidden = !this.on;
    cross.classList.toggle('hot', aiming.marked);
    const aim = find('aim');
    aim.classList.toggle('on', this.on);
    aim.textContent = this.on ? '收' : '瞄準';
    find('act').textContent = this.on ? SWAP[stance] : '動作';
    if (this.on) find('hit').textContent = FIRE[stance];
    if (this.on || aiming.hiding.on) find('block').textContent = aiming.hiding.on ? '走出' : '躲';
  }
}
