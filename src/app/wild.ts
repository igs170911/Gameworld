import type { Stage } from '../scene/stage';
import type { Sound } from '../ui/sound';
import { Brawl } from './brawl';
import type { Controller } from './controller';
import { Deeds } from './deeds';
import { Driving } from './driving';
import type { Family } from './family';
import { Guide } from './guide';
import { Hello } from './hello';
import { Journey } from './journey';
import { Marksman } from './marksman';
import { wireMoves } from './moves';
import { Options } from './options';
import { Pranks } from './pranks';
import { Roam } from './roam';
import { Snack } from './snack';
import { Talk } from './talk';
import { Wardrobe } from './wardrobe';

interface Parts {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly family: Family;
  readonly controller: Controller;
}

/** 把打牌以外的事都接起來：走動、說話、偷搶、打架 */
export function goWild({ stage, sound, family, controller }: Parts): {
  roam: Roam;
  driving: Driving;
  update: (dt: number) => void;
} {
  const settle = controller.settle.bind(controller);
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
  const wardrobe = new Wardrobe(world);
  const driving = new Driving({ stage, sound, brawl });
  const snack = new Snack({ ...world, brawl });
  const options = new Options({ stage, deeds, brawl, pranks, wardrobe, driving, snack });
  const journey = new Journey(world, brawl);
  const parts = { stage, sound, brawl, driving, marksman: new Marksman({ stage, brawl }) };
  const roam = new Roam({ ...parts, family, talk, options, journey });
  wireMoves({ ...parts, roam, deeds, pranks, wardrobe, snack });
  const [hello, guide] = [new Hello(stage, family), new Guide(stage, journey)];
  const update = (dt: number): void => {
    brawl.update(dt);
    pranks.update(dt);
    snack.update(dt);
    wardrobe.update(dt);
    driving.update();
    hello.update(dt);
    guide.update();
  };
  return { roam, driving, update };
}
