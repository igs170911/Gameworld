import type { Random } from '../rules/types';

const used = new Map<string, number>();

/** 從講過最少次的裡面挑一句，全部講完一輪才會重複 */
export function pickFresh(lines: readonly string[], random: Random): string {
  const times = lines.map((line) => used.get(line) ?? 0);
  const least = Math.min(...times);
  const fresh = lines.filter((_, i) => times[i] === least);
  const line = fresh[Math.floor(random() * fresh.length)] ?? '';
  used.set(line, least + 1);
  return line;
}
