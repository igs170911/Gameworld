import { button, find } from './dom';

/** 地圖要的資料：一格一格是什麼地，和可以直接過去的地方 */
export interface Chart {
  readonly size: number;
  readonly step: number;
  readonly left: number;
  readonly back: number;
  readonly land: Uint8Array;
  readonly places: readonly Place[];
}
export interface Place {
  readonly name: string;
  readonly x: number;
  readonly z: number;
}
/** 你在哪、面向哪裡 */
interface Traveller {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
}

/** 每種地的顏色，順序跟平面圖一樣：空地、稻田、菜園、樹林、路、水、房子… */
const COLOURS = [
  ...(['#8a9468', '#9fbf6a', '#d2b867', '#a89c6c', '#6fa257', '#8a9468', '#4f7446'] as const),
  ...(['#b9b3a4', '#f3ead6', '#ddd2ba', '#6ea3c4', '#8fb0ad', '#a4553c', '#a3a981'] as const),
  ...(['#aba488', '#3b3f3a'] as const),
];
/** 小地圖看得到多遠（格） */
const SPAN = 84;

const pen = (canvas: HTMLCanvasElement): CanvasRenderingContext2D | null => canvas.getContext('2d');

/** 整張地圖先畫好一次，之後只要搬 */
function print({ size, land }: Chart): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = size;
  const inks = COLOURS.map((hex) => Number.parseInt(hex.slice(1), 16));
  const image = new ImageData(size, size);
  const pixels = new DataView(image.data.buffer);
  land.forEach((kind, i) => {
    pixels.setUint32(i * 4, (((inks[kind] ?? 0) << 8) | 255) >>> 0);
  });
  pen(sheet)?.putImageData(image, 0, 0);
  return sheet;
}

/** 你在的位置：一個朝著前面的箭頭 */
function arrow(to: CanvasRenderingContext2D, size: number): void {
  to.beginPath();
  to.moveTo(0, -size);
  to.lineTo(size * 0.72, size * 0.8);
  to.lineTo(0, size * 0.4);
  to.lineTo(-size * 0.72, size * 0.8);
  to.closePath();
  to.fillStyle = '#e0342b';
  to.strokeStyle = '#fff8e8';
  to.lineWidth = size * 0.3;
  to.stroke();
  to.fill();
}

/** 左上角的小地圖，和點開來的整張地圖 */
export class Atlas {
  private readonly sheet: HTMLCanvasElement;

  constructor(private readonly chart: Chart) {
    this.sheet = print(chart);
  }

  /** 小地圖：你在中間，面向的方向朝上 */
  radar(canvas: HTMLCanvasElement, me: Traveller): void {
    const to = pen(canvas);
    if (!to) return;
    const { width } = canvas;
    const [x, z] = this.spot(me);
    to.setTransform(1, 0, 0, 1, 0, 0);
    to.fillStyle = COLOURS[15] ?? '';
    to.fillRect(0, 0, width, width);
    to.translate(width / 2, width / 2);
    to.rotate(me.heading - Math.PI);
    to.scale(width / SPAN, width / SPAN);
    to.imageSmoothingEnabled = true;
    to.drawImage(this.sheet, -x, -z);
    to.setTransform(1, 0, 0, 1, width / 2, width / 2);
    arrow(to, width * 0.075);
  }

  /** 整張地圖，北邊的路朝上 */
  whole(canvas: HTMLCanvasElement, me: Traveller): void {
    const to = pen(canvas);
    if (!to) return;
    const { width } = canvas;
    const scale = width / this.chart.size;
    to.setTransform(1, 0, 0, 1, 0, 0);
    to.drawImage(this.sheet, 0, 0, width, width);
    to.font = `900 ${width * 0.026}px sans-serif`;
    to.textAlign = 'center';
    for (const place of this.chart.places) this.label(to, place, scale);
    const [x, z] = this.spot(me);
    to.setTransform(1, 0, 0, 1, x * scale, z * scale);
    to.rotate(Math.PI - me.heading);
    arrow(to, width * 0.02);
  }

  private label(to: CanvasRenderingContext2D, place: Place, scale: number): void {
    const [x, z] = this.spot(place);
    to.beginPath();
    to.arc(x * scale, z * scale, 6, 0, Math.PI * 2);
    to.fillStyle = '#e0342b';
    to.fill();
    to.lineWidth = 5;
    to.strokeStyle = '#fff8e8';
    to.strokeText(place.name, x * scale, z * scale - 14);
    to.fillStyle = '#2a1a12';
    to.fillText(place.name, x * scale, z * scale - 14);
  }

  /** 在地圖的第幾格 */
  private spot({ x, z }: { readonly x: number; readonly z: number }): readonly [number, number] {
    const { left, back, step } = this.chart;
    return [(x - left) / step, (z - back) / step];
  }
}

/** 地圖下面一排地點，點了就過去；第一個是回阿嬤家 */
export function listPlaces(places: readonly Place[], onGo: (place: Place | null) => void): void {
  const home = button('阿嬤家', 'btn main', () => {
    onGo(null);
  });
  const others = places.map((place) =>
    button(place.name, 'btn', () => {
      onGo(place);
    }),
  );
  find('places').replaceChildren(home, ...others);
}
