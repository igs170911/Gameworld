interface Spot {
  readonly x: number;
  readonly z: number;
}

/** 牌桌和圍著坐的人，走過去要從外面繞 */
const TABLE = { x: 0, z: -1.5, radius: 10.6 } as const;
/** 離圈圈一單位，就用多少力道靠回圈上；太用力會走不到前面去 */
const PULL = { each: 0.5, most: 0.9 } as const;

/** 從 at 走到 goal 的直線，離圈圈中心最近的地方；最近點就在兩端表示沒有穿過去 */
function crosses(at: Spot, goal: Spot): boolean {
  const [dx, dz] = [goal.x - at.x, goal.z - at.z];
  const [cx, cz] = [TABLE.x - at.x, TABLE.z - at.z];
  const along = (cx * dx + cz * dz) / (dx * dx + dz * dz);
  if (along <= 0 || along >= 1) return false;
  const nearest = Math.hypot(cx - dx * along, cz - dz * along);
  const ends = Math.min(Math.hypot(cx, cz), Math.hypot(goal.x - TABLE.x, goal.z - TABLE.z));
  return nearest < Math.min(TABLE.radius, ends) - 0.3;
}

/** 現在該往哪個方向走（長度 1）。直線會穿過牌桌時，沿著桌邊往比較近的那一側繞 */
export function headingFor(at: Spot, goal: Spot): readonly [number, number] {
  const toGoal = [goal.x - at.x, goal.z - at.z] as const;
  if (!crosses(at, goal)) return unit(toGoal);
  const [ox, oz] = [at.x - TABLE.x, at.z - TABLE.z];
  const side = ox * toGoal[1] - oz * toGoal[0] < 0 ? -1 : 1;
  const [rx, rz] = unit([ox, oz]);
  const off = (TABLE.radius - Math.hypot(ox, oz)) * PULL.each;
  const out = Math.max(-PULL.most, Math.min(PULL.most, off));
  return unit([-rz * side + rx * out, rx * side + rz * out]);
}

function unit([x, z]: readonly [number, number]): readonly [number, number] {
  const length = Math.hypot(x, z) || 1;
  return [x / length, z / length];
}
