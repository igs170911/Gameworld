import { describe, expect, it } from 'vitest';
import { reactTo, VERBS } from '../src/app/touches';
import { thingOf } from '../src/scene/things';
import type { PlainThing, Touch } from '../src/scene/things';
import { seededRandom } from '../src/rules/random';

const SPECIAL = ['tv', 'fan', 'door', 'cup', 'house'];
const plain = Object.keys(VERBS).filter((name) => !SPECIAL.includes(name)) as PlainThing[];

describe('摸東西', () => {
  it('每樣東西都有字、有聲音', () => {
    const random = seededRandom(3);
    for (const thing of plain) {
      const { note, noise } = reactTo({ thing }, random);
      expect(note.length).toBeGreaterThan(2);
      expect(note).not.toContain('undefined');
      expect(noise).toBeTruthy();
    }
  });

  it('摸房子會說門牌，掛了招牌的說是哪一種桌遊', () => {
    const at = (game: number): string =>
      reactTo({ thing: 'house', number: 12, game }, seededRandom(3)).note;
    expect(at(0)).toContain('12 號，「象棋館」');
    expect(at(-1)).toContain('還沒決定');
    expect(thingOf('house12')).toBe('house');
  });

  it('開和關、滿和空，說的話不一樣', () => {
    const pairs: [Touch, Touch][] = [
      [
        { thing: 'door', on: true },
        { thing: 'door', on: false },
      ],
      [
        { thing: 'fan', on: true },
        { thing: 'fan', on: false },
      ],
      [
        { thing: 'cup', full: true },
        { thing: 'cup', full: false },
      ],
    ];
    for (const [a, b] of pairs)
      expect(reactTo(a, Math.random).note).not.toBe(reactTo(b, Math.random).note);
  });

  it('零件的名字對得到東西，不認識的就不能摸', () => {
    expect(thingOf('blades')).toBe('fan');
    expect(thingOf('candles1')).toBe('altar');
    expect(thingOf('door')).toBe('door');
    expect(thingOf('floor')).toBeNull();
  });
});
