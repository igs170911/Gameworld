import { GREEN, INK, MUSTARD, PAPER, RED, WHITE } from './palette';
import type { ZodiacArt } from './zodiac';
import { ZODIAC_ART } from './zodiac';

/** 所有牌面畫在同一張大圖，一次貼到全部的牌上 */
export const ATLAS = { columns: 5, rows: 3, cellWidth: 384, cellHeight: 568, back: 12 } as const;
export const CARD_FONT =
  '900 118px "Chiron GoRound TC","PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';

const W = ATLAS.cellWidth;
const H = ATLAS.cellHeight;
type Pen = CanvasRenderingContext2D;

export function pen(canvas: HTMLCanvasElement): Pen {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('這個瀏覽器不支援 canvas');
  return context;
}

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function rasterize(art: ZodiacArt): Promise<HTMLImageElement> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="-2 -2 104 104">${art.drawing}</svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

function panel(g: Pen, inset: number, fill: string, stroke = ''): void {
  g.beginPath();
  g.roundRect(inset, inset, W - inset * 2, H - inset * 2, 22);
  g.fillStyle = fill;
  g.fill();
  if (!stroke) return;
  g.strokeStyle = stroke;
  g.stroke();
}

/** 舊印刷的放射線底 */
function sunburst(g: Pen, field: string): void {
  g.save();
  g.beginPath();
  g.roundRect(30, 164, W - 60, H - 196, 14);
  g.clip();
  g.fillStyle = field;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgb(255 250 225 / 30%)';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    g.beginPath();
    g.moveTo(W / 2, 370);
    g.arc(W / 2, 370, 420, a, a + Math.PI / 12);
    g.fill();
  }
  g.restore();
}

/** 紙張的斑點和泛黃的邊，看起來才像用了很多年 */
function age(g: Pen, seed: number): void {
  for (let i = 0; i < 260; i++) {
    const x = (Math.sin(i * 12.9 + seed) * 43758.5) % 1;
    const y = (Math.sin(i * 78.2 + seed) * 12543.1) % 1;
    g.fillStyle = i % 2 ? 'rgb(90 50 20 / 10%)' : 'rgb(255 248 220 / 16%)';
    g.beginPath();
    g.arc(Math.abs(x) * W, Math.abs(y) * H, 1 + (i % 4), 0, 7);
    g.fill();
  }
  const edge = g.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, H * 0.62);
  edge.addColorStop(0, 'rgb(130 75 25 / 0%)');
  edge.addColorStop(1, 'rgb(130 75 25 / 28%)');
  g.fillStyle = edge;
  g.fillRect(0, 0, W, H);
}

function drawFace(g: Pen, kind: number, image: HTMLImageElement, name: string): void {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  g.lineWidth = 7;
  panel(g, 16, PAPER, RED);
  sunburst(g, ZODIAC_ART[kind]?.field ?? MUSTARD);
  g.drawImage(image, 36, 212, 312, 312);
  g.font = CARD_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = INK;
  g.fillText(name, W / 2, 96);
  for (const x of [66, W - 66]) {
    g.fillStyle = RED;
    g.beginPath();
    g.moveTo(x, 68);
    g.lineTo(x + 20, 94);
    g.lineTo(x, 120);
    g.lineTo(x - 20, 94);
    g.fill();
  }
  age(g, kind);
}

function drawBack(g: Pen): void {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  g.lineWidth = 6;
  panel(g, 18, RED, MUSTARD);
  g.save();
  g.beginPath();
  g.roundRect(34, 34, W - 68, H - 68, 14);
  g.clip();
  g.strokeStyle = MUSTARD;
  g.lineWidth = 4;
  for (let row = 14; row >= 0; row--) {
    for (let col = -1; col < 6; col++) drawScale(g, col * 72 + (row % 2) * 36, row * 42);
  }
  g.restore();
  drawBadge(g);
  age(g, 40);
}

function drawScale(g: Pen, x: number, y: number): void {
  for (const r of [36, 23, 10]) {
    g.beginPath();
    g.arc(x + 36, y + 10, r, 0, Math.PI);
    g.stroke();
  }
}

function drawBadge(g: Pen): void {
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(Math.PI / 4);
  g.fillStyle = MUSTARD;
  g.fillRect(-86, -86, 172, 172);
  g.fillStyle = GREEN;
  g.fillRect(-74, -74, 148, 148);
  g.rotate(-Math.PI / 4);
  g.fillStyle = WHITE;
  g.font = CARD_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('春', 0, 6);
  g.restore();
}

function atCell(g: Pen, index: number, draw: () => void): void {
  g.save();
  g.translate((index % ATLAS.columns) * W, Math.floor(index / ATLAS.columns) * H);
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  draw();
  g.restore();
}

export async function drawAtlas(names: readonly string[]): Promise<HTMLCanvasElement> {
  const canvas = makeCanvas(W * ATLAS.columns, H * ATLAS.rows);
  const g = pen(canvas);
  const images = await Promise.all(ZODIAC_ART.map(rasterize));
  images.forEach((image, kind) => {
    atCell(g, kind, () => {
      drawFace(g, kind, image, names[kind] ?? '');
    });
  });
  atCell(g, ATLAS.back, () => {
    drawBack(g);
  });
  return canvas;
}

/** 給一般網頁元素用的縮小版牌面 */
export function smallSprite(atlas: HTMLCanvasElement): string {
  const small = makeCanvas(atlas.width / 4, atlas.height / 4);
  pen(small).drawImage(atlas, 0, 0, small.width, small.height);
  return small.toDataURL('image/jpeg', 0.9);
}
