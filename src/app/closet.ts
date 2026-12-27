import type { Seat } from '../rules/types';
import type { ClothId, Look, Slot } from '../scene/people/clothes';
import { CLOTHES } from '../scene/people/clothes';

/** 你衣櫃裡的衣服，照選單上的順序 */
export const MINE: Readonly<Record<Slot, readonly ClothId[]>> = {
  top: ['tee', 'track_jacket', 'denim_jacket', 'hoodie'],
  bottom: ['track_pants', 'jeans', 'shorts'],
  shoes: ['sneakers', 'canvas_shoes'],
  hat: ['cap', 'straw_hat'],
};
export const FIRST_LOOK: Look = {
  top: 'track_jacket',
  bottom: 'track_pants',
  shoes: 'sneakers',
  hat: null,
};
/** 外套脫掉以後，裡面這件 */
const INSIDE: ClothId = 'tee';
/** 還沒選過外套時，說「穿外套」就穿這件 */
const COAT: ClothId = 'track_jacket';

export interface Change {
  readonly slot: Slot;
  readonly id: ClothId | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** 存檔裡的穿著。少了哪件、或那件已經沒有了，就穿原本的 */
export function readLook(value: unknown): Look {
  if (!isRecord(value)) return FIRST_LOOK;
  const kept = (slot: Slot): ClothId | undefined => MINE[slot].find((id) => id === value[slot]);
  return {
    top: kept('top') ?? FIRST_LOOK.top,
    bottom: kept('bottom') ?? FIRST_LOOK.bottom,
    shoes: kept('shoes') ?? FIRST_LOOK.shoes,
    hat: kept('hat') ?? null,
  };
}

/** 換一件。上衣、褲子、鞋子只能換成別件，不會變成沒穿 */
export function dressed(look: Look, { slot, id }: Change): Look {
  if (slot === 'hat') return { ...look, hat: id };
  return id === null ? look : { ...look, [slot]: id };
}

interface Quick extends Change {
  readonly label: string;
}

/** 不用走到衣櫃，隨手就能脫、能穿的：外套和帽子 */
export function quickChanges(look: Look, coat: ClothId = COAT): readonly Quick[] {
  const jacket: Quick = CLOTHES[look.top].outer
    ? { label: '脫外套', slot: 'top', id: INSIDE }
    : { label: '穿外套', slot: 'top', id: coat };
  return look.hat === null
    ? [jacket]
    : [jacket, { label: `拿下${CLOTHES[look.hat].name}`, slot: 'hat', id: null }];
}

/** 家人自己的外套，和脫掉以後裡面那件 */
const LAYERS: Partial<Record<Seat, { readonly over: ClothId; readonly under: ClothId }>> = {
  1: { over: 'uncle_vest', under: 'uncle_polo' },
  2: { over: 'grandma_cardigan', under: 'grandma_blouse' },
  3: { over: 'cousin_sweater', under: 'cousin_tee' },
};
/** 過年天氣冷，一開始都穿著外套 */
const WARM_AT_FIRST: ReadonlySet<Seat> = new Set<Seat>([1, 2, 3]);

/** 記得每個家人現在有沒有穿外套 */
export class Layers {
  private readonly warm = new Set<Seat>(WARM_AT_FIRST);

  isWarm(seat: Seat): boolean {
    return this.warm.has(seat);
  }

  /** 穿著就脫、沒穿就穿上；回傳要換成哪件 */
  flip(seat: Seat): ClothId | null {
    const layer = LAYERS[seat];
    if (!layer) return null;
    if (this.warm.delete(seat)) return layer.under;
    this.warm.add(seat);
    return layer.over;
  }
}
