import type { Speaker } from './speaker';

/** 沒有錄音的句子，嘴巴一個字動多久（秒） */
const PER_WORD = 0.2;
const VOLUME = 1;

/** 沒有自己錄音的人，借誰的聲音、放慢多少 */
const LENT: Readonly<Record<number, number>> = { 7: 1 };
const DEEPER = 0.93;

const rateOf = (seat: number): number => (seat in LENT ? DEEPER : 1);

/** 目錄裡的名字：座位加上那句話 */
export const clipOf = (seat: number, text: string): string => `${LENT[seat] ?? seat}${text}`;

/** 家人說話。每句都是先做好的錄音，不管哪支手機聽起來都一樣 */
export class Voice {
  enabled = true;
  private current: { stop(): void } | null = null;

  constructor(private readonly speaker: Speaker) {}

  hush(): void {
    this.current?.stop();
    this.current = null;
  }

  /** 說一句話；回傳會講幾秒，讓嘴巴跟著動 */
  say(seat: number, text: string): number {
    this.hush();
    if (this.enabled)
      this.current = this.speaker.play(clipOf(seat, text), VOLUME, { rate: rateOf(seat) });
    return this.lengthOf(seat, text);
  }

  lengthOf(seat: number, text: string): number {
    const seconds = this.speaker.seconds(clipOf(seat, text)) ?? text.length * PER_WORD;
    return seconds / rateOf(seat);
  }
}
