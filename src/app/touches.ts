import type { Random } from '../rules/types';
import type { Touch } from '../scene/things';
import type { Noise } from '../ui/sound';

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

const WISHES = ['全家平安', '這把胡牌', '阿嬤身體健康', '今年賺大錢'] as const;
const PHOTOS = ['阿公阿嬤的結婚照', '這是小時候的阿舅', '全家去相館拍的合照'] as const;

/** 招牌上寫的，順序跟 render/street/sign.py 一樣 */
const GAMES = [
  ...(['象棋館', '跳棋屋', '四色牌', '骰子坊', '暗棋社', '五子棋'] as const),
  ...(['圍棋社', '撲克屋', '疊疊樂', '陀螺館', '彈珠檯', '大老二'] as const),
] as const;

const clockTime = (now: Date): string =>
  `${now.getHours()} 點 ${String(now.getMinutes()).padStart(2, '0')} 分`;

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
  window: '看窗外',
  lantern: '搖燈籠',
  sofa: '坐沙發',
  cabinet: '開櫃子',
  door: '開關門',
  lamp: '碰吊燈',
  altar: '拜拜',
  clock: '看時鐘',
  frames: '看照片',
  plant: '摸盆栽',
  flask: '倒熱水',
  books: '翻書',
  pillow: '拍抱枕',
  curtain: '拉窗簾',
  seat: '坐下來',
  scooter: '按喇叭',
  bicycle: '按鈴',
  car: '按喇叭',
  house: '進去看看',
  stall: '香腸攤',
};

type Say = (random: Random) => Reaction;
type Simple = Exclude<Touch['thing'], 'tv' | 'fan' | 'cup' | 'door' | 'house'>;

const SIMPLE: Record<Simple, Say> = {
  orange: () => ({ note: '橘子好甜', noise: 'crunch' }),
  pot: () => ({ note: '把茶倒滿了', noise: 'pour' }),
  seeds: () => ({ note: '喀，嗑了一顆瓜子', noise: 'crunch' }),
  packet: (random) => ({ note: `紅包上寫：${any(FORTUNES, random)}`, noise: 'ring' }),
  calendar: (random) => ({ note: `今天${any(DAYS, random)}`, noise: 'draw' }),
  fu: () => ({ note: '福倒了，福到了！', noise: 'ring' }),
  couplet: (random) => ({ note: any(COUPLETS, random), noise: 'ring' }),
  window: () => ({ note: '有人在放沖天炮！', noise: 'boom' }),
  lantern: () => ({ note: '燈籠晃來晃去', noise: 'draw' }),
  sofa: () => ({ note: '坐下來休息一下', noise: 'slap' }),
  cabinet: () => ({ note: '裡面都是阿嬤的餅乾盒', noise: 'slap' }),
  lamp: () => ({ note: '吊燈晃了一下', noise: 'click' }),
  altar: (random) => ({ note: `拜拜：保佑${any(WISHES, random)}`, noise: 'ring' }),
  clock: () => ({ note: `現在 ${clockTime(new Date())}`, noise: 'click' }),
  frames: (random) => ({ note: any(PHOTOS, random), noise: 'draw' }),
  plant: () => ({ note: '阿嬤每天都有澆水', noise: 'draw' }),
  flask: () => ({ note: '熱水瓶還是滿的', noise: 'pour' }),
  books: () => ({ note: '一整套百科全書，都是灰塵', noise: 'draw' }),
  pillow: () => ({ note: '抱枕好軟', noise: 'draw' }),
  curtain: () => ({ note: '窗簾有洗衣粉的味道', noise: 'draw' }),
  seat: () => ({ note: '坐回自己的位子', noise: 'scrape' }),
  scooter: () => ({ note: '叭叭！', noise: 'beep' }),
  bicycle: () => ({ note: '叮鈴，叮鈴', noise: 'bell' }),
  car: () => ({ note: '叭——', noise: 'horn' }),
  stall: () => ({ note: '香腸滋滋響，好香', noise: 'click' }),
};

/** 摸了東西之後，畫面上寫什麼、發什麼聲音 */
export function reactTo(touch: Touch, random: Random): Reaction {
  if (touch.thing === 'tv') return { note: `電視：${touch.channel}`, noise: 'click' };
  if (touch.thing === 'house') {
    const game = GAMES[touch.game];
    const inside = game ? `「${game}」還在佈置` : '還沒決定要擺哪種桌遊';
    return { note: `${touch.number} 號，${inside}，下次再來`, noise: 'slap' };
  }
  if (touch.thing === 'fan')
    return { note: touch.on ? '電扇開了，好涼' : '電扇關了', noise: 'click' };
  if (touch.thing === 'door')
    return { note: touch.on ? '門開了，外面有風吹進來' : '門關上了', noise: 'door' };
  if (touch.thing === 'cup') {
    return touch.full
      ? { note: '喝了一口熱茶', noise: 'pour' }
      : { note: '杯子空了，點茶壺倒茶', noise: 'click' };
  }
  return SIMPLE[touch.thing](random);
}
