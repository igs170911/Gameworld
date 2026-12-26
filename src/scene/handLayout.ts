import { CARD } from './layout';

interface Slot {
  /** 左上角，單位是畫面像素 */
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface HandArea {
  readonly width: number;
  readonly slots: readonly Slot[];
  readonly height: number;
}

const GAP = 5;
const EDGE = 12;
const MAX_WIDTH = 74;
const WIDE = 720;
const FULL_HAND = 14;

/** 手機分兩排，寬螢幕一排。牌的大小固定用滿手計算，吃牌之後不會忽大忽小 */
export function layoutHand(width: number, screenHeight: number, count: number): HandArea {
  const rows = width >= WIDE || screenHeight < 480 ? 1 : 2;
  const perRow = FULL_HAND / rows;
  const ratio = CARD.height / CARD.width;
  const byWidth = (width - EDGE * 2 - GAP * (perRow - 1)) / perRow;
  const byHeight = (screenHeight * (rows === 1 ? 0.2 : 0.25)) / rows / ratio;
  const cardWidth = Math.floor(Math.min(byWidth, byHeight, MAX_WIDTH));
  const cardHeight = Math.round(cardWidth * ratio);
  const usedRows = Math.ceil(count / perRow);
  const slots = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, count - row * perRow);
    const start = (width - inRow * (cardWidth + GAP) + GAP) / 2;
    return {
      left: start + (i % perRow) * (cardWidth + GAP),
      top: (row + rows - usedRows) * (cardHeight + GAP),
      width: cardWidth,
      height: cardHeight,
    };
  });
  return { width, slots, height: rows * (cardHeight + GAP) - GAP };
}
