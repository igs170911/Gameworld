import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Folk } from '../src/scene/folk';
import { arrive } from '../src/scene/terrain';
import { STREET_GROUND } from '../src/scene/town/ground';
import { angry, CALM, person, ring } from './ring';

beforeEach(() => {
  arrive(STREET_GROUND);
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
});

describe('連擊', () => {
  it('一直按就一招接一招，停一下就從頭來', () => {
    const { me, combat, wait } = ring([person(7)]);
    for (let i = 0; i < 5; i++) {
      combat.attack();
      wait(0.5);
    }
    expect(me.done).toEqual(['jab', 'punch', 'hook', 'kick', 'highKick']);
    wait(2);
    combat.attack();
    expect(me.done.at(-1)).toBe('jab');
  });

  it('太早按會記著，這一招做完馬上接下去', () => {
    const { me, combat, wait } = ring([person(7)]);
    combat.attack();
    combat.attack();
    expect(me.done).toEqual(['jab']);
    wait(0.5);
    expect(me.done).toEqual(['jab', 'punch']);
  });

  it('差一步就撲上去，已經很近就不動', () => {
    const { me, combat } = ring([person(13)]);
    combat.attack();
    expect(me.at.z).toBeCloseTo(5.4);
    const close = ring([person(6)]);
    close.combat.attack();
    expect(close.me.at.z).toBe(0);
  });

  it('追著你的人會擋、會躲；最後那腳擋不了', () => {
    const uncle = person(7);
    angry(uncle);
    const { combat, heard, wait } = ring([uncle]);
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    combat.attack();
    wait(0.5);
    expect(heard).toContain('blocked');
    uncle.temper.update(1, { ...CALM, distance: 20 });
    vi.spyOn(Math, 'random').mockReturnValue(0.3);
    combat.attack();
    wait(0.5);
    expect(uncle.evade).toHaveBeenCalled();
    expect(heard).not.toContain('struck');
    uncle.temper.update(1, { ...CALM, distance: 20 });
    combat.hurt(uncle as unknown as Folk, 2.6, 'fist');
    expect(heard).toContain('struck');
  });

  it('拿著東西就用砸的，砸到會破', () => {
    const { me, combat, heard, wait } = ring([person(7)], '碗');
    combat.attack();
    wait(0.8);
    expect(me.done).toEqual(['throw']);
    expect(heard).toEqual(['whoosh', 'struck', 'broke']);
  });

  it('面前沒人就打到東西', () => {
    const { combat, heard, wait, things, push } = ring([]);
    combat.attack();
    wait(0.5);
    expect(heard).toEqual(['whoosh', 'landed']);
    things.push({ name: '花瓶', position: { x: 0, z: 4 }, geometry: {} });
    combat.attack();
    wait(0.5);
    expect(push).toHaveBeenCalled();
  });
});

describe('推人、制伏', () => {
  it('推到牆上會多痛一下', () => {
    const uncle = person(7);
    const { combat, heard, wait } = ring([uncle]);
    combat.push();
    wait(0.4);
    expect(heard).toEqual(['whoosh', 'shoved']);
    uncle.shove.mockReturnValue(true);
    combat.push();
    wait(0.4);
    expect(heard.slice(2)).toEqual(['whoosh', 'shoved', 'landed', 'struck']);
  });

  it('面前沒人就推空氣，正在忙就不推', () => {
    const { me, combat, heard, wait } = ring([]);
    combat.push();
    expect(combat.push()).toBe(false);
    wait(0.4);
    expect(heard).toEqual(['whoosh']);
    expect(me.done).toEqual(['shove']);
  });

  it('在人家背後按打，就是勒住往後拖', () => {
    const uncle = person(7, 0);
    const { me, combat, heard, wait } = ring([uncle]);
    combat.attack();
    expect(me.done).toEqual(['choke']);
    expect(me.at.z).toBeCloseTo(4.8);
    expect(heard).toEqual(['grabbed']);
    wait(1.5);
    expect(me.at.z).toBeLessThan(-3);
    expect(uncle.temper.update(2.4, CALM)).toBe('down');
  });

  it('面對面、或正在追你的人，制伏不了', () => {
    expect(ring([person(7)]).combat.takeDown()).toBe(false);
    const uncle = person(7, 0);
    angry(uncle);
    expect(ring([uncle]).combat.unaware).toBeNull();
  });
});
