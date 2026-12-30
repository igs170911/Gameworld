/** 碗裡的四顆骰子 */
export type Dice = readonly [number, number, number, number];

/** 四顆一樣，什麼都贏 */
const ALIKE = 100;
const BEST = 12;
const WORST = 3;
const DIGITS = [
  '',
  '',
  '',
  '三',
  '四',
  '五',
  '六',
  '七',
  '八',
  '九',
  '十',
  '十一',
  '十二',
] as const;

export function rollDice(random: () => number): Dice {
  const one = (): number => 1 + Math.floor(random() * 6);
  return [one(), one(), one(), one()];
}

/**
 * 十八啦算幾點：兩顆一樣的不算，另外兩顆加起來。
 * 兩對就算大的那對；四顆一樣最大；沒有一對、或三顆一樣，這把不算
 */
export function pointsOf(dice: Dice): number | null {
  const [a, b, c, d] = [...dice].sort((one, other) => one - other) as [
    number,
    number,
    number,
    number,
  ];
  if (a === d) return ALIKE;
  if (a === c || b === d) return null;
  if (a === b) return c + d;
  if (b === c) return a + d;
  return c === d ? a + b : null;
}

/** 喊出來的名字 */
export function nameOfPoints(points: number | null): string {
  if (points === null) return '沒點';
  if (points === ALIKE) return '一色';
  if (points === BEST) return '十八啦';
  return points === WORST ? '逼機' : `${DIGITS[points] ?? ''}點`;
}

export type Outcome = 'win' | 'lose' | 'tie';

/** 你跟老闆比 */
export function compare(mine: number, his: number): Outcome {
  if (mine === his) return 'tie';
  return mine > his ? 'win' : 'lose';
}
