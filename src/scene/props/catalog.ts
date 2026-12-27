/** 掉在地上是什麼聲音 */
export type Stuff = 'wood' | 'metal' | 'soft' | 'china' | 'paper';

export interface PropSpec {
  readonly stuff: Stuff;
  /** 多重：打人多痛、多難推動 */
  readonly mass: number;
  /** 撞太大力會破，碎片是什麼顏色 */
  readonly shards?: string;
  /** 要兩隻手舉過頭 */
  readonly big?: true;
  /** 跟著一起動的零件 */
  readonly parts?: readonly string[];
}

const chinaware = { stuff: 'china', mass: 1, shards: '#f3e6d8' } as const;
const stool = { stuff: 'wood', mass: 2, big: true } as const;
const orange = { stuff: 'soft', mass: 0.5 } as const;
const paper = { stuff: 'paper', mass: 0.2 } as const;
const photo = { stuff: 'china', mass: 0.8, shards: '#c9d6da' } as const;
const lantern = { stuff: 'paper', mass: 0.5 } as const;

/** 能拿、能丟、能打翻的每樣東西。櫃子、沙發、神桌太重，搬不動 */
export const PROPS: Readonly<Record<string, PropSpec>> = {
  orange1: orange,
  orange2: orange,
  orange3: orange,
  orange4: orange,
  plate: chinaware,
  cup1: { ...chinaware, mass: 0.6, parts: ['tea1'] },
  cup2: { ...chinaware, mass: 0.6, parts: ['tea2'] },
  pot: { stuff: 'china', mass: 1.2, shards: '#8a4a2c' },
  dish: { ...chinaware, parts: ['seeds'] },
  packet: paper,
  flask: { stuff: 'metal', mass: 1.6 },
  books: { stuff: 'wood', mass: 1.8, big: true },
  pillow1: { stuff: 'soft', mass: 0.4 },
  pillow2: { stuff: 'soft', mass: 0.4 },
  vases1: { ...chinaware, mass: 1.4, shards: '#f0b9a4' },
  vases2: { ...chinaware, mass: 1.4, shards: '#f0b9a4' },
  candles1: { stuff: 'metal', mass: 1 },
  candles2: { stuff: 'metal', mass: 1 },
  offering1: chinaware,
  offering2: chinaware,
  burner: { stuff: 'metal', mass: 1.5 },
  clock: { stuff: 'wood', mass: 1.5 },
  frames1: photo,
  frames2: photo,
  frames3: photo,
  frames4: photo,
  calendar: paper,
  fu: paper,
  couplet1: paper,
  couplet2: paper,
  sprout: { stuff: 'china', mass: 0.7, shards: '#b8653c' },
  lantern1: lantern,
  lantern2: lantern,
  fan: { stuff: 'metal', mass: 2.2, big: true, parts: ['cage', 'blades'] },
  tv: { stuff: 'wood', mass: 3.5, big: true, parts: ['screen'] },
  chair: { stuff: 'wood', mass: 3, big: true },
  seat: stool,
  stools1: stool,
  stools2: stool,
  stools3: stool,
  plant1: { stuff: 'china', mass: 3, big: true, shards: '#a5532f' },
  plant2: { stuff: 'china', mass: 2.2, big: true, shards: '#a5532f' },
};

const cone = { stuff: 'soft', mass: 0.9 } as const;
const bottle = { stuff: 'china', mass: 0.7, shards: '#4f7f4a' } as const;
const crate = { stuff: 'wood', mass: 2, big: true } as const;
const tyre = { stuff: 'soft', mass: 2.6, big: true } as const;

/** 街上能拿、能踢的：名字後面的數字是第幾個 */
const KERB = {
  cone,
  bottle,
  crate,
  tyre,
  stool: { stuff: 'soft', mass: 1.2, big: true },
  carton: { stuff: 'paper', mass: 0.8, big: true },
} as const satisfies Readonly<Record<string, PropSpec>>;
export type Litter = keyof typeof KERB;

const isLitter = (name: string): name is Litter => name in KERB;

/** 這樣東西的材料和重量；不能搬的就沒有 */
export function specFor(name: string): PropSpec | undefined {
  const kind = name.replace(/\d+$/u, '');
  return PROPS[name] ?? (isLitter(kind) ? KERB[kind] : undefined);
}

/** 零件 → 帶著它一起動的那樣東西 */
const OWNER = new Map(
  Object.entries(PROPS).flatMap(([name, { parts = [] }]) => {
    return parts.map((part) => [part, name] as const);
  }),
);

/** 打到這個零件時，要動的是哪樣東西；搬不動就是 null */
export function propOf(part: string): string | null {
  const name = OWNER.get(part) ?? part;
  return specFor(name) ? name : null;
}
