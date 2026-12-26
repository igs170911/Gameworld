import * as THREE from 'three';
import { GOLD_INK, INK, RED, WHITE } from '../art/palette';

const SIZE = { width: 384, height: 288 } as const;
const CHANNELS = ['新春特別節目', '歌仔戲', '新聞快報', '沒有訊號', '關機'] as const;
export type Channel = (typeof CHANNELS)[number];

type Pen = CanvasRenderingContext2D;

function words(g: Pen, text: string, y: number, size: number): void {
  g.font = `900 ${size}px "Chiron GoRound TC","PingFang TC","Noto Sans TC",sans-serif`;
  g.textAlign = 'center';
  g.fillText(text, SIZE.width / 2, y);
}

function festival(g: Pen, time: number): void {
  g.fillStyle = RED;
  g.fillRect(0, 0, SIZE.width, SIZE.height);
  g.fillStyle = 'rgb(255 190 80 / 35%)';
  for (let i = 0; i < 14; i++) {
    const y = SIZE.height - ((time * 26 + i * 53) % (SIZE.height + 60));
    g.beginPath();
    g.arc((i * 97) % SIZE.width, y, 12 + (i % 4) * 7, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = GOLD_INK;
  words(g, '恭賀新禧', 150 + Math.sin(time * 2) * 5, 78);
  g.fillStyle = WHITE;
  words(g, '新春特別節目', 210, 34);
}

/** 布幕前兩個人影對唱 */
function opera(g: Pen, time: number): void {
  for (let x = 0; x < SIZE.width; x += 24) {
    g.fillStyle = x % 48 === 0 ? '#5c1230' : '#7a1a40';
    g.fillRect(x, 0, 24, SIZE.height);
  }
  for (const [x, robe, beat] of [
    [130, '#e8c14a', 0],
    [254, '#4aa3c9', 1.6],
  ] as const) {
    const sway = Math.sin(time * 1.8 + beat) * 10;
    g.fillStyle = robe;
    g.beginPath();
    g.moveTo(x + sway, 110);
    g.lineTo(x - 50, 262);
    g.lineTo(x + 50, 262);
    g.fill();
    g.fillRect(x - 58 + sway, 142 + Math.sin(time * 3 + beat) * 12, 116, 16);
    g.fillStyle = '#f3d3b6';
    g.beginPath();
    g.arc(x + sway, 98, 22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = INK;
    g.fillRect(x - 24 + sway, 66, 48, 20);
  }
  g.fillStyle = WHITE;
  words(g, '我身騎白馬', 284, 26);
}

function news(g: Pen, time: number): void {
  g.fillStyle = '#123a6b';
  g.fillRect(0, 0, SIZE.width, SIZE.height);
  g.fillStyle = '#f3d3b6';
  g.fillRect(166, 76 + Math.abs(Math.sin(time * 8)) * 2, 52, 62);
  g.fillStyle = INK;
  g.fillRect(160, 60, 64, 26);
  g.fillRect(132, 142, 120, 80);
  g.fillStyle = RED;
  g.fillRect(0, 216, SIZE.width, 46);
  g.fillStyle = WHITE;
  words(g, '國道車多　請小心駕駛', 250, 30);
}

function snow(g: Pen): void {
  const image = g.createImageData(SIZE.width, SIZE.height);
  const dots = new Uint32Array(image.data.buffer);
  for (let i = 0; i < dots.length; i++) dots[i] = 0xff000000 | (Math.random() * 180 * 0x010101);
  g.putImageData(image, 0, 0);
}

const DRAW: Record<Channel, (g: Pen, time: number) => void> = {
  新春特別節目: festival,
  歌仔戲: opera,
  新聞快報: news,
  沒有訊號: snow,
  關機: (g) => {
    g.fillStyle = '#0c0f0e';
    g.fillRect(0, 0, SIZE.width, SIZE.height);
  },
};

/** 老電視：畫面即時畫在貼圖上，點一下換一台 */
export class Television {
  private channel = 0;
  private wait = 0;
  private readonly pen: Pen;
  private readonly texture: THREE.CanvasTexture;

  constructor(screen: THREE.Mesh) {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE.width;
    canvas.height = SIZE.height;
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('畫不出電視畫面');
    this.pen = pen;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    screen.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false });
    fitPicture(screen.geometry);
  }

  next(): Channel {
    this.channel = (this.channel + 1) % CHANNELS.length;
    this.wait = 0;
    return this.current;
  }

  update(time: number, dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    // 電視不用每格都畫，省手機的電
    this.wait = 0.09;
    DRAW[this.current](this.pen, time);
    this.texture.needsUpdate = true;
  }

  private get current(): Channel {
    return CHANNELS[this.channel] ?? CHANNELS[0];
  }
}

/** 螢幕是斜放的弧面：用左右和高度重算貼圖座標 */
function fitPicture(geometry: THREE.BufferGeometry): void {
  const place = geometry.getAttribute('position');
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox ?? new THREE.Box3();
  const uv = Float32Array.from({ length: place.count * 2 }, (_, i) => {
    const at = Math.floor(i / 2);
    return i % 2 === 0
      ? (place.getX(at) - min.x) / (max.x - min.x)
      : (place.getY(at) - min.y) / (max.y - min.y);
  });
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
