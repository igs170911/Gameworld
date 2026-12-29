import { PACE } from './people/performer';
import type { Stride, Wish } from './stride';
import { turnBetween } from './stride';
import type { Spot } from './terrain';

/** 舉著瞄準走多快、每秒加減多少 */
const EASE = 60;
/** 上半身最多轉開多少；再多就換成倒退走 */
const TWIST = { most: 0.95, back: 1.75 } as const;
/** 往外推超過這麼多就離開掩護 */
const LEAVE = 0.6;
/** 腰轉過去多快 */
const TURN = 12;

/** 貼著牆走的那條線 */
export interface Rail {
  /** 牆朝外的方向 */
  readonly out: Spot;
  /** 兩個牆角；走到底就停 */
  readonly ends: readonly [Spot, Spot];
}

interface Feet {
  readonly at: Spot;
  readonly crouched: boolean;
}

/** 沿著牆推得動多少；null 是停著，'leave' 是往外走 */
function guide(rail: Rail, at: Spot, wish: Wish): Wish | 'leave' | null {
  const [ux, uz] = [Math.sin(wish.heading), Math.cos(wish.heading)];
  if (ux * rail.out.x + uz * rail.out.z > LEAVE) return 'leave';
  const [a, b] = rail.ends;
  const goal = ux * (b.x - a.x) + uz * (b.z - a.z) > 0 ? b : a;
  const [dx, dz] = [goal.x - at.x, goal.z - at.z];
  const left = Math.hypot(dx, dz);
  const share = Math.abs(ux * -rail.out.z + uz * rail.out.x);
  if (left < 0.4 || share < 0.3) return null;
  return { heading: Math.atan2(dx, dz), speed: Math.min(PACE.walk * share, left * 6) };
}

/** 腳步的另外兩種走法：舉著瞄準橫著走、躲在牆邊貼著走。平常就照 Stride 走 */
export class Sidle {
  /** 瞄準時身體面向哪裡；沒在瞄準是 null */
  facing: number | null = null;
  rail: Rail | null = null;
  /** 正倒退著走 */
  back = false;
  private readonly speed = { x: 0, z: 0 };

  constructor(private readonly stride: Stride) {}

  /** 上半身要從腳的方向再轉多少，才會面向瞄準的地方 */
  get twist(): number {
    return this.facing === null ? 0 : turnBetween(this.stride.heading, this.facing);
  }

  step(wish: Wish | null, { at, crouched }: Feet, dt: number): Spot {
    if (this.facing !== null) return this.strafe(this.rail ? null : wish, crouched, dt);
    this.back = false;
    this.speed.x = this.speed.z = 0;
    const along = this.rail && wish ? guide(this.rail, at, wish) : wish;
    if (along === 'leave') this.rail = null;
    return this.stride.step(along === 'leave' ? wish : along, crouched, dt);
  }

  /** 慢慢變成往這個方向、這麼快 */
  private gain(heading: number, pace: number, dt: number): void {
    const { speed } = this;
    const [x, z] = [Math.sin(heading) * pace - speed.x, Math.cos(heading) * pace - speed.z];
    const share = Math.min(1, (EASE * dt) / Math.max(0.001, Math.hypot(x, z)));
    speed.x += x * share;
    speed.z += z * share;
  }

  /** 身體一直朝著瞄準的地方，腳往旁邊、往後走 */
  private strafe(wish: Wish | null, crouched: boolean, dt: number): Spot {
    const { speed, stride } = this;
    const facing = this.facing ?? 0;
    const pace = wish ? Math.min(wish.speed, crouched ? PACE.sneak : PACE.walk) : 0;
    this.gain(wish?.heading ?? 0, pace, dt);
    const real = Math.hypot(speed.x, speed.z);
    const off = real > 1 ? turnBetween(facing, Math.atan2(speed.x, speed.z)) : 0;
    this.back = Math.abs(off) > TWIST.back;
    const hips = this.back ? turnBetween(Math.PI, off) : off;
    const aside = Math.min(TWIST.most, Math.max(-TWIST.most, hips));
    stride.heading += turnBetween(stride.heading, facing + aside) * (1 - Math.exp(-TURN * dt));
    stride.speed = real;
    stride.gait = crouched ? 'sneak' : 'walk';
    return { x: speed.x * dt, z: speed.z * dt };
  }
}
