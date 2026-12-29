import { beforeEach, describe, expect, it } from 'vitest';
import { whoSteps } from '../src/app/backup';
import type { Folk } from '../src/scene/folk';
import { between, knockback } from '../src/scene/knock';
import { LIVING_ROOM_GROUND } from '../src/scene/livingRoomGround';
import { arrive } from '../src/scene/terrain';
import { STREET_GROUND } from '../src/scene/town/ground';
import { Temper } from '../src/street/temper';
import { angry, person, ring } from './ring';

beforeEach(() => {
  arrive(STREET_GROUND);
});

describe('格擋、閃躲', () => {
  it('擋下一拳，對方會愣住，馬上還手就是推開', () => {
    const uncle = person(7);
    angry(uncle);
    const { me, combat, heard } = ring([uncle]);
    combat.guard.hold(true);
    combat.guard.receive(uncle as unknown as Folk, false);
    expect(heard).toEqual(['blocked']);
    expect(uncle.temper.phase).toBe('reeling');
    combat.attack();
    expect(me.done).toEqual(['shove']);
    combat.guard.hold(false);
    expect(me.posture).toBe('stand');
  });

  it('沒擋就挨打；背後擋不到；太遠打不到；拖鞋也擋得住', () => {
    const uncle = person(7);
    const { me, combat, heard } = ring([uncle]);
    const from = uncle as unknown as Folk;
    combat.guard.receive(from, false);
    me.posture = 'block';
    me.heading = Math.PI;
    combat.guard.receive(from, false);
    combat.guard.pelted();
    me.posture = 'stand';
    combat.guard.pelted();
    me.at = { x: 0, z: -9 };
    combat.guard.receive(from, false);
    expect(heard).toEqual(['hurt', 'hurt', 'blocked', 'hurt', 'whoosh']);
  });

  it.each([
    [0, 'roll'],
    [Math.PI / 2, 'dodgeL'],
    [-Math.PI / 2, 'dodgeR'],
    [Math.PI, 'dodge'],
  ])('走著按就往那邊閃：%f', (heading, move) => {
    const uncle = person(7);
    angry(uncle);
    const { me, combat, heard } = ring([uncle, person(40)]);
    me.speed = 12;
    me.heading = heading;
    combat.guard.hold(true);
    expect(me.done).toEqual([move]);
    combat.guard.receive(uncle as unknown as Folk, false);
    expect(heard).toEqual(['whoosh']);
    combat.guard.hold(true);
    expect(me.done).toHaveLength(1);
  });
});

describe('被推出去', () => {
  it('空地上推多遠就多遠，牆邊會撞到', () => {
    arrive(LIVING_ROOM_GROUND);
    const { room } = LIVING_ROOM_GROUND;
    const wall = knockback({ x: 0, z: room.front - 3 }, 0, 8);
    expect(wall.slammed).toBe(true);
    arrive({ ...STREET_GROUND, blocks: [] });
    const open = knockback({ x: 1200, z: 0 }, 0, 8);
    expect(open).toEqual({ goal: { x: 1200, z: 8 }, slammed: false });
    expect(between(0.1, 2 * Math.PI)).toBeCloseTo(0.1);
  });

  it('坐著被推就站起來理論；倒在地上的推不動', () => {
    const temper = new Temper('brave');
    temper.shove();
    expect(temper.phase).toBe('rising');
    temper.hurt(9);
    for (const act of ['shove', 'stun', 'choke'] as const) temper[act]();
    expect(temper.phase).toBe('down');
    expect(temper.parry(0)).toBeNull();
  });

  it('星星越多越多人出來管，在家和在街上不同人', () => {
    expect(whoSteps(1, false)).toEqual([]);
    expect(whoSteps(3, false)).toEqual([1, 2]);
    expect(whoSteps(4, true)).toEqual([4, 6]);
  });
});
