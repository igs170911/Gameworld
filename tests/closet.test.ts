import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Change } from '../src/app/closet';
import { dressed, FIRST_LOOK, Layers, MINE, quickChanges, readLook } from '../src/app/closet';
import { loadLook, saveLook } from '../src/app/storage';
import type { ClothId, Slot } from '../src/scene/people/clothes';
import { CLOTHES } from '../src/scene/people/clothes';

const SLOTS = ['top', 'bottom', 'shoes', 'hat'] as const satisfies readonly Slot[];
const anyChange = fc.constantFrom(...SLOTS).chain((slot): fc.Arbitrary<Change> => {
  return fc.record({ slot: fc.constant(slot), id: fc.constantFrom(null, ...MINE[slot]) });
});

describe('衣櫃', () => {
  it('每一件都放在對的地方', () => {
    for (const slot of SLOTS) for (const id of MINE[slot]) expect(CLOTHES[id].slot).toBe(slot);
  });

  it('不管怎麼換，上衣、褲子、鞋子都有穿', async () => {
    await fc.assert(
      fc.property(fc.array(anyChange), (changes) => {
        const look = changes.reduce(dressed, FIRST_LOOK);
        for (const slot of ['top', 'bottom', 'shoes'] as const)
          expect(MINE[slot]).toContain(look[slot]);
      }),
    );
  });

  it('隨手脫外套，裡面還有 T 恤；再穿回原本那件', () => {
    const [off] = quickChanges({ ...FIRST_LOOK, top: 'hoodie' });
    expect(off).toEqual({ label: '脫外套', slot: 'top', id: 'tee' });
    const [on] = quickChanges({ ...FIRST_LOOK, top: 'tee' }, 'hoodie');
    expect(on).toEqual({ label: '穿外套', slot: 'top', id: 'hoodie' });
  });

  it('戴著帽子才能拿下來', () => {
    expect(quickChanges(FIRST_LOOK)).toHaveLength(1);
    const look = { ...FIRST_LOOK, hat: 'straw_hat' } as const;
    expect(quickChanges(look)[1]).toEqual({ label: '拿下斗笠', slot: 'hat', id: null });
  });

  it('存檔壞了、或衣服已經沒有了，就穿原本的', () => {
    expect(readLook(null)).toEqual(FIRST_LOOK);
    expect(readLook({ top: 'cousin_tee', bottom: 3, hat: 'nope' })).toEqual(FIRST_LOOK);
    const look = { top: 'tee', bottom: 'shorts', shoes: 'canvas_shoes', hat: 'cap' };
    expect(readLook(look)).toEqual(look);
  });
});

describe('家人的外套', () => {
  it('穿上再脫掉，裡面都還有一件', () => {
    const layers = new Layers();
    for (const seat of [1, 2, 3] as const) {
      const before = layers.isWarm(seat);
      const [first, second] = [layers.flip(seat), layers.flip(seat)] as [ClothId, ClothId];
      expect(first).not.toBe(second);
      expect(CLOTHES[before ? second : first].outer).toBe(true);
      expect(CLOTHES[first].slot).toBe('top');
      expect(layers.isWarm(seat)).toBe(before);
    }
  });

  it('你的外套不歸這裡管', () => {
    expect(new Layers().flip(0)).toBeNull();
  });
});

describe('記得穿什麼', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('關掉再打開，還是同一套', () => {
    const drawer = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => drawer.get(key) ?? null,
      setItem: (key: string, value: string) => drawer.set(key, value),
    });
    expect(loadLook()).toEqual(FIRST_LOOK);
    const look = { ...FIRST_LOOK, top: 'denim_jacket', hat: 'cap' } as const;
    saveLook(look);
    expect(loadLook()).toEqual(look);
  });

  it('不能存的時候照樣能玩', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(() => {
      saveLook(FIRST_LOOK);
    }).not.toThrow();
    expect(loadLook()).toEqual(FIRST_LOOK);
  });
});
