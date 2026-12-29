import type { Folk, Opponent } from '../folk';
import type { Spot } from '../terrain';
import { Stroller } from './stroller';

/** 還坐在車裡的時候，先放在誰都碰不到的地方 */
const ABOARD: Spot = { x: 1e6, z: 1e6 };
/** 被拉下車，一下就跌坐在地上 */
const YANKED = 9;

/** 開車的人：平常在車裡看不到，被你拉下車才出現，爬起來會追你 */
export class Driver extends Stroller {
  private aboard = true;

  get driving(): boolean {
    return this.aboard;
  }

  override update(dt: number, time: number, foe: Opponent): ReturnType<Folk['update']> {
    if (!this.aboard) return super.update(dt, time, foe);
    this.at = ABOARD;
    this.target.position.set(ABOARD.x, 0, ABOARD.z);
    this.actor.whereabouts = { ...ABOARD, y: 0 };
    if (this.figure) this.figure.group.visible = false;
    return null;
  }

  /** 被拉到車門外面，往後跌在地上，臉還朝著車子 */
  tumble(at: Spot, car: Spot): void {
    this.aboard = false;
    this.at = at;
    this.face(car);
    if (this.figure) this.figure.group.rotation.y = this.heading;
    this.temper.hurt(YANKED);
  }
}
