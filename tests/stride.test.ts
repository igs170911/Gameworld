import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PACE } from '../src/scene/people/performer';
import { Restless } from '../src/scene/people/restless';
import { speedFor, Stride, turnBetween } from '../src/scene/stride';
import { Trail } from '../src/scene/trail';
import { Pad } from '../src/ui/stick';

const FRAME = 1 / 60;
const go = (stride: Stride, heading: number, speed: number, frames: number): void => {
  for (let i = 0; i < frames; i++) stride.step({ heading, speed }, false, FRAME);
};

describe('腳步', () => {
  it('起步慢慢加快，放手很快停下來', () => {
    const stride = new Stride();
    go(stride, Math.PI, PACE.walk, 3);
    expect(stride.speed).toBeGreaterThan(0);
    expect(stride.speed).toBeLessThan(PACE.walk * 0.5);
    go(stride, Math.PI, PACE.walk, 40);
    expect(stride.speed).toBeCloseTo(PACE.walk);
    for (let i = 0; i < 15; i++) stride.step(null, false, FRAME);
    expect(stride.speed).toBe(0);
  });

  it('不管從哪邊轉到哪邊，一秒內都轉得過去，而且不會一格就轉完', async () => {
    const angle = fc.double({ min: -Math.PI, max: Math.PI, noNaN: true });
    await fc.assert(
      fc.property(angle, angle, (from, to) => {
        const stride = new Stride();
        stride.heading = from;
        stride.step({ heading: to, speed: PACE.run }, false, FRAME);
        expect(Math.abs(turnBetween(from, stride.heading))).toBeLessThan(0.3);
        go(stride, to, PACE.run, 60);
        expect(Math.abs(turnBetween(stride.heading, to))).toBeLessThan(0.1);
      }),
    );
  });

  it('要往回走就先轉身，不會倒著滑', () => {
    const stride = new Stride();
    stride.heading = 0;
    const { z } = stride.step({ heading: Math.PI, speed: PACE.run }, false, FRAME);
    expect(z).toBeLessThan(0.05);
  });

  it('推越多走越快，推到底是跑；快慢之間不會一直切換動作', () => {
    const speeds = [0, 0.2, 0.5, 0.8, 0.9, 1].map((push) => speedFor(push, false));
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
    expect(speeds[0]).toBe(0);
    expect(speeds[3]).toBeCloseTo(PACE.walk);
    expect(speeds[5]).toBeCloseTo(PACE.run);
    expect(speedFor(1, true)).toBe(PACE.sneak);
    const stride = new Stride();
    go(stride, Math.PI, 16, 60);
    expect(stride.gait).toBe('walk');
    go(stride, Math.PI, PACE.run, 60);
    expect(stride.gait).toBe('run');
    go(stride, Math.PI, 16, 60);
    expect(stride.gait).toBe('run');
  });

  it('撞到牆，速度就掉下來', () => {
    const stride = new Stride();
    go(stride, Math.PI, PACE.run, 60);
    stride.bump(0);
    expect(stride.speed).toBeLessThan(PACE.sneak);
  });
});

describe('鏡頭自己跟上', () => {
  const body = { heading: Math.PI / 2, speed: PACE.run, riding: false };

  it('走動時慢慢轉到背後，站著不動不轉', () => {
    const { turn, keep } = new Trail().follow(-Math.PI, body, FRAME);
    expect(turn).toBeGreaterThan(0);
    expect(keep).toBeLessThan(1);
    expect(new Trail().follow(0, { ...body, speed: 0 }, FRAME)).toEqual({ turn: 0, keep: 1 });
  });

  it('朝著鏡頭走不會一直繞圈；騎車一定轉到車後面', () => {
    const toward = { ...body, heading: 0 };
    expect(new Trail().follow(0, toward, FRAME).turn).toBeCloseTo(0);
    expect(
      Math.abs(new Trail().follow(0, { ...toward, riding: true }, FRAME).turn),
    ).toBeGreaterThan(0.01);
  });

  it('手剛拖過就先不搶', () => {
    const trail = new Trail();
    trail.touch();
    expect(trail.follow(-Math.PI, body, FRAME).turn).toBe(0);
    for (let i = 0; i < 180; i++) trail.follow(-Math.PI, body, FRAME);
    expect(trail.follow(-Math.PI, body, FRAME).turn).toBeGreaterThan(0);
  });
});

describe('搖桿和發呆', () => {
  it('放哪裡哪裡就是中心，推過頭再往回馬上有反應', () => {
    const pad = new Pad(50);
    pad.start(100, 100);
    expect(pad.push(100, 75)).toEqual({ x: 0, y: -0.5 });
    expect(pad.push(300, 100).x).toBeCloseTo(1);
    expect(pad.push(275, 100).x).toBeCloseTo(0.5);
  });

  it('站久了動一動，不會連續兩次一樣；走動就重新算', () => {
    const restless = new Restless(() => 0);
    expect(restless.update(3, true)).toBeNull();
    expect(restless.update(1, false)).toBeNull();
    expect(restless.update(5, true)).toBeNull();
    const first = restless.update(2, true);
    expect(first).not.toBeNull();
    expect(restless.update(7, true)).not.toBe(first);
  });
});
