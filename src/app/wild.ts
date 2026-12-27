import type { Stage } from '../scene/stage';
import type { Sound } from '../ui/sound';
import { Brawl } from './brawl';
import type { Controller } from './controller';
import { Deeds } from './deeds';
import type { Family } from './family';
import type { Move } from './mischief';
import { wireMoves } from './moves';
import { Options } from './options';
import { Pranks } from './pranks';
import { Roam } from './roam';
import { Talk } from './talk';

interface Parts {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly family: Family;
  readonly controller: Controller;
}

/** 把打牌以外的事都接起來：走動、說話、偷搶、打架 */
export function goWild({ stage, sound, family, controller }: Parts): {
  roam: Roam;
  update: (dt: number) => void;
} {
  const settle = (move: Move): void => {
    controller.settle(move);
  };
  const world = { stage, sound, family, settle };
  const brawl = new Brawl(world);
  const pranks = new Pranks({
    ...world,
    brawl,
    halt: () => {
      controller.halt();
    },
    redeal: () => {
      controller.redeal();
    },
  });
  const deeds = new Deeds({ ...world, brawl });
  const talk = new Talk(sound, family);
  const options = new Options({ stage, deeds, brawl, pranks });
  const roam = new Roam({ stage, sound, family, talk, brawl, options });
  wireMoves({ stage, sound, roam, deeds, brawl, pranks });
  const update = (dt: number): void => {
    brawl.update(dt);
    pranks.update(dt);
  };
  return { roam, update };
}
