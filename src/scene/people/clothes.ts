import type { Fabric } from './fabric';
import { COTTON, DENIM, KNITWEAR, TRACKSUIT } from './fabric';

/** 身上可以各自換的地方。上衣、褲子、鞋子一定有穿，帽子可以不戴 */
export type Slot = 'top' | 'bottom' | 'shoes' | 'hat';

interface Garment {
  readonly slot: Slot;
  readonly name: string;
  readonly fabric: Fabric;
  /** 穿在外面的，脫掉裡面還有一件 */
  readonly outer: boolean;
}

const wear = (slot: Slot, name: string, fabric: Fabric = COTTON): Garment => ({
  slot,
  name,
  fabric,
  outer: false,
});
const over = (name: string, fabric: Fabric): Garment => ({
  slot: 'top',
  name,
  fabric,
  outer: true,
});

/** 每一件衣服。檔案在 assets/wear/，檔名就是這裡的代號，穿到了才下載 */
export const CLOTHES = {
  tee: wear('top', '米白 T 恤'),
  track_jacket: over('藍色運動外套', TRACKSUIT),
  denim_jacket: over('牛仔外套', DENIM),
  hoodie: over('連帽外套', COTTON),
  track_pants: wear('bottom', '黑色運動褲', TRACKSUIT),
  jeans: wear('bottom', '刷白牛仔褲', DENIM),
  shorts: wear('bottom', '卡其短褲'),
  sneakers: wear('shoes', '白色球鞋'),
  canvas_shoes: wear('shoes', '灰色帆布鞋'),
  cap: wear('hat', '老鼠棒球帽'),
  straw_hat: wear('hat', '斗笠'),
  uncle_polo: wear('top', '深藍 Polo 衫'),
  uncle_vest: over('深灰外套', KNITWEAR),
  uncle_jeans: wear('bottom', '深色牛仔褲', DENIM),
  uncle_shoes: wear('shoes', '皮鞋'),
  grandma_blouse: wear('top', '碎花上衣'),
  grandma_cardigan: over('紫色針織外套', KNITWEAR),
  grandma_pants: wear('bottom', '黑長褲'),
  grandma_shoes: wear('shoes', '布鞋'),
  cousin_tee: wear('top', '白色 T 恤'),
  cousin_sweater: over('黃色針織外套', KNITWEAR),
  cousin_jeans: wear('bottom', '淺色牛仔褲', DENIM),
  cousin_shoes: wear('shoes', '娃娃鞋'),
  drawn_tee: wear('top', '白色 T 恤'),
  drawn_sweater: over('黃色針織外套', KNITWEAR),
  drawn_jeans: wear('bottom', '淺色牛仔褲', DENIM),
  drawn_shoes: wear('shoes', '白色球鞋'),
  farmer_shirt: wear('top', '灰藍工作衫'),
  farmer_pants: wear('bottom', '卡其長褲'),
  farmer_shoes: wear('shoes', '舊皮鞋'),
  auntie_cardigan: wear('top', '墨綠針織外套', KNITWEAR),
  auntie_pants: wear('bottom', '深色長褲'),
  auntie_shoes: wear('shoes', '墨綠涼鞋'),
} as const satisfies Readonly<Record<string, Garment>>;
export type ClothId = keyof typeof CLOTHES;

/** 一個人現在穿什麼 */
export interface Look {
  readonly top: ClothId;
  readonly bottom: ClothId;
  readonly shoes: ClothId;
  readonly hat: ClothId | null;
}
