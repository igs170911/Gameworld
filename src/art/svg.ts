import { INK, WHITE } from './palette';

/** 組 SVG 字串的小工具，座標都在 100×100 的格子裡 */
const OUTLINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;

export const ball = (x: number, y: number, r: number, fill: string): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${OUTLINE}/>`;

export const oval = (x: number, y: number, [rx, ry, turn = 0]: number[], fill: string): string =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx ?? 0}" ry="${ry ?? 0}" transform="rotate(${turn} ${x} ${y})" fill="${fill}" ${OUTLINE}/>`;

export const shape = (d: string, fill: string): string =>
  `<path d="${d}" fill="${fill}" ${OUTLINE}/>`;

/** 沒有外框的色塊 */
export const spot = (x: number, y: number, r: number, fill: string = INK): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

export const patch = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/>`;

export const line = (d: string, width = 3, color: string = INK): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** 左右對稱：畫左邊，自動複製到右邊 */
export const both = (part: string): string =>
  `${part}<g transform="matrix(-1 0 0 1 100 0)">${part}</g>`;

export const eyes = (x: number, y: number, r = 5): string =>
  both(spot(x, y, r)) +
  spot(x + 1.5, y - 1.7, r * 0.36, WHITE) +
  spot(101.5 - x, y - 1.7, r * 0.36, WHITE);
