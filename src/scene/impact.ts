import { POND } from './ballistics';
import type { Folk } from './folk';
import { forward } from './fists';
import { soak } from './people/soak';
import type { Scuffle } from './scuffle';
import type { Impact } from './shots';
import { propOf } from './props/catalog';

/** 石頭打人多痛、推東西多大力 */
const STONE = { power: 0.7, force: 34 } as const;
/** 噴到一下濕多少、濕到多少會生氣、幾秒乾 */
const DRENCH = { step: 0.055, angry: 0.35, dry: 50 } as const;
/** 踢車子的那隻腳離人多遠 */
const TOE = 6;

/** 石頭和水打到人、東西、車子、水面以後會怎樣 */
export class Impacts {
  private readonly wet = new Map<Folk, number>();

  constructor(private readonly ring: () => Scuffle) {}

  land(impact: Impact): void {
    const { part, point, ammo } = impact;
    const scuffle = this.ring();
    if (part === POND) {
      scuffle.stock.plunk?.(point, ammo === 'stone' ? 0.25 : 0.02);
      if (ammo === 'stone') scuffle.onFracas({ kind: 'plop' });
      return;
    }
    const folk = scuffle.folk.find(({ actor }) => actor.name === part);
    if (folk) this.strike(folk, impact, scuffle);
    else if (ammo === 'stone') this.knock(impact, scuffle);
    else this.wash(impact, scuffle);
  }

  update(dt: number): void {
    for (const [folk, was] of this.wet) {
      const wet = Math.max(0, was - dt / DRENCH.dry);
      if (wet === 0) this.wet.delete(folk);
      else this.wet.set(folk, wet);
      paint(folk, wet);
    }
  }

  private strike(folk: Folk, { ammo }: Impact, scuffle: Scuffle): void {
    if (ammo === 'stone') {
      if (folk.temper.awake) scuffle.combat.hurt(folk, STONE.power, 'thing');
      return;
    }
    const was = this.wet.get(folk) ?? 0;
    const wet = Math.min(1, was + DRENCH.step);
    this.wet.set(folk, wet);
    const { seat } = folk.actor;
    if (was < DRENCH.angry && wet >= DRENCH.angry && folk.temper.awake) {
      folk.temper.provoke();
      scuffle.onFracas({ kind: 'drenched', seat });
    }
  }

  /** 石頭打到東西：瓷器破掉、輕的飛走、車子會叫 */
  private knock({ part, point, heading }: Impact, scuffle: Scuffle): void {
    const thing = this.loose(part, scuffle);
    if (thing !== null) {
      scuffle.pelt(thing, forward({ heading }, 0.3).multiplyScalar(STONE.force));
      return;
    }
    const at = { x: point.x - Math.sin(heading) * TOE, z: point.z - Math.cos(heading) * TOE };
    const stuff = scuffle.stock.bump({ at, heading }, 1) ?? 'wood';
    scuffle.onFracas({ kind: 'landed', stuff, loud: 0.5 });
  }

  /** 水柱：輕的東西會被沖走 */
  private wash({ part, heading }: Impact, scuffle: Scuffle): void {
    const thing = this.loose(part, scuffle);
    if (thing !== null) scuffle.wash(thing, forward({ heading }, 0.1));
  }

  private loose(part: string, scuffle: Scuffle): string | null {
    const thing = propOf(part);
    return scuffle.stock.loose().some(({ name }) => name === thing) ? thing : null;
  }
}

function paint({ outfit }: Folk, wet: number): void {
  for (const { material } of outfit?.worn.values() ?? []) soak(material, wet);
}
