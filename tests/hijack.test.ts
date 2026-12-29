import { describe, expect, it, vi } from 'vitest';
import type { Presence } from '../src/scene/presence';
import type { Scuffle } from '../src/scene/scuffle';
import type { Driver } from '../src/scene/town/driver';
import { Hijack } from '../src/scene/town/hijack';
import type { Traffic } from '../src/scene/town/traffic';
import type { Vehicle } from '../src/scene/town/vehicle';

const DOOR = { x: 10, z: 0 };

/** 一台有司機的車停在原點，你站在旁邊 */
function street(options: { manned?: boolean; busy?: boolean; loose?: boolean } = {}) {
  const { manned = true, busy = false, loose = false } = options;
  const me = {
    at: { x: 20, z: 0 },
    arrived: false,
    walkTo: vi.fn(),
    standAt: vi.fn(),
    perform: vi.fn(() => !busy),
  };
  const driver = { driving: !loose, at: { x: 5, z: 5 }, actor: { seat: 7 }, tumble: vi.fn() };
  const car = { at: { x: 0, z: 0 }, heading: 0, speed: 9, doorBeside: () => DOOR };
  const scuffle = { onFracas: vi.fn() };
  const hijack = new Hijack({
    me: me as unknown as Presence,
    traffic: { release: () => manned } as unknown as Traffic,
    driver: driver as unknown as Driver,
  });
  const done = vi.fn();
  const start = (): boolean =>
    hijack.start(car as unknown as Vehicle, scuffle as unknown as Scuffle, done);
  return { me, driver, car, scuffle, hijack, done, start };
}

describe('搶車', () => {
  it('走到車門、拉下司機、坐進去', () => {
    const { me, driver, car, scuffle, hijack, done, start } = street();
    expect(start()).toBe(true);
    expect(car.speed).toBe(0);
    expect(me.walkTo).toHaveBeenCalledWith(DOOR);
    hijack.update(0.1);
    expect(me.perform).not.toHaveBeenCalled();
    me.arrived = true;
    hijack.update(0.1);
    expect(me.perform).toHaveBeenCalledWith('yank');
    hijack.update(0.7);
    expect(driver.tumble).toHaveBeenCalledWith({ x: 14.5, z: -4 }, car.at);
    expect(scuffle.onFracas).toHaveBeenCalledWith({ kind: 'temper', seat: 7, what: 'down' });
    expect(done).not.toHaveBeenCalled();
    hijack.update(0.7);
    expect(done).toHaveBeenCalledOnce();
  });

  it('車上沒人就直接上車', () => {
    const { hijack, start, me } = street({ manned: false });
    expect(start()).toBe(false);
    hijack.update(5);
    expect(me.perform).not.toHaveBeenCalled();
  });

  it('走不到車門也不會一直等；手上在忙就算了', () => {
    const { hijack, start, me, done } = street({ busy: true });
    start();
    hijack.update(1.3);
    expect(me.perform).toHaveBeenCalledOnce();
    hijack.update(3);
    expect(done).not.toHaveBeenCalled();
  });

  it('上一個司機還在旁邊，就不會再跑出一個', () => {
    const { hijack, start, driver, done } = street({ loose: true });
    start();
    hijack.update(1.3);
    hijack.update(1.4);
    expect(driver.tumble).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledOnce();
  });
});
