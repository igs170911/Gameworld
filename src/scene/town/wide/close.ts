import type { Spot } from '../../terrain';

/** 一格多大 */
const CELL = 400;
const keyOf = (column: number, row: number): string => `${column},${row}`;

/** 東西很多的時候，先照位置分格，只看你身邊的 */
export class Close<T extends Spot> {
  private readonly cells = new Map<string, T[]>();

  constructor(items: readonly T[]) {
    for (const item of items) {
      const key = keyOf(Math.floor(item.x / CELL), Math.floor(item.z / CELL));
      const cell = this.cells.get(key);
      if (cell) cell.push(item);
      else this.cells.set(key, [item]);
    }
  }

  /** 中心離這裡 reach 以內的；大的東西中心可能比較遠，reach 要留寬一點 */
  around({ x, z }: Spot, reach: number): T[] {
    const span = (at: number): number[] => {
      const from = Math.floor((at - reach) / CELL);
      const count = Math.floor((at + reach) / CELL) - from + 1;
      return Array.from({ length: count }, (_, i) => from + i);
    };
    return span(x)
      .flatMap((column) => span(z).flatMap((row) => this.cells.get(keyOf(column, row)) ?? []))
      .filter((item) => Math.hypot(item.x - x, item.z - z) <= reach);
  }
}
