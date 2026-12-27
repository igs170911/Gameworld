import { describe, expect, it } from 'vitest';
import type { Mood } from '../src/scene/cast';
import { Habits } from '../src/scene/people/habits';

const FRAME = 1 / 30;
/** 固定的亂數，測試才會每次一樣 */
function dice(): () => number {
  let seed = 7;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
const calm = { mood: 'calm' as Mood, talking: false, busy: false };

describe('坐在牌桌邊的小動作', () => {
  it('沒事也會動，但不會一直動，也不會連續兩次一樣', () => {
    const habits = new Habits('uncle', dice());
    const done: { at: number; name: string }[] = [];
    for (let time = 0; time < 300; time += FRAME) {
      const name = habits.update(FRAME, calm);
      if (name) done.push({ at: time, name });
    }
    expect(done.length).toBeGreaterThan(15);
    expect(done.length).toBeLessThan(60);
    done.slice(1).forEach(({ at, name }, i) => {
      expect(name).not.toBe(done[i]?.name);
      expect(at - (done[i]?.at ?? 0)).toBeGreaterThan(4.5);
    });
  });

  it('聽到好笑的馬上笑，就算正在抓頭；開口講話會比手勢', () => {
    const habits = new Habits('cousin', dice());
    habits.update(FRAME, { ...calm, busy: true });
    expect(habits.update(FRAME, { ...calm, mood: 'laugh', busy: true })).toMatch(
      /^table(Laugh|Clap|Cheer)$/,
    );
    // 心情一直換也不會像抽筋
    expect(habits.update(FRAME, { ...calm, mood: 'worry', busy: true })).toBeNull();
    expect(habits.update(FRAME, { ...calm, talking: true })).toBe('tableTalk');
    expect(habits.update(FRAME, { ...calm, talking: true })).toBeNull();
  });

  it('生氣只有一種反應，連續生氣也做得出來', () => {
    const habits = new Habits('grandma', dice());
    expect(habits.update(3, { ...calm, mood: 'angry', busy: true })).toBe('tableAngry');
    habits.update(3, { ...calm, busy: true });
    expect(habits.update(3, { ...calm, mood: 'angry', busy: true })).toBe('tableAngry');
  });
});
