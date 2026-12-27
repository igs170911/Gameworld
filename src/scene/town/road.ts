import type { Spot } from '../terrain';
import { CENTRE } from './ground';

/** 路中線每隔幾公尺一個點、第一點在哪；跟 render/street/bake.py 一樣 */
const EACH = 8;
const FIRST = -32;
/** 光影圖裡地面那塊：一格多大、分成上下兩排、離路中線多遠 */
const SHEET = { size: 2048, metre: 8, half: 36.25, row: 580 } as const;
const ROWS = [
  { from: -63, until: 136 },
  { from: 130, until: Infinity },
] as const;

/** 沿著路走了幾公尺、離路中線幾公尺（右邊是正的） */
export function alongRoad({ x, z }: Spot): { ahead: number; aside: number } {
  const parts = CENTRE.slice(1).map((end, i) => {
    const start = CENTRE[i] ?? end;
    const [dx, dz] = [end.x - start.x, end.z - start.z];
    const length = Math.hypot(dx, dz);
    const share = ((x - start.x) * dx + (z - start.z) * dz) / length ** 2;
    // 頭尾兩段往外延長
    const low = i === 0 ? -Infinity : 0;
    const high = i === CENTRE.length - 2 ? Infinity : 1;
    const on = Math.min(high, Math.max(low, share));
    const [ox, oz] = [x - start.x - dx * on, z - start.z - dz * on];
    const aside = Math.hypot(ox, oz) * (dx * oz - dz * ox < 0 ? -1 : 1);
    return { ahead: FIRST + (i + on) * EACH, aside: aside / 10 };
  });
  return parts.reduce((best, part) => (Math.abs(part.aside) < Math.abs(best.aside) ? part : best));
}

/** 地上的這一點在光影圖的哪裡，從左上角算，0 到 1 */
export function onRoad(at: Spot): { u: number; v: number } {
  const { ahead, aside } = alongRoad(at);
  const { size, metre, half, row } = SHEET;
  const line = ahead < ROWS[0].until ? 0 : 1;
  const across = Math.min(half - 1, Math.max(1 - half, aside));
  return {
    u: ((ahead - ROWS[line].from) * metre) / size,
    v: ((across + half) * metre + line * row) / size,
  };
}

/** 沿著路 ahead 公尺、離路中線 aside 公尺的地方，和路在那裡往哪個方向 */
export function besideRoad(ahead: number, aside: number): Spot & { readonly along: number } {
  const place = Math.min(CENTRE.length - 2, Math.max(0, Math.floor((ahead - FIRST) / EACH)));
  const [start, end] = [CENTRE[place], CENTRE[place + 1]];
  if (!start || !end) return { x: 0, z: 0, along: 0 };
  const share = (ahead - FIRST) / EACH - place;
  const [dx, dz] = [end.x - start.x, end.z - start.z];
  const length = Math.hypot(dx, dz);
  return {
    x: start.x + dx * share - (dz / length) * aside * 10,
    z: start.z + dz * share + (dx / length) * aside * 10,
    along: Math.atan2(dx, dz),
  };
}
