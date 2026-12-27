import { describe, expect, it } from 'vitest';
import { Agenda } from '../src/street/agenda';
import type { Outburst, Senses } from '../src/street/temper';
import { Temper } from '../src/street/temper';
import { Vitals } from '../src/street/vitals';
import { MOST_STARS, Wanted } from '../src/street/wanted';

const FRAME = 1 / 30;
const NEXT_TO: Senses = { distance: 2, over: false, home: true };
const FAR: Senses = { ...NEXT_TO, distance: 14 };
const SAT_DOWN: Senses = { ...FAR, over: true };

function live(temper: Temper, seconds: number, senses: Senses): Outburst[] {
  const events: Outburst[] = [];
  for (let time = 0; time < seconds; time += FRAME) {
    const event = temper.update(FRAME, senses);
    if (event) events.push(event);
  }
  return events;
}

describe('家人的脾氣', () => {
  it('沒人惹就一直坐著', () => {
    const temper = new Temper('brave');
    expect(live(temper, 30, NEXT_TO)).toEqual([]);
    expect(temper.seated).toBe(true);
  });

  it('阿舅：站起來追、打得到就揮拳，你坐回去他也回去坐', () => {
    const temper = new Temper('brave');
    temper.provoke();
    expect(temper.phase).toBe('rising');
    const events = live(temper, 5, NEXT_TO);
    expect(events[0]).toBe('stood');
    expect(events.filter((e) => e === 'strike').length).toBeGreaterThan(1);
    expect(live(temper, 5, SAT_DOWN)).toContain('sat');
    expect(temper.seated).toBe(true);
  });

  it('阿嬤：離得遠就丟拖鞋，靠近才動手', () => {
    const temper = new Temper('thrower');
    temper.provoke();
    expect(live(temper, 6, FAR)).toContain('throw');
    expect(live(temper, 6, NEXT_TO)).toContain('strike');
  });

  it('表妹：先跑開，惹到第三次才還手', () => {
    const temper = new Temper('timid');
    temper.provoke();
    live(temper, 1.5, NEXT_TO);
    expect(temper.phase).toBe('fleeing');
    temper.provoke();
    temper.hurt(0.1);
    expect(live(temper, 4, NEXT_TO)).toContain('strike');
  });

  it('打到沒力就倒地，過一下自己爬起來；倒地時打不到', () => {
    const temper = new Temper('brave');
    expect(temper.hurt(2)).toBe(false);
    expect(temper.hurt(4)).toBe(true);
    expect(temper.awake).toBe(false);
    expect(temper.hurt(9)).toBe(false);
    expect(live(temper, 8, NEXT_TO)).toContain('woke');
    live(temper, 2.2, NEXT_TO);
    expect(temper.awake).toBe(true);
  });

  it('被搶先舉手，放過他就回去坐；走回去的路上再惹又追上來', () => {
    const temper = new Temper('brave');
    temper.threaten();
    expect(temper.phase).toBe('cowering');
    live(temper, 4.1, { ...FAR, home: false });
    expect(temper.phase).toBe('leaving');
    temper.provoke();
    expect(temper.phase).toBe('chasing');
    // 氣一陣子就算了
    live(temper, 20, { ...FAR, home: false });
    expect(temper.phase).toBe('leaving');
  });
});

describe('星星和血量', () => {
  it('壞事越做星星越多，最多五顆，安分一陣子慢慢消', () => {
    const wanted = new Wanted();
    expect(wanted.stars).toBe(0);
    wanted.commit('rob');
    expect(wanted.stars).toBe(1);
    for (let i = 0; i < 5; i++) wanted.commit('flip');
    expect(wanted.stars).toBe(MOST_STARS);
    wanted.update(12.5);
    wanted.update(6);
    expect(wanted.stars).toBeLessThan(MOST_STARS);
    wanted.clear();
    expect(wanted.stars).toBe(0);
  });

  it('挨五下倒地；連續兩下太近只算一下；沒事會回血', () => {
    const vitals = new Vitals();
    expect(vitals.hurt()).toBe(false);
    expect(vitals.hurt()).toBe(false);
    expect(vitals.hearts).toBe(4);
    vitals.update(7);
    vitals.update(3);
    expect(vitals.hearts).toBe(5);
    const falls = Array.from({ length: 5 }, () => {
      vitals.update(1);
      return vitals.hurt();
    });
    expect(falls).toEqual([false, false, false, false, true]);
    vitals.update(20);
    expect(vitals.hearts).toBe(0);
    vitals.heal();
    expect(vitals.hearts).toBe(5);
  });

  it('排好的事時間到才做，做完可以再排', () => {
    const agenda = new Agenda();
    const done: string[] = [];
    agenda.after(0.5, () => {
      done.push('first');
      agenda.after(0.5, () => done.push('second'));
    });
    agenda.update(0.4);
    expect(done).toEqual([]);
    agenda.update(0.2);
    expect(done).toEqual(['first']);
    agenda.update(0.6);
    expect(done).toEqual(['first', 'second']);
  });
});
