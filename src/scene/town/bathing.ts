import * as THREE from 'three';
import type { Presence } from '../presence';
import type { Spot } from '../terrain';
import { FLOOR, WATER_LEVEL } from './ground';
import { Splash } from '../splash';
import type { Weather } from './surface';
import type { Pool } from './water';
import { Water } from './water';

/** 多久划一下水；慢慢踩水的時候隔久一點 */
const STROKE = { moving: 0.55, still: 1.5 } as const;
/** 剛下水濺多大 */
const PLUNGE = { drops: 130, high: 34 } as const;
/** 在空中這麼久才算跳下去的 */
const FELL = 0.1;
/** 上岸以後多久滴一次水、濕到什麼程度才會滴 */
const DRIP = { every: 0.12, wet: 0.35 } as const;

/** 你在埤塘裡：水花、漣漪、聲音，上岸一路滴水 */
export class Bathing {
  readonly group = new THREE.Group();
  /** 有水聲：撲通一聲，或划水 */
  onNoise: (what: 'splash' | 'paddle') => void = () => undefined;
  private readonly water: Water;
  private readonly splash: Splash;
  private readonly level: number;
  private wait = 0;
  private wading = false;
  private airtime = 0;

  constructor(
    private readonly me: Presence,
    pools: readonly Pool[],
    weather: Weather,
  ) {
    this.water = new Water(pools, weather);
    this.splash = new Splash(weather);
    this.level = FLOOR + WATER_LEVEL;
    this.group.add(this.water.group, this.splash.mesh);
  }

  update(dt: number): void {
    const { me } = this;
    this.wait -= dt;
    const { depth } = me.swim;
    // 還在半空中不算；真的碰到水面才濺起來
    const wet = depth > 0 && me.lift < this.level - FLOOR + 1;
    if (wet && !this.wading && this.airtime > FELL) this.plunge();
    this.wading = wet;
    this.airtime = me.falling;
    if (this.wait > 0) return;
    if (wet) this.stroke();
    else if (me.wet > DRIP.wet) this.drip();
  }

  /** 東西掉進水裡：濺起來，散開一圈 */
  plunk({ x, z }: Spot, size: number): void {
    this.splash.burst({ x, y: this.level, z }, Math.round(8 + size * 30), 10 + size * 14);
    this.water.ripple({ x, z }, 0.3 + size * 0.7);
  }

  private plunge(): void {
    this.splash.burst({ ...this.me.at, y: this.level }, PLUNGE.drops, PLUNGE.high, 3);
    this.water.ripple(this.me.at, 1.4);
    this.onNoise('splash');
    this.wait = STROKE.moving;
  }

  private stroke(): void {
    const { at, speed, heading, swim } = this.me;
    const moving = speed > 1;
    this.wait = moving ? STROKE.moving : STROKE.still;
    if (swim.under) {
      this.splash.burst({ ...at, y: this.level }, 6, 7);
      return;
    }
    this.water.ripple(at, moving ? 0.7 : 0.3);
    if (!moving) return;
    // 游的時候水花在手前面，走的時候在腿邊
    const far = swim.on ? 5 : 1;
    const y = this.level;
    const front = { x: at.x + Math.sin(heading) * far, y, z: at.z + Math.cos(heading) * far };
    this.splash.burst(front, swim.on ? 26 : 14, 17);
    this.onNoise('paddle');
  }

  private drip(): void {
    this.wait = DRIP.every / this.me.wet;
    const { at } = this.me;
    this.splash.burst({ ...at, y: FLOOR + 5 * Math.random() + 1 }, 1, 1, 1.4);
  }
}
