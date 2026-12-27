import { sortHand } from '../rules/hand';
import type { CardId, Game, Meld, Seat } from '../rules/types';

/** 一張牌在世界裡的位置。牌面朝 +z、頭朝 +y，再依 x、y、z 旋轉（YXZ 順序） */
export interface Pose {
  readonly at: readonly [number, number, number];
  readonly turn: readonly [number, number, number];
  readonly scale: number;
}

export const CARD = { width: 0.64, height: 0.947, thickness: 0.024 } as const;
export const TABLE_RADIUS = 4.7;
/** 自己、右邊、對面、左邊；角度從正對面算起。左右兩家往後坐一點，手機才看得到 */
const SEAT_ANGLES = [Math.PI, 0.9, 0, -0.9] as const;

/** 掉在地上的牌 */
const SPILL = -7.15;
const UP = -Math.PI / 2;
const DOWN = Math.PI / 2;
const POOL = { columns: 8, left: -2.05, top: -1.35, dx: 0.59, dy: 0.86, scale: 0.86 } as const;
const PILES = [
  [-3.2, 2.15],
  [-2.45, 2.75],
] as const;
/** 每家吃的牌放哪裡：第一組的位置，和下一組往哪邊排 */
const MELD_SPOTS = [
  { x: -1.3, z: 3.35, columns: 5, dx: 1.12, dz: 0, scale: 0.88 },
  { x: 2.95, z: 0.05, columns: 2, dx: 0.92, dz: 0.86, scale: 0.72 },
  { x: -1.5, z: -2.55, columns: 4, dx: 0.98, dz: 0, scale: 0.72 },
  { x: -4.05, z: 0.05, columns: 2, dx: 0.92, dz: 0.86, scale: 0.72 },
] as const;

const seatPoint = (seat: Seat, radius: number): [number, number] => {
  const angle = SEAT_ANGLES[seat] ?? 0;
  return [Math.sin(angle) * radius, -Math.cos(angle) * radius];
};

const flat = (x: number, z: number, level: number, scale: number): Pose => ({
  at: [x, 0.03 + level * CARD.thickness, z],
  turn: [UP, 0, 0],
  scale,
});

function pilePose(index: number, total: number): Pose {
  const half = Math.ceil(total / 2);
  const second = index >= half;
  const [x, z] = second ? PILES[1] : PILES[0];
  const level = second ? index - half : index;
  // 每張稍微歪一點，才像人疊的
  const skew = 0.25 + Math.sin(index * 7.3) * 0.03;
  return { at: [x, 0.03 + level * CARD.thickness, z], turn: [DOWN, 0, skew], scale: 0.95 };
}

function poolPose(index: number): Pose {
  const { columns, left, top, dx, dy, scale } = POOL;
  const x = left + (index % columns) * dx + Math.sin(index * 5.1) * 0.02;
  const row = Math.floor(index / columns);
  const pose = flat(x, top + (row % 4) * dy, Math.floor(row / 4), scale);
  return { ...pose, turn: [UP, 0, Math.sin(index * 3.7) * 0.05] };
}

/** 剛丟出來的牌浮在桌子中間，大一點，讓大家看清楚 */
const SPOTLIGHT: Pose = { at: [0, 1.5, 0.5], turn: [-0.85, 0, 0], scale: 2.3 };

function handPose(seat: Seat, index: number, count: number): Pose {
  if (seat === 0) return { at: [0, 0.2, 5.6], turn: [UP, 0, 0], scale: 0 };
  const angle = SEAT_ANGLES[seat] ?? 0;
  const [cx, cz] = seatPoint(seat, 3.75);
  const offset = (index - (count - 1) / 2) * 0.15;
  const lift = 0.5 - Math.abs(offset) * 0.05;
  return {
    at: [cx + Math.cos(angle) * offset, lift, cz + Math.sin(angle) * offset],
    // 背面朝桌子中間，每張錯開一點點避免重疊閃爍
    turn: [0.18, Math.PI - angle + 0.09, -offset * 0.12],
    scale: 0.9,
  };
}

function shownHandPose(seat: Seat, index: number, count: number): Pose {
  const angle = SEAT_ANGLES[seat] ?? 0;
  const [cx, cz] = seatPoint(seat, seat === 0 ? 2.4 : 3.6);
  const offset = (index - (count - 1) / 2) * (seat === 0 ? 0.42 : 0.24);
  const side = seat === 0 ? 1 : Math.cos(angle);
  const depth = seat === 0 ? 0 : Math.sin(angle);
  return {
    at: [cx + side * offset, 0.05 + index * 0.012, cz + depth * offset],
    turn: [UP, 0, seat === 0 ? 0 : -angle],
    scale: seat === 0 ? 1 : 0.75,
  };
}

/** 人離開位子：手牌蓋在桌上，不能趁機偷看 */
function laidPose(seat: Seat, index: number, count: number): Pose {
  const pose = shownHandPose(seat, index, count);
  return { ...pose, turn: [DOWN, 0, SEAT_ANGLES[seat] ?? 0] };
}

function meldPoses(seat: Seat, meld: Meld, order: number, revealed: boolean): Pose[] {
  const spot = MELD_SPOTS[seat] ?? MELD_SPOTS[0];
  const x = spot.x + (order % spot.columns) * spot.dx;
  const z = spot.z + Math.floor(order / spot.columns) * spot.dz;
  return meld.cards.map((_, i) => {
    const pose = flat(x + i * 0.17 * spot.scale, z, i, spot.scale);
    // 暗槓蓋著；自己的留最上面一張給自己看
    const covered = meld.form === 'hidden' && !revealed && !(seat === 0 && i === 3);
    return covered ? { ...pose, turn: [DOWN, 0, 0] } : pose;
  });
}

/** 從牌局狀態算出每一張牌該在哪裡。畫面只負責讓牌飛過去 */
export function layoutTable(game: Game, away: ReadonlySet<Seat> = new Set()): Map<CardId, Pose> {
  const poses = new Map<CardId, Pose>();
  const over = game.phase.name === 'over';
  const pending = game.phase.name === 'claim' ? game.phase.discard.card : null;
  game.wall.forEach((card, i) => poses.set(card, pilePose(i, game.wall.length)));
  game.river.forEach(({ card }, i) => poses.set(card, card === pending ? SPOTLIGHT : poolPose(i)));
  game.players.forEach((player, seat) => {
    const waiting = away.has(seat) ? laidPose : handPose;
    const place = over ? shownHandPose : waiting;
    sortHand(player.hand).forEach((card, i) => poses.set(card, place(seat, i, player.hand.length)));
    player.melds.forEach((meld, order) => {
      const spots = meldPoses(seat, meld, order, over);
      meld.cards.forEach((card, i) => poses.set(card, spots[i] ?? SPOTLIGHT));
    });
  });
  return poses;
}

/** 掀桌以後，全部的牌散在桌子周圍的地上 */
export function scatter(game: Game): Map<CardId, Pose> {
  const poses = layoutTable(game);
  let i = 0;
  for (const card of poses.keys()) {
    i++;
    const [angle, far] = [i * 2.4, 5 + ((i * 7.3) % 7)];
    const at = [Math.sin(angle) * far, SPILL + i * 0.004, Math.cos(angle) * far] as const;
    poses.set(card, { at, turn: [i % 3 === 0 ? UP : DOWN, 0, i * 1.7], scale: 1 });
  }
  return poses;
}
