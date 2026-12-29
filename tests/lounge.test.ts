import { beforeEach, describe, expect, it } from 'vitest';
import { LIVING_ROOM_GROUND } from '../src/scene/livingRoomGround';
import { wallNear } from '../src/scene/lounge';
import { Performer } from '../src/scene/people/performer';
import type { Terrain } from '../src/scene/terrain';
import { arrive } from '../src/scene/terrain';
import { STREET_GROUND } from '../src/scene/town/ground';

const WALL = { x: 100, z: 100, halfX: 20, halfZ: 2, top: 20 };
const street = (blocks: Terrain['blocks']): void => {
  arrive({ ...STREET_GROUND, blocks });
};

describe('靠牆', () => {
  beforeEach(() => {
    street([WALL]);
  });

  it('走近牆就貼著牆面、背對牆站', () => {
    const perch = wallNear({ x: 95, z: 107 });
    expect(perch?.x).toBeCloseTo(95);
    expect(perch?.z).toBeCloseTo(103.6);
    expect(perch?.heading).toBeCloseTo(0);
    expect(wallNear({ x: 95, z: 93 })?.heading).toBeCloseTo(Math.PI);
  });

  it('斜的牆，背也跟著斜', () => {
    street([{ ...WALL, turn: Math.PI / 2 }]);
    const perch = wallNear({ x: 106, z: 95 });
    expect(perch?.x).toBeCloseTo(103.6);
    expect(perch?.heading).toBeCloseTo(Math.PI / 2);
  });

  it('太遠、在牆角外面、太矮、是樹叢，都靠不了', () => {
    expect(wallNear({ x: 95, z: 130 })).toBeNull();
    expect(wallNear({ x: 121, z: 104 })).toBeNull();
    street([{ ...WALL, top: 0 }]);
    expect(wallNear({ x: 95, z: 107 })).toBeNull();
    street([{ ...WALL, flimsy: true }]);
    expect(wallNear({ x: 95, z: 107 })).toBeNull();
  });

  it('在屋子裡四面牆都能靠，選最近的那一面', () => {
    arrive(LIVING_ROOM_GROUND);
    expect(wallNear({ x: 5, z: 18 })?.heading).toBeCloseTo(Math.PI);
    expect(wallNear({ x: 0, z: 9 })).toBeNull();
  });
});

describe('坐著、靠著', () => {
  it('坐在地上照樣講手機：腿不動，只動上半身', () => {
    const performer = new Performer();
    performer.posture = 'ground';
    expect(performer.cue(0, 'walk').clip).toBe('ground');
    performer.perform('phone', 3);
    expect(performer.cue(0, 'walk')).toMatchObject({ clip: 'ground', upper: 'phone' });
    expect(performer.planted).toBe(false);
  });

  it('坐下去的動作做完才坐著', () => {
    const performer = new Performer();
    performer.posture = 'ground';
    performer.perform('settle', 1);
    expect(performer.cue(0, 'walk')).toMatchObject({ clip: 'settle', once: true });
    performer.update(1.1);
    expect(performer.cue(0, 'walk').clip).toBe('ground');
  });
});
