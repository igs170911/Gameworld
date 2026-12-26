import * as THREE from 'three';
import { CARD_FONT, makeCanvas, pen } from '../art/cardAtlas';
import { GREEN, INK, MUSTARD, PINK, RED, WHITE } from '../art/palette';

type Pen = CanvasRenderingContext2D;

export function paint(width: number, height: number, draw: (g: Pen) => void): THREE.CanvasTexture {
  const canvas = makeCanvas(width, height);
  draw(pen(canvas));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const noise = (i: number, salt: number): number =>
  Math.abs((Math.sin(i * 12.9898 + salt) * 43758.5453) % 1);

/** 磨石子地板 */
export const terrazzo = (): THREE.CanvasTexture =>
  paint(1024, 1024, (g) => {
    g.fillStyle = '#b9ab93';
    g.fillRect(0, 0, 1024, 1024);
    const chips = ['#7d6a58', '#e6dcc6', '#9a4b3a', '#6b7a6c', '#d8c39a'];
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = chips[i % chips.length] ?? INK;
      g.beginPath();
      const size = 2 + noise(i, 3) * 7;
      g.ellipse(noise(i, 1) * 1024, noise(i, 2) * 1024, size, size * 0.6, i, 0, 7);
      g.fill();
    }
    g.strokeStyle = '#8a7340';
    g.lineWidth = 5;
    g.strokeRect(0, 0, 1024, 1024);
  });

function petals(g: Pen, count: number, reach: number, color: string): void {
  g.fillStyle = color;
  for (let i = 0; i < count; i++) {
    g.save();
    g.rotate((i * Math.PI * 2) / count);
    g.beginPath();
    g.ellipse(0, -reach, reach * 0.62, reach * 0.78, 0, 0, 7);
    g.fill();
    g.restore();
  }
}

function peony(g: Pen, spot: readonly [number, number, number], tint: string): void {
  const [x, y, scale] = spot;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.fillStyle = GREEN;
  for (const a of [0.4, 2.3, 4.4]) {
    g.save();
    g.rotate(a);
    g.beginPath();
    g.ellipse(70, 0, 46, 20, 0, 0, 7);
    g.fill();
    g.restore();
  }
  petals(g, 7, 38, tint);
  petals(g, 6, 22, '#fbd3c8');
  petals(g, 5, 11, WHITE);
  g.fillStyle = MUSTARD;
  g.beginPath();
  g.arc(0, 0, 8, 0, 7);
  g.fill();
  g.restore();
}

/** 紅色花布桌巾：花只繡在外圈，中間留素面才看得清楚牌 */
export const tablecloth = (): THREE.CanvasTexture =>
  paint(1024, 1024, (g) => {
    g.fillStyle = '#a81d1f';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const spot = [512 + Math.cos(a) * 430, 512 + Math.sin(a) * 430, i % 2 ? 0.62 : 0.95] as const;
      peony(g, spot, i % 2 ? MUSTARD : PINK);
    }
    g.strokeStyle = MUSTARD;
    g.lineWidth = 5;
    for (const r of [338, 350, 505]) {
      g.beginPath();
      g.arc(512, 512, r, 0, 7);
      g.stroke();
    }
  });

/** 直式春聯；一個字的話就是斗方 */
export const couplet = (text: string): THREE.CanvasTexture => {
  const chars = Array.from(text);
  return paint(160, 160 * chars.length, (g) => {
    g.fillStyle = RED;
    g.fillRect(0, 0, 160, 160 * chars.length);
    g.strokeStyle = MUSTARD;
    g.lineWidth = 6;
    g.strokeRect(9, 9, 142, 160 * chars.length - 18);
    g.fillStyle = INK;
    g.font = CARD_FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    chars.forEach((char, i) => {
      g.fillText(char, 80, 86 + i * 160);
    });
  });
};

/** 每天撕一張的日曆 */
export const calendar = (): THREE.CanvasTexture =>
  paint(256, 384, (g) => {
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 256, 384);
    g.fillStyle = RED;
    g.fillRect(0, 0, 256, 84);
    g.textAlign = 'center';
    g.font = CARD_FONT.replace('118px', '48px');
    g.fillStyle = WHITE;
    g.fillText('正月', 128, 60);
    g.fillStyle = RED;
    g.font = CARD_FONT.replace('118px', '130px');
    g.fillText('初一', 128, 236);
    g.font = CARD_FONT.replace('118px', '34px');
    g.fillText('大吉大利', 128, 330);
  });

export const nightSky = (): THREE.CanvasTexture =>
  paint(256, 256, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, '#101c44');
    sky.addColorStop(1, '#4a3a6b');
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#1b1c33';
    [70, 40, 90, 55, 75, 35].forEach((h, i) => {
      g.fillRect(i * 44, 256 - h, 40, h);
    });
    g.fillStyle = '#ffcf6b';
    for (let i = 0; i < 16; i++) g.fillRect(noise(i, 5) * 250, 200 + noise(i, 6) * 50, 5, 6);
  });
