import type { Speaker } from './speaker';

const VOLUME = 0.22;

/** 過年的背景音樂，小小聲一直繞 */
export class Music {
  private wanted = true;
  private current: { stop(): void } | null = null;

  constructor(private readonly speaker: Speaker) {}

  set enabled(on: boolean) {
    this.wanted = on;
    if (on) this.start();
    else this.stop();
  }

  /** 還沒點過畫面不能出聲，所以按下「開始玩」時會再叫一次 */
  start(): void {
    if (!this.wanted || this.current || !this.speaker.context) return;
    this.current = this.speaker.play('music', VOLUME, { loop: true });
  }

  private stop(): void {
    this.current?.stop();
    this.current = null;
  }
}
