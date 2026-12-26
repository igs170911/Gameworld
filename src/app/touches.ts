import type { Random } from '../rules/types';
import type { Touch } from '../scene/toys';

type Noise = 'slap' | 'draw' | 'crunch' | 'pour' | 'click' | 'ring' | 'boom';
export interface Reaction {
  /** 畫面上的一行字 */
  readonly note: string;
  readonly noise: Noise;
}

const FORTUNES = ['大吉大利', '心想事成', '財源滾滾', '好運連連', '平安健康'] as const;
const DAYS = [
  '宜打牌、忌賴床',
  '宜吃年糕、忌算帳',
  '宜走春、忌掃地',
  '宜發紅包、忌問薪水',
] as const;
const COUPLETS = ['歲歲平安', '年年有餘'] as const;

const any = (list: readonly string[], random: Random): string =>
  list[Math.floor(random() * list.length)] ?? '';

/** 走近時按鈕上的字 */
export const VERBS: Record<Touch['thing'], string> = {
  tv: '轉台',
  fan: '開關電扇',
  cup: '喝茶',
  orange: '吃橘子',
  pot: '倒茶',
  seeds: '嗑瓜子',
  packet: '看紅包',
  calendar: '翻日曆',
  fu: '轉福字',
  couplet: '唸春聯',
  window: '看煙火',
  lantern: '搖燈籠',
  sofa: '坐沙發',
  cabinet: '開櫃子',
};

type Say = (random: Random) => Reaction;
type Simple = Exclude<Touch['thing'], 'tv' | 'fan' | 'cup'>;

const SIMPLE: Record<Simple, Say> = {
  orange: () => ({ note: '橘子好甜', noise: 'crunch' }),
  pot: () => ({ note: '把茶倒滿了', noise: 'pour' }),
  seeds: () => ({ note: '喀，嗑了一顆瓜子', noise: 'crunch' }),
  packet: (random) => ({ note: `紅包上寫：${any(FORTUNES, random)}`, noise: 'ring' }),
  calendar: (random) => ({ note: `今天${any(DAYS, random)}`, noise: 'draw' }),
  fu: () => ({ note: '福倒了，福到了！', noise: 'ring' }),
  couplet: (random) => ({ note: any(COUPLETS, random), noise: 'ring' }),
  window: () => ({ note: '外面在放煙火！', noise: 'boom' }),
  lantern: () => ({ note: '燈籠晃來晃去', noise: 'draw' }),
  sofa: () => ({ note: '坐下來休息一下', noise: 'slap' }),
  cabinet: () => ({ note: '裡面都是阿嬤的餅乾盒', noise: 'slap' }),
};

/** 摸了東西之後，畫面上寫什麼、發什麼聲音 */
export function reactTo(touch: Touch, random: Random): Reaction {
  if (touch.thing === 'tv') return { note: `電視：${touch.channel}`, noise: 'click' };
  if (touch.thing === 'fan')
    return { note: touch.on ? '電扇開了，好涼' : '電扇關了', noise: 'click' };
  if (touch.thing === 'cup') {
    return touch.full
      ? { note: '喝了一口熱茶', noise: 'pour' }
      : { note: '杯子空了，點茶壺倒茶', noise: 'click' };
  }
  return SIMPLE[touch.thing](random);
}
