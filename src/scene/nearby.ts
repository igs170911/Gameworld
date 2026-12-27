/** 站多近、轉多少以內，算是面對這個人 */
const TALKING = { distance: 8.5, angle: 0.75 } as const;

interface Person {
  readonly name: string;
  readonly whereabouts: { readonly x: number; readonly z: number };
}
interface Eye {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/** 你面前最近的那個人；家人坐著比較矮，眼睛平視時不會剛好對到，所以只看方向 */
export function nearestPerson(people: readonly Person[], eye: Eye): string | null {
  let best: { name: string; distance: number } | null = null;
  for (const { name, whereabouts } of people) {
    const [dx, dz] = [whereabouts.x - eye.x, whereabouts.z - eye.z];
    const distance = Math.hypot(dx, dz);
    const turn = Math.atan2(-dx, -dz) - eye.yaw;
    const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    if (distance > TALKING.distance || off > TALKING.angle) continue;
    if (!best || distance < best.distance) best = { name, distance };
  }
  return best?.name ?? null;
}

interface Someone {
  /** 身體朝向的角度 */
  readonly facing: number;
  readonly whereabouts: { readonly x: number; readonly z: number };
}

/** 這個位置是不是在他背後，轉頭也看不到 */
export function isBehind({ facing, whereabouts }: Someone, at: { x: number; z: number }): boolean {
  const [dx, dz] = [at.x - whereabouts.x, at.z - whereabouts.z];
  const ahead = dx * Math.sin(facing) + dz * Math.cos(facing);
  return ahead < -0.25 * Math.hypot(dx, dz);
}
