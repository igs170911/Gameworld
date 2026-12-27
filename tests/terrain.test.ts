import { expect, it, vi } from 'vitest';
import { LIVING_ROOM_GROUND } from '../src/scene/livingRoomGround';

it('換一張地圖，牆和桌子就換成那張地圖的', async () => {
  vi.resetModules();
  const { arrive, here } = await import('../src/scene/terrain');
  const { keepClear } = await import('../src/scene/collide');
  const { groundAt } = await import('../src/scene/props/ground');
  expect(here).toThrow('還沒走進任何一張地圖');
  arrive(LIVING_ROOM_GROUND);
  expect(keepClear({ x: 40, z: 0 }).x).toBeLessThan(17.5);
  const room = { ...LIVING_ROOM_GROUND.room, right: 60, floor: 0 };
  arrive({ ...LIVING_ROOM_GROUND, room, rounds: [], blocks: [], shelves: [] });
  expect(keepClear({ x: 40, z: 0 })).toEqual({ x: 40, z: 0 });
  expect(groundAt({ x: 40, y: 5, z: 0 }, 5)).toBe(0);
});
