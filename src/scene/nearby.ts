/** 站多近、轉多少以內，算是面對這個人 */
const TALKING = { distance: 8.5, angle: 0.75 } as const;

interface Person {
  readonly name: string;
  readonly neck: { readonly x: number; readonly z: number };
}
interface Eye {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/** 你面前最近的那個人；家人坐著比較矮，眼睛平視時不會剛好對到，所以只看方向 */
export function nearestPerson(people: readonly Person[], eye: Eye): string | null {
  let best: { name: string; distance: number } | null = null;
  for (const { name, neck } of people) {
    const [dx, dz] = [neck.x - eye.x, neck.z - eye.z];
    const distance = Math.hypot(dx, dz);
    const turn = Math.atan2(-dx, -dz) - eye.yaw;
    const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    if (distance > TALKING.distance || off > TALKING.angle) continue;
    if (!best || distance < best.distance) best = { name, distance };
  }
  return best?.name ?? null;
}
