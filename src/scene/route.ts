import type { Spot } from './terrain';
import { here } from './terrain';

/** 離圈圈一單位，就用多少力道靠回圈上；太用力會走不到前面去 */
const PULL = { each: 0.5, most: 0.9 } as const;

/** 從 at 走到 goal 的直線，離圈圈中心最近的地方；最近點就在兩端表示沒有穿過去 */
function crosses(at: Spot, goal: Spot): boolean {
  const { circle } = here();
  const [dx, dz] = [goal.x - at.x, goal.z - at.z];
  const [cx, cz] = [circle.x - at.x, circle.z - at.z];
  const along = (cx * dx + cz * dz) / (dx * dx + dz * dz);
  if (along <= 0 || along >= 1) return false;
  const nearest = Math.hypot(cx - dx * along, cz - dz * along);
  const ends = Math.min(Math.hypot(cx, cz), Math.hypot(goal.x - circle.x, goal.z - circle.z));
  return nearest < Math.min(circle.radius, ends) - 0.3;
}

/** 現在該往哪個方向走（長度 1）。直線會穿過牌桌時，沿著桌邊往比較近的那一側繞 */
export function headingFor(at: Spot, goal: Spot): readonly [number, number] {
  const toGoal = [goal.x - at.x, goal.z - at.z] as const;
  if (!crosses(at, goal)) return unit(toGoal);
  const { circle } = here();
  const [ox, oz] = [at.x - circle.x, at.z - circle.z];
  const side = ox * toGoal[1] - oz * toGoal[0] < 0 ? -1 : 1;
  const [rx, rz] = unit([ox, oz]);
  const off = (circle.radius - Math.hypot(ox, oz)) * PULL.each;
  const out = Math.max(-PULL.most, Math.min(PULL.most, off));
  return unit([-rz * side + rx * out, rx * side + rz * out]);
}

function unit([x, z]: readonly [number, number]): readonly [number, number] {
  const length = Math.hypot(x, z) || 1;
  return [x / length, z / length];
}
