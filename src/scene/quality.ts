import type * as THREE from 'three';

/** 由好到省：解析度倍率、要不要影子 */
const LEVELS = [
  { ratio: 2, shadows: true },
  { ratio: 1.5, shadows: true },
  { ratio: 1.25, shadows: false },
  { ratio: 1, shadows: false },
] as const;
const SLOW_FRAME = 0.034;
const SAMPLE = 30;
/** 剛開始要編譯和傳貼圖，一定會慢，不算 */
const WARM_UP = 5;
const SHADOW_EVERY = 3;

/** 手機跟不上時自動降畫質，寧可少一點影子也不要卡 */
export class Quality {
  private level = 0;
  private frames = -WARM_UP;
  private total = 0;
  private readonly lamps: THREE.Light[] = [];

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    this.apply();
  }

  /** 會照出影子的燈；跟不上時影子先拿掉 */
  readonly light = (lamp: THREE.Light): void => {
    this.lamps.push(lamp);
    this.apply();
  };

  /** 跑得動倒影這種比較花力氣的 */
  get rich(): boolean {
    return this.level < 2;
  }

  measure(seconds: number): void {
    this.frames++;
    this.renderer.shadowMap.needsUpdate = this.frames % SHADOW_EVERY === 0;
    // 切換分頁回來的那一格不算
    if (this.frames <= 0 || seconds > 2) return;
    this.total += seconds;
    const tooSlow = this.total > SAMPLE * SLOW_FRAME * 2;
    if (this.frames < SAMPLE && !tooSlow) return;
    if (this.total / this.frames > SLOW_FRAME && this.level < LEVELS.length - 1) {
      this.level++;
      this.apply();
    }
    this.frames = 0;
    this.total = 0;
  }

  private apply(): void {
    const level = LEVELS[this.level] ?? LEVELS[0];
    this.renderer.setPixelRatio(Math.min(level.ratio, window.devicePixelRatio));
    for (const lamp of this.lamps) lamp.castShadow = level.shadows;
  }
}
