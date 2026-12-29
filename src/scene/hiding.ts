import type { Nook } from './cover';
import { nookNear, peekFrom } from './cover';
import type { Presence } from './presence';
import type { Spot } from './terrain';

/** 停下來多久才背貼回牆上 */
const SETTLE = 0.12;
/** 走多慢算停著 */
const STILL = 0.8;

/** 躲在牆邊、車後面：貼著走，瞄準的時候探出去，放下就縮回來 */
export class Hiding {
  private nook: Nook | null = null;
  private peek: Spot | null = null;
  private still = 0;

  constructor(private readonly me: Presence) {}

  get on(): boolean {
    return this.nook !== null;
  }

  /** 縮在後面，丟過來的東西打不到 */
  get safe(): boolean {
    return this.nook !== null && this.peek === null;
  }

  /** 躲起來，或走出來；附近沒有東西可以躲就回 false */
  toggle(): boolean {
    if (this.nook) {
      this.leave();
      return true;
    }
    const { me } = this;
    const nook = me.busy ? null : nookNear(me.at);
    if (!nook) return false;
    this.nook = nook;
    this.peek = null;
    this.still = 0;
    me.sidle.rail = nook;
    if (nook.low) me.pose('crouch');
    return true;
  }

  leave(): void {
    if (!this.nook) return;
    this.nook = this.peek = null;
    this.me.sidle.rail = null;
    if (!this.me.down) this.me.pose('stand');
  }

  update(dt: number, aiming: boolean): void {
    const { me, nook } = this;
    me.hidden = this.safe;
    if (!nook) return;
    // 推開牆走掉、被打倒、掉進水裡
    if (me.sidle.rail === null || me.down || me.swim.on || me.riding) {
      this.leave();
      return;
    }
    if (aiming) this.lookOut(nook, dt);
    else this.tuck(nook, dt);
  }

  private lookOut(nook: Nook, dt: number): void {
    const { me } = this;
    if (!this.peek) {
      this.peek = peekFrom(nook, me.at, me.sidle.facing ?? me.heading);
      me.pose('stand');
    }
    me.glideTo(this.peek, dt);
  }

  /** 縮回來，背貼著牆 */
  private tuck(nook: Nook, dt: number): void {
    const { me } = this;
    this.peek = null;
    if (me.speed > STILL) {
      this.still = 0;
      return;
    }
    this.still += dt;
    me.glideTo(nearestOn(nook, me.at), dt);
    if (this.still < SETTLE || me.busy) return;
    const rest = nook.low ? 'crouch' : 'lean';
    if (me.posture !== rest) me.pose(rest);
    // 背對著牆；面對牆蹲著，膝蓋會穿過去
    me.face(nook.heading);
  }
}

/** 貼著牆的那條線上，離你最近的一點 */
function nearestOn({ ends: [a, b] }: Nook, { x, z }: Spot): Spot {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = Math.max(0.01, dx * dx + dz * dz);
  const share = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / long));
  return { x: a.x + dx * share, z: a.z + dz * share };
}
