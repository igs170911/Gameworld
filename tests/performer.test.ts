import { describe, expect, it } from 'vitest';
import { Performer } from '../src/scene/people/performer';

describe('角色該播哪個動作', () => {
  it('站著不動、走路、跑步各播各的，腳步跟著速度', () => {
    const performer = new Performer();
    expect(performer.cue(0, 'walk').clip).toBe('idle');
    const slow = performer.cue(5, 'walk');
    const fast = performer.cue(10, 'walk');
    expect(slow.clip).toBe('walk');
    expect(fast.rate).toBeCloseTo(slow.rate * 2);
    expect(performer.cue(17, 'run').clip).toBe('run');
  });

  it('蹲著不動和蹲著走', () => {
    const performer = new Performer();
    performer.posture = 'crouch';
    expect(performer.cue(0, 'sneak').clip).toBe('crouch');
    expect(performer.cue(5, 'sneak').clip).toBe('sneak');
  });

  it('坐在牌桌邊，椅子被推走也不會播走路', () => {
    const performer = new Performer();
    performer.posture = 'table';
    expect(performer.cue(4, 'walk').clip).toBe('table');
    performer.perform('tableToss', 1);
    expect(performer.cue(0, 'walk').clip).toBe('tableToss');
  });

  it('坐在沙發上', () => {
    const performer = new Performer();
    performer.posture = 'rest';
    expect(performer.cue(0, 'walk').clip).toBe('sit');
  });

  it('動作做完才輪到下一個；跳可以邊走邊跳，伸手要站好', () => {
    const performer = new Performer();
    performer.posture = 'crouch';
    performer.perform('jump', 1);
    expect(performer.posture).toBe('stand');
    expect(performer.planted).toBe(false);
    performer.perform('reach', 1);
    expect(performer.planted).toBe(true);
    expect(performer.cue(9, 'walk')).toEqual({ clip: 'reach', rate: 1, once: true });
    performer.update(0.6);
    expect(performer.busy).toBe(true);
    performer.update(0.6);
    expect(performer.busy).toBe(false);
    expect(performer.planted).toBe(false);
  });

  it('邊走邊揮手：腳照走、手照揮；跳舞一走動就停', () => {
    const performer = new Performer();
    performer.perform('wave', 2);
    expect(performer.cue(0, 'walk').clip).toBe('wave');
    expect(performer.cue(9, 'walk')).toMatchObject({ clip: 'walk', upper: 'wave', once: false });
    expect(performer.planted).toBe(false);
    performer.perform('dance', 5);
    expect(performer.cue(0, 'walk').clip).toBe('dance');
    expect(performer.cue(9, 'walk').upper).toBeUndefined();
    expect(performer.busy).toBe(false);
  });
});
