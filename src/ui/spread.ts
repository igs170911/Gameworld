/** 一個對話泡泡：x 是中間、bottom 是下緣，單位是像素 */
export interface Balloon {
  readonly x: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

const GAP = 6;

const beside = (a: Balloon, b: Balloon): boolean =>
  Math.abs(a.x - b.x) >= (a.width + b.width) / 2 + GAP;
const clash = (a: Balloon, b: Balloon): boolean =>
  !beside(a, b) && a.bottom > b.bottom - b.height - GAP && b.bottom > a.bottom - a.height - GAP;

/** 疊到別人的泡泡就往上移；上面沒位子（高過 ceiling）才放到最下面那個的下面 */
export function spread(balloons: readonly Balloon[], ceiling: number): readonly Balloon[] {
  const placed: Balloon[] = [];
  for (const balloon of balloons) {
    let spot = balloon;
    // 從最低的開始讓，一路往上，不會又撞回去
    const fromLow = [...placed].sort((a, b) => b.bottom - b.height - (a.bottom - a.height));
    for (const other of fromLow) {
      if (clash(spot, other)) spot = { ...spot, bottom: other.bottom - other.height - GAP };
    }
    if (spot !== balloon && spot.bottom - spot.height < ceiling) {
      const lowest = Math.max(...placed.map((other) => other.bottom));
      spot = { ...spot, bottom: lowest + GAP + spot.height };
    }
    placed.push(spot);
  }
  return placed;
}
