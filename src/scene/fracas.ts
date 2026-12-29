import type { Seat } from '../rules/types';
import type { Outburst } from '../street/temper';
import type { Stuff } from './props/catalog';

/** 打架時發生的事；聲音、台詞、扣血都由外面決定 */
export type Fracas =
  | {
      readonly kind:
        'broke' | 'whoosh' | 'bang' | 'alarm' | 'honk' | 'crash' | 'pass' | 'hurt' | 'blocked';
    }
  | {
      /** 水聲 */
      readonly kind: 'splash' | 'paddle' | 'plop';
    }
  | {
      /** 彈弓、水槍 */
      readonly kind: 'twang' | 'squirt';
    }
  | { readonly kind: 'landed'; readonly stuff: Stuff; readonly loud: number }
  | { readonly kind: 'struck'; readonly seat: Seat; readonly by: 'fist' | 'thing' }
  | { readonly kind: 'shoved' | 'grabbed' | 'drenched'; readonly seat: Seat }
  | { readonly kind: 'rammed'; readonly heading: number }
  | { readonly kind: 'temper'; readonly seat: Seat; readonly what: Outburst };
