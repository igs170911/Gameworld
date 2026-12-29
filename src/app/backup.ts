import type { Seat } from '../rules/types';

interface Backup {
  readonly stars: number;
  readonly seat: Seat;
}
/** 在家幾顆星的時候，誰會站起來：舅舅、阿嬤、表妹 */
const FAMILY: readonly Backup[] = [
  { stars: 2, seat: 1 },
  { stars: 3, seat: 2 },
  { stars: 4, seat: 3 },
];
/** 在街上打人，另外兩個路人看不下去 */
const BYSTANDERS: readonly Backup[] = [
  { stars: 3, seat: 4 },
  { stars: 4, seat: 6 },
];

/** 鬧到這麼多顆星，有誰會出來管 */
export const whoSteps = (stars: number, outside: boolean): readonly Seat[] =>
  (outside ? BYSTANDERS : FAMILY).filter((one) => stars >= one.stars).map(({ seat }) => seat);
