/** 瞄準：鏡頭貼近肩膀、看得窄一點；從這個角度開始看 */
const CLOSE = { distance: 9.4, shoulder: 3.7, lift: 1.1, narrow: 0.74, ease: 11 } as const;
/** 剛舉起來的時候往下看一點點 */
export const LEVEL = -0.06;

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

/** 瞄準時鏡頭怎麼拉近。沒有畫面，可以直接測試 */
export class Closeup {
  on = false;
  /** 從哪邊肩膀看出去：1 是右邊，-1 是左邊 */
  side: 1 | -1 = 1;
  /** 拉近了多少，0 到 1 */
  share = 0;
  private lean = 1;

  update(dt: number): void {
    const ease = 1 - Math.exp(-dt * CLOSE.ease);
    this.share = mix(this.share, this.on ? 1 : 0, ease);
    this.lean = mix(this.lean, this.side, ease);
  }

  /** 視野剩多寬 */
  get spread(): number {
    return mix(1, CLOSE.narrow, this.share);
  }

  /** 鏡頭升高多少 */
  get lift(): number {
    return CLOSE.lift * this.share;
  }

  /** 平常離多遠、偏多少，換成拉近以後的 */
  stand(distance: number, shoulder: number): { distance: number; shoulder: number } {
    return {
      distance: mix(distance, CLOSE.distance, this.share),
      shoulder: mix(shoulder, CLOSE.shoulder * this.lean, this.share),
    };
  }
}
