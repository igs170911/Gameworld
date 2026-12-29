import { describe, expect, it } from 'vitest';
import { Breath } from '../src/scene/breath';
import { Fall } from '../src/scene/fall';
import { LIVING_ROOM_GROUND } from '../src/scene/livingRoomGround';
import { along, planStunt } from '../src/scene/parkour';
import { Routine } from '../src/scene/routine';
import type { Block } from '../src/scene/terrain';
import { arrive } from '../src/scene/terrain';
import { Walker } from '../src/scene/walker';

const FRAME = 1 / 60;
const FLOOR = 0;

/** 一大片空地，中間只有這些東西；牆都在 z 正的那邊 */
function yard(...blocks: Block[]): void {
  arrive({
    ...LIVING_ROOM_GROUND,
    room: { left: -200, right: 200, back: -200, front: 200, floor: FLOOR, ceiling: 100 },
    rounds: [],
    shelves: [],
    blocks,
  });
}

const wall = (high: number, thick: number, rest: Partial<Block> = {}): Block => {
  return { x: 0, z: 10, halfX: 20, halfZ: thick / 2, top: FLOOR + high, ...rest };
};
const me = { x: 0, z: 5, lift: 0 };
const stunts = (lift = 0, heading = 0): readonly string[] => {
  return planStunt({ ...me, lift }, heading, 0)?.legs.map(({ stunt }) => stunt) ?? [];
};

function walkerAt(z: number): Walker {
  const walker = new Walker();
  walker.stand();
  walker.at = { x: 0, z };
  walker.heading = 0;
  walker.routine.onLeg = () => 0.8;
  return walker;
}
const run = (walker: Walker, seconds: number, ahead = 0): void => {
  for (let t = 0; t < seconds; t += FRAME) walker.step(ahead, 0, Math.PI, FRAME);
};

describe('面前的東西怎麼過', () => {
  it('薄的矮牆翻過去，厚的爬上去，高的先攀住再爬', () => {
    yard(wall(13, 2));
    expect(stunts()).toEqual(['vault']);
    yard(wall(13, 20, { z: 18 }));
    expect(stunts()).toEqual(['climb']);
    yard(wall(24, 20, { z: 18 }));
    expect(stunts()).toEqual(['hoist', 'climb']);
  });

  it('太高、太矮、背對著、太遠都不行', () => {
    yard(wall(40, 20, { z: 18 }));
    expect(stunts()).toEqual([]);
    yard(wall(2, 2));
    expect(stunts()).toEqual([]);
    yard(wall(13, 2));
    expect(stunts(0, Math.PI)).toEqual([]);
    yard(wall(13, 2, { z: 40 }));
    expect(stunts()).toEqual([]);
    yard({ x: 0, z: 10, halfX: 20, halfZ: 1 });
    expect(stunts()).toEqual([]);
  });

  it('樹叢只能翻過去，不能站上去', () => {
    yard(wall(10, 2, { flimsy: true }));
    expect(stunts()).toEqual(['vault']);
    yard(wall(10, 20, { z: 18, flimsy: true }));
    expect(stunts()).toEqual([]);
  });

  it('牆後面沒有地方站，就不翻', () => {
    yard(wall(13, 2), wall(60, 30, { z: 27 }));
    expect(stunts()).not.toContain('vault');
  });

  it('翻的時候中間最高，頭尾都在地上，手扶在牆頂', () => {
    yard(wall(13, 2));
    const [leg] = planStunt(me, 0, 0)?.legs ?? [];
    if (!leg) throw new Error('應該翻得過去');
    expect(along(leg, 0).lift).toBe(0);
    expect(along(leg, 0.5).lift).toBeGreaterThan(5);
    expect(along(leg, 1).lift).toBeCloseTo(0);
    expect(leg.grip.left[1]).toBeGreaterThan(13);
    expect(leg.to.z).toBeGreaterThan(11);
  });
});

describe('翻牆和掉下來', () => {
  it('真的翻到牆的另一邊；沒牆就回 false', () => {
    yard(wall(13, 2));
    const walker = walkerAt(6);
    expect(walker.obstacle).toBe('vault');
    expect(walker.scramble()).toBe(true);
    expect(walker.scramble()).toBe(false);
    expect(walker.obstacle).toBeNull();
    run(walker, 1);
    expect(walker.at.z).toBeGreaterThan(11);
    expect(walker.lift).toBe(0);
    expect(walker.scramble()).toBe(false);
  });

  it('爬到上面站著，走出邊緣就掉下去，落地會通知掉了多高', () => {
    yard(wall(13, 20, { z: 20 }));
    const walker = walkerAt(7);
    const drops: number[] = [];
    walker.fall.onLand = (drop) => drops.push(drop);
    expect(walker.obstacle).toBe('climb');
    walker.scramble();
    run(walker, 1.2);
    expect(walker.lift).toBeCloseTo(13, 1);
    expect(walker.head).toBeCloseTo(8.9 + 13, 1);
    run(walker, 3, 1);
    expect(walker.at.z).toBeGreaterThan(30);
    expect(walker.lift).toBeCloseTo(0, 1);
    expect(drops).toHaveLength(1);
    expect(drops[0]).toBeCloseTo(13, 0);
  });

  it('矮矮的台階直接踩上去，不算掉下來', () => {
    yard(wall(1.2, 20, { z: 20 }));
    const fall = new Fall();
    for (let i = 0; i < 60; i++) fall.update({ x: 0, z: 20 }, FRAME);
    expect(fall.lift).toBeCloseTo(1.2, 1);
    expect(fall.airtime).toBe(0);
  });
});

describe('一段一段做的動作', () => {
  it('手中間抓得最緊，做完就放開', () => {
    yard(wall(13, 2));
    const routine = new Routine();
    expect(routine.hold).toBeNull();
    expect(routine.update(FRAME)).toBeNull();
    routine.start(planStunt(me, 0, 0)?.legs ?? []);
    expect(routine.hold).toBeNull();
    routine.update(0.5);
    expect(routine.hold?.firm).toBeGreaterThan(0.5);
    routine.update(0.6);
    expect(routine.active).toBe(false);
    routine.stop();
    expect(routine.hold).toBeNull();
  });
});

describe('衝刺的力氣', () => {
  it('衝到沒力就慢下來，喘一會兒才能再衝', () => {
    const breath = new Breath();
    breath.sprinting = true;
    const pass = (seconds: number, going: boolean): void => {
      for (let t = 0; t < seconds; t += FRAME) breath.update(going, FRAME);
    };
    pass(4, true);
    expect(breath.sprinting).toBe(true);
    pass(5.1, true);
    expect(breath.left).toBeLessThan(0.3);
    pass(0.5, false);
    expect(breath.sprinting).toBe(false);
    pass(8, false);
    expect(breath.left).toBe(1);
    expect(breath.sprinting).toBe(true);
  });

  it('在外面按住衝刺跑得比較快', () => {
    yard();
    const [plain, fast] = [walkerAt(0), walkerAt(0)];
    fast.breath.sprinting = true;
    run(plain, 2, 1);
    run(fast, 2, 1);
    expect(fast.gait).toBe('sprint');
    expect(fast.at.z).toBeGreaterThan(plain.at.z + 10);
  });
});
