import type { Random, Seat } from '../rules/types';
import type { Remark } from './chatter';
import { pickFresh } from './fresh';
import street from './street.json';

/** 街上的人從第幾號開始，接在家人後面 */
const FIRST = 4;
/** 看到事情會開口的路人有幾個；司機坐在車裡，不算 */
const WITNESSES = 3;
const LOOT = ['一包衛生紙', '兩顆糖果', '一張發票', '一把零錢', '一支原子筆'] as const;

/** 香腸攤老闆是第幾號 */
export const VENDOR = 8;

export const isStranger = (seat: Seat): boolean => seat >= FIRST;

/** 搶到的小東西；瓜子只有牌桌上才有 */
export const lootOf = (random: Random): string => pickFresh(LOOT, random);

/** 你走近的時候，路人先開口 */
export function greet(seat: Seat, random: Random): Remark {
  const text = pickFresh(street[seat - FIRST]?.hello ?? [], random);
  return { seat, text, mood: 'calm' };
}

/** 街上隨便一個人 */
export const passerby = (random: Random): Seat => FIRST + Math.floor(random() * WITNESSES);
