import type { Folk } from './folk';
import type { Fracas } from './fracas';
import { bearing, between } from './knock';
import type { Gesture } from './people/performer';
import type { Presence } from './presence';
import type { Spot } from './terrain';

/** 對方打得到多遠 */
const STRETCH = 9.4;
/** 擋得住前面這麼寬 */
const SHIELD = 1.9;
/** 擋下來以後，這段時間內出手就是把他推開 */
const OPENING = 0.9;
/** 閃多遠、走多快按才是閃；往前、往後各算多寬 */
const DODGE = { far: 7.5, moving: 4, ahead: 0.8, back: 2.2, near: 26 } as const;

const EVADING: ReadonlySet<Gesture | null> = new Set<Gesture | null>([
  ...(['roll', 'dodge', 'dodgeL', 'dodgeR', 'choke'] as const),
]);
/** 正在閃，打不到 */
export const isEvading = (doing: Gesture | null): boolean => EVADING.has(doing);

interface Ring {
  readonly me: Presence;
  readonly folk: readonly Folk[];
  readonly notify: (what: Fracas) => void;
}

/** 防守：格擋、閃躲、挨打 */
export class Guard {
  private opening = 0;

  constructor(private readonly ring: Ring) {}

  /** 剛擋下一拳，對方門戶大開 */
  get open(): boolean {
    return this.opening > 0;
  }

  close(): void {
    this.opening = 0;
  }

  update(dt: number): void {
    this.opening -= dt;
    if (this.ring.me.posture === 'block') this.faceFoe();
  }

  /** 按住是擋；正在走就往那邊閃 */
  hold(on: boolean): void {
    const { me } = this.ring;
    if (!on) {
      if (me.posture === 'block') me.pose('stand');
    } else if (me.speed > DODGE.moving) this.dodge();
    else if (me.shield()) this.faceFoe();
  }

  /** 人家打過來了：閃掉、擋掉，或挨打 */
  receive(folk: Folk, over: boolean): void {
    const { me, notify } = this.ring;
    const near = Math.hypot(me.at.x - folk.at.x, me.at.z - folk.at.z) < STRETCH;
    if (!near || over || isEvading(me.doing)) notify({ kind: 'whoosh' });
    else if (this.shielded(folk.at)) {
      this.block();
      folk.temper.stun();
    } else notify({ kind: 'hurt' });
  }

  /** 被拖鞋丟到 */
  pelted(): void {
    if (this.ring.me.posture === 'block') this.block();
    else this.ring.notify({ kind: 'hurt' });
  }

  private block(): void {
    this.opening = OPENING;
    this.ring.me.parry();
    this.ring.notify({ kind: 'blocked' });
  }

  private shielded(from: Spot): boolean {
    const { me } = this.ring;
    return me.posture === 'block' && between(bearing(me.at, from), me.heading) < SHIELD;
  }

  /** 正在追你的人裡面最近的 */
  private get foe(): Folk | null {
    const { me, folk } = this.ring;
    const gap = ({ at }: Folk): number => Math.hypot(at.x - me.at.x, at.z - me.at.z);
    const angry = folk.filter((one) => one.temper.hostile && gap(one) < DODGE.near);
    return angry.sort((a, b) => gap(a) - gap(b))[0] ?? null;
  }

  private faceFoe(): void {
    const { foe } = this;
    if (foe) this.ring.me.turnTo(foe.at);
  }

  /** 往走的方向閃：朝著他是翻滾，往旁邊是側閃，往後是後跳 */
  private dodge(): void {
    const { me } = this.ring;
    const { foe } = this;
    const { at, heading } = me;
    const front = foe ? bearing(at, foe.at) : heading;
    const off = between(heading, front);
    if (off < DODGE.ahead) {
      me.perform('roll');
      return;
    }
    const left = Math.sin(heading - front) > 0;
    const side = left ? 'dodgeL' : 'dodgeR';
    if (!me.perform(off > DODGE.back ? 'dodge' : side)) return;
    this.faceFoe();
    me.slideTo({
      x: at.x + Math.sin(heading) * DODGE.far,
      z: at.z + Math.cos(heading) * DODGE.far,
    });
  }
}
