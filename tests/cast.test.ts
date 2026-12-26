import { describe, expect, it } from 'vitest';
import { Actor, blinkAt } from '../src/scene/cast';

const FRAME = 1 / 60;
const [LAUGH, TALK] = [1, 4];

function run(actor: Actor, seconds: number): void {
  for (let time = 0; time < seconds; time += FRAME) actor.update(time, FRAME);
}
const actor = (): Actor => new Actor('grandma', 2, 0, { x: 0, y: 2, z: -5 });

describe('家人的表情和動作', () => {
  it('每個人都會眨眼，但大部分時間睜著', () => {
    for (const index of [1, 2, 3]) {
      const samples = Array.from({ length: 6000 }, (_, i) => blinkAt(i / 100, index));
      expect(Math.max(...samples)).toBeGreaterThan(0.95);
      expect(samples.filter((n) => n > 0).length).toBeLessThan(samples.length * 0.1);
    }
  });

  it('笑一下就停', () => {
    const person = actor();
    person.feel('laugh', 1.5);
    run(person, 1);
    expect(person.shapes[LAUGH]).toBeGreaterThan(0.9);
    run(person, 3);
    expect(person.shapes[LAUGH]).toBeLessThan(0.01);
  });

  it('說話時嘴巴會動，說完閉上', () => {
    const person = actor();
    person.talk(1);
    let widest = 0;
    for (let i = 0; i < 50; i++) {
      person.update(i * FRAME, FRAME);
      widest = Math.max(widest, person.shapes[TALK] ?? 0);
    }
    expect(widest).toBeGreaterThan(0.4);
    run(person, 3);
    expect(person.shapes[TALK]).toBeLessThan(0.01);
  });

  it('頭會轉向你，但轉不過肩膀，你在背後就不看', () => {
    const person = actor();
    person.lookAt({ x: 4, y: 9, z: 3 });
    run(person, 3);
    expect(person.turn.x).toBeGreaterThan(0.3);
    person.lookAt({ x: 9, y: 9, z: -7 });
    run(person, 3);
    expect(person.turn.x).toBeLessThanOrEqual(1.05);
    person.lookAt({ x: 0.5, y: 9, z: -12 });
    run(person, 3);
    expect(Math.abs(person.turn.x)).toBeLessThan(0.1);
  });
});
