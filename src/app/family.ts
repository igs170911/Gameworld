import type { Stage } from '../scene/stage';
import { say } from '../ui/hud';
import type { Voice } from '../ui/voice';
import type { Remark } from './chatter';
import { isStranger } from './strangers';

const PAUSE = 0.35;

/** 家人開口：對話泡泡、聲音、嘴巴和表情一起來 */
export class Family {
  /** 你出門了：聽得到路人，聽不到家人 */
  away = false;
  private busyUntil = 0;

  constructor(
    private readonly stage: Stage,
    private readonly voice: Voice,
  ) {}

  /** 閒聊：有人正在講話就算了，不搶話 */
  chat(remarks: readonly Remark[]): void {
    if (performance.now() < this.busyUntil) return;
    this.tell(remarks);
  }

  /** 重要的話（胡牌、偷看被抓）：打斷別人，馬上講 */
  tell(remarks: readonly Remark[]): void {
    const heard = remarks.filter(({ seat, text }) => text !== '' && isStranger(seat) === this.away);
    if (heard.length === 0) return;
    this.voice.hush();
    let wait = 0;
    for (const remark of heard) {
      window.setTimeout(() => {
        this.open(remark);
      }, wait * 1000);
      wait += this.lengthOf(remark) + PAUSE;
    }
    this.busyUntil = performance.now() + wait * 1000;
  }

  private open({ seat, text, mood }: Remark): void {
    const seconds = this.voice.say(seat, text);
    say(seat, text, seconds + 1);
    this.stage.talk(seat, seconds);
    this.stage.feel(seat, mood, seconds + 1.5);
  }

  private lengthOf({ seat, text }: Remark): number {
    return this.voice.lengthOf(seat, text);
  }
}
