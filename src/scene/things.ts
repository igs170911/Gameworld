import type { Channel } from './television';

/** 摸了什麼、變成怎樣；要說什麼、發什麼聲音由外面決定 */
export type Touch =
  | { readonly thing: 'tv'; readonly channel: Channel }
  | { readonly thing: 'fan' | 'door'; readonly on: boolean }
  | { readonly thing: 'cup'; readonly full: boolean }
  | { readonly thing: 'house'; readonly number: number; readonly game: number }
  | { readonly thing: PlainThing };
export type PlainThing =
  | 'orange'
  | 'pot'
  | 'seeds'
  | 'packet'
  | 'calendar'
  | 'fu'
  | 'couplet'
  | 'window'
  | 'lantern'
  | 'sofa'
  | 'cabinet'
  | 'lamp'
  | 'altar'
  | 'clock'
  | 'frames'
  | 'plant'
  | 'flask'
  | 'books'
  | 'pillow'
  | 'curtain'
  | 'seat'
  | 'scooter'
  | 'bicycle'
  | 'car'
  | 'stall';

/** 模型零件的名字 → 是哪樣東西 */
const NAMES: Record<string, Touch['thing']> = {
  tv: 'tv',
  screen: 'tv',
  fan: 'fan',
  cage: 'fan',
  blades: 'fan',
  cup1: 'cup',
  cup2: 'cup',
  tea1: 'cup',
  tea2: 'cup',
  orange1: 'orange',
  orange2: 'orange',
  orange3: 'orange',
  orange4: 'orange',
  stalk: 'orange',
  plate: 'orange',
  pot: 'pot',
  seeds: 'seeds',
  dish: 'seeds',
  packet: 'packet',
  calendar: 'calendar',
  fu: 'fu',
  couplet1: 'couplet',
  couplet2: 'couplet',
  window: 'window',
  outside: 'window',
  lantern1: 'lantern',
  lantern2: 'lantern',
  sofa: 'sofa',
  cabinet: 'cabinet',
  door: 'door',
  lamp: 'lamp',
  altar: 'altar',
  shrine: 'altar',
  burner: 'altar',
  candles1: 'altar',
  candles2: 'altar',
  offering1: 'altar',
  offering2: 'altar',
  vases1: 'altar',
  vases2: 'altar',
  clock: 'clock',
  frames1: 'frames',
  frames2: 'frames',
  frames3: 'frames',
  frames4: 'frames',
  plant1: 'plant',
  plant2: 'plant',
  sprout: 'plant',
  flask: 'flask',
  books: 'books',
  pillow1: 'pillow',
  pillow2: 'pillow',
  curtain: 'curtain',
  seat: 'seat',
  stall: 'stall',
};
/** 街上的車和房子，名字後面還有第幾台、第幾號 */
const NUMBERED: Record<string, Touch['thing']> = {
  scooter: 'scooter',
  bicycle: 'bicycle',
  sedan: 'car',
  pickup: 'car',
  house: 'house',
};

export const thingOf = (part: string): Touch['thing'] | null =>
  NAMES[part] ?? NUMBERED[part.replace(/\d+$/u, '')] ?? null;
