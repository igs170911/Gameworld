import { vi } from 'vitest';
import { Combat } from '../src/scene/combat';
import type { Folk } from '../src/scene/folk';
import type { Gesture, Posture } from '../src/scene/people/performer';
import type { Presence } from '../src/scene/presence';
import type { Spot } from '../src/scene/terrain';
import { Agenda } from '../src/street/agenda';
import { Temper } from '../src/street/temper';

export const CALM = { distance: 6, over: false, home: true };

/** 沒有畫面的你：只記得在做什麼、站在哪 */
function body(at: Spot) {
  return {
    at,
    heading: 0,
    speed: 0,
    doing: null as Gesture | null,
    posture: 'stand' as Posture,
    done: [] as Gesture[],
    perform(gesture: Gesture): boolean {
      if (this.doing !== null) return false;
      this.doing = gesture;
      this.done.push(gesture);
      return true;
    },
    pose(posture: Posture): void {
      this.posture = posture;
    },
    shield(): boolean {
      this.posture = 'block';
      return true;
    },
    turnTo({ x, z }: Spot): void {
      this.heading = Math.atan2(x - this.at.x, z - this.at.z);
    },
    slideTo(spot: Spot): void {
      this.at = spot;
    },
    parry: vi.fn(),
    keepOff: vi.fn(),
  };
}

/** 站在 z 遠的地方；facing 是他面向哪裡，π 是面對你 */
function newPerson(z: number, facing = Math.PI) {
  const at = { x: 0, z };
  const temper = new Temper('brave');
  return {
    at,
    heading: facing,
    temper,
    upright: true,
    ready: true,
    actor: { seat: 1, name: '舅舅', facing, whereabouts: { ...at, y: 5 } },
    shove: vi.fn(() => {
      temper.shove();
      return false;
    }),
    evade: vi.fn(),
    choke: vi.fn(() => {
      temper.choke();
    }),
    keepOff: vi.fn(),
  };
}

function newRing(folk: Person[], held: string | null = null) {
  const me = body({ x: 0, z: 0 });
  const agenda = new Agenda();
  const heard: string[] = [];
  const push = vi.fn();
  const things: unknown[] = [];
  const combat = new Combat({
    me: me as unknown as Presence,
    folk: folk as unknown as Folk[],
    props: { push, specOf: () => ({ stuff: 'wood' }) } as never,
    hands: { held, mass: 1, shatter: () => held === '碗' } as never,
    stock: { loose: () => things, bump: () => (folk.length ? null : 'metal') } as never,
    agenda,
    notify: ({ kind }) => heard.push(kind),
  });
  /** 過幾秒，動作也做完了 */
  const wait = (seconds: number): void => {
    agenda.update(seconds);
    me.doing = null;
    combat.update(seconds);
  };
  return { me, combat, heard, wait, things, push };
}

type Person = ReturnType<typeof newPerson>;
export const person = (z: number, facing?: number): Person => newPerson(z, facing);
export const ring = (folk: Person[], held?: string): ReturnType<typeof newRing> =>
  newRing(folk, held);

/** 讓他開始追你 */
export function angry(one: Person): void {
  one.temper.provoke();
  one.temper.update(1.1, { ...CALM, distance: 20 });
}
